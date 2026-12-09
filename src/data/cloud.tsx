/**
 * Konten und Online-Speicher (Supabase).
 *
 * Ist Supabase nicht eingerichtet (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY fehlen),
 * läuft Livoja wie bisher nur auf dem Gerät.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'
import { EMPTY, useStore, type Project } from './store'
import { merge, planIsEmpty, type ContactRow, type DocumentRow, type ExpenseRow, type ProfileRow, type ProjectRow, type PushPlan, type RemoteData, type TaskRow } from './sync'

// Versehentlich mitkopierte Pfade (/rest/v1/ …), Schrägstriche und Leerzeichen entfernen
const URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
  .replace(/\/(rest|auth|storage|functions)\/v1\/?.*$/i, '').replace(/\/+$/, '') || undefined
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || undefined

export const supabase: SupabaseClient | null = URL && KEY
  ? createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'livo-auth' } })
  : null
export const cloudEnabled = !!supabase
export const MIN_PASSWORD = 8

// ---------- Links aus E-Mails (Bestätigung, Passwort zurücksetzen) ----------
export type AuthLinkType = 'recovery' | 'signup' | 'invite' | 'magiclink' | 'email_change' | 'email'
interface AuthLink { type?: AuthLinkType; access_token?: string; refresh_token?: string; error?: string }

/** Liest Anmelde-Daten aus der Adresse (#access_token=…&type=recovery) und entfernt sie sofort wieder. */
function readAuthLink(): AuthLink {
  if (typeof location === 'undefined' || !location.hash.includes('=')) return {}
  const h = new URLSearchParams(location.hash.slice(1))
  const link: AuthLink = {}
  if (h.get('access_token') && h.get('refresh_token')) {
    link.access_token = h.get('access_token')!; link.refresh_token = h.get('refresh_token')!
    link.type = (h.get('type') as AuthLinkType) || undefined
  }
  const code = h.get('error_code') ?? h.get('error')
  if (code) link.error = code === 'otp_expired'
    ? 'Der Link ist abgelaufen oder wurde schon benutzt. Bitte fordere einen neuen an.'
    : `Der Link funktioniert nicht (${h.get('error_description')?.replace(/\+/g, ' ') ?? code}). Bitte fordere einen neuen an.`
  if (link.access_token || link.error) history.replaceState(null, '', location.pathname + location.search)
  return link
}
const AUTH_LINK = supabase ? readAuthLink() : {}

/** Mail mit Link zum Zurücksetzen des Passworts schicken. */
export async function sendPasswordReset(email: string) {
  const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/` })
  if (error) throw error
}

/** Anmelde-Token für Anfragen an den Livoja-Server (KI, Erinnerungen). */
export async function authHeaders(): Promise<Record<string, string>> {
  if (!supabase) return {}
  const { data } = await supabase.auth.getSession()
  return data.session ? { authorization: `Bearer ${data.session.access_token}` } : {}
}

// ---------- Fehlermeldungen auf Deutsch ----------

export function authErrorText(err: unknown): string {
  const e = err as { status?: number; code?: string; message?: string }
  const msg = (e?.message ?? '').toLowerCase()
  const code = e?.code ?? ''
  if (e?.status === 429 || code === 'over_request_rate_limit' || msg.includes('rate limit') || msg.includes('security purposes')) return 'Zu viele Versuche. Bitte warte eine Minute und probiere es dann noch einmal.'
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) return 'E-Mail-Adresse oder Passwort ist falsch.'
  if (code === 'user_already_exists' || msg.includes('already registered')) return 'Für diese E-Mail gibt es schon ein Konto. Bitte melde dich an.'
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) return 'Bitte bestätige zuerst deine E-Mail-Adresse über den Link in der Mail.'
  if (code === 'weak_password' || msg.includes('password should')) return 'Das Passwort ist zu schwach. Nimm mindestens 8 Zeichen, am besten mit Zahlen und Sonderzeichen.'
  if (code === 'same_password') return 'Das neue Passwort muss sich vom alten unterscheiden.'
  if (code === 'signup_disabled' || msg.includes('signups not allowed')) return 'Neue Konten sind gerade nicht möglich.'
  if (code === 'email_address_invalid' || (msg.includes('email') && msg.includes('invalid'))) return 'Bitte gib eine gültige E-Mail-Adresse ein.'
  if (msg.includes('fetch') || msg.includes('network')) return 'Keine Verbindung. Bitte prüfe dein Internet.'
  if (msg.includes('api key') || msg.includes('apikey')) return `Die App ist falsch mit dem Server verbunden (API-Schlüssel). [${e?.status ?? '?'}: ${e?.message ?? ''}]`
  // Unbekannter Fehler: Originaltext anhängen, damit die Ursache erkennbar ist
  return `Das hat nicht geklappt. Bitte versuche es noch einmal. [${e?.status ?? '?'} ${code}: ${e?.message ?? String(err)}]`.replace(/\s+\]/, ']')
}

// ---------- Datenbankzugriff ----------

async function fetchRemote(db: SupabaseClient, userId: string): Promise<RemoteData> {
  const [profile, projects, tasks, documents, expenses] = await Promise.all([
    db.from('profiles').select('*').eq('id', userId).maybeSingle(),
    // Projekte, Aufgaben und Ausgaben: eigene UND mit mir geteilte (die Datenbank regelt, was sichtbar ist)
    db.from('projects').select('*'),
    db.from('tasks').select('*'),
    db.from('documents').select('*').eq('user_id', userId),
    db.from('expenses').select('*'),
  ])
  for (const r of [profile, projects, tasks, documents, expenses]) if (r.error) throw r.error
  // Kontakte gibt es erst ab Datenbank-Update 4 – fehlt die Tabelle, bleiben sie nur auf dem Gerät
  const contacts = await db.from('contacts').select('*').eq('user_id', userId)
  return {
    profile: profile.data as ProfileRow | null,
    projects: (projects.data ?? []) as ProjectRow[],
    tasks: (tasks.data ?? []) as TaskRow[],
    documents: (documents.data ?? []) as DocumentRow[],
    expenses: (expenses.data ?? []) as ExpenseRow[],
    contacts: contacts.error ? undefined : (contacts.data ?? []) as ContactRow[],
  }
}

async function pushPlan(db: SupabaseClient, plan: PushPlan) {
  const jobs = []
  if (plan.profile) jobs.push(db.from('profiles').upsert(plan.profile, { onConflict: 'id' }))
  if (plan.projects.length) jobs.push(db.from('projects').upsert(plan.projects, { onConflict: 'user_id,id' }))
  if (plan.tasks.length) jobs.push(db.from('tasks').upsert(plan.tasks, { onConflict: 'user_id,id' }))
  if (plan.documents.length) jobs.push(db.from('documents').upsert(plan.documents, { onConflict: 'user_id,id' }))
  if (plan.contacts.length) jobs.push(db.from('contacts').upsert(plan.contacts, { onConflict: 'user_id,id' }))
  if (plan.expenses.length) jobs.push(db.from('expenses').upsert(plan.expenses, { onConflict: 'user_id,id' }))
  for (const r of await Promise.all(jobs)) if (r.error) throw r.error
}

// ---------- Familie ----------

async function loadFamily(db: SupabaseClient, userId: string): Promise<Family> {
  const m = await db.from('project_members').select('owner_id, project_id, member_id')
  if (m.error) return NO_FAMILY // Datenbank-Update 3 noch nicht ausgeführt
  const members = (m.data ?? []) as Membership[]
  const ids = [...new Set(members.flatMap((x) => [x.owner_id, x.member_id]))].filter((id) => id !== userId)
  const names: Record<string, string> = {}
  if (ids.length) {
    const p = await db.from('profiles').select('id, name').in('id', ids)
    for (const row of (p.data ?? []) as { id: string; name: string }[]) names[row.id] = row.name || 'Ohne Namen'
  }
  return { supported: true, members, names }
}

// ---------- Kontext ----------

export type SyncStatus = 'idle' | 'syncing' | 'ok' | 'offline' | 'error'

interface Cloud {
  session: Session | null
  ready: boolean // Anmeldestatus bekannt
  recovery: boolean // über den Link „Passwort vergessen“ gekommen: neues Passwort setzen
  finishRecovery: () => void
  linkType?: AuthLinkType
  linkError: string
  firstSyncDone: boolean
  status: SyncStatus
  lastSync: Date | null
  lastError: string
  syncNow: () => Promise<void>
  signOut: () => Promise<void>
  deleteAccount: () => Promise<void>
  family: Family
  reloadFamily: () => Promise<void>
  /** Personen eines Projekts: Besitzer:in und Mitglieder */
  participants: (p: Project) => Participant[]
  createInvite: (projectId: string) => Promise<string>
  acceptInvite: (code: string) => Promise<string>
  removeMember: (projectId: string, memberId: string) => Promise<void>
  leaveProject: (p: Project) => Promise<void>
}

export interface Membership { owner_id: string; project_id: string; member_id: string }
export interface Family { supported: boolean; members: Membership[]; names: Record<string, string> }
export interface Participant { id: string; name: string; isMe: boolean; isOwner: boolean }

const NO_FAMILY: Family = { supported: false, members: [], names: {} }

/** Lesbarer Code ohne leicht verwechselbare Zeichen (0/O, 1/I/L) */
function makeCode() {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => abc[b % abc.length]).join('')
}

export function familyErrorText(err: unknown): string {
  const m = ((err as { message?: string })?.message ?? '').toLowerCase()
  if (m.includes('invite_not_found')) return 'Diesen Code gibt es nicht. Bitte prüfe die Schreibweise.'
  if (m.includes('invite_used')) return 'Dieser Code wurde schon benutzt. Bitte lass dir einen neuen schicken.'
  if (m.includes('invite_expired')) return 'Dieser Code ist abgelaufen (7 Tage). Bitte lass dir einen neuen schicken.'
  if (m.includes('invite_own')) return 'Das ist deine eigene Einladung. Schick den Code an die Person, die mitmachen soll.'
  if (m.includes('project_gone')) return 'Das Projekt gibt es nicht mehr.'
  if (m.includes('accept_invite') || m.includes('project_members') || m.includes('invites') || m.includes('pgrst20')) return 'Familie ist noch nicht eingerichtet (Datenbank-Update 3 fehlt).'
  if (m.includes('fetch') || m.includes('network')) return 'Keine Verbindung. Bitte prüfe dein Internet.'
  return 'Das hat nicht geklappt. Bitte versuche es noch einmal.'
}

const CloudContext = createContext<Cloud | null>(null)
export const useCloud = () => useContext(CloudContext)!

export function CloudProvider({ children, onSignedOut }: { children: ReactNode; onSignedOut?: () => Promise<void> | void }) {
  const store = useStore()
  const storeRef = useRef(store)
  storeRef.current = store
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!supabase)
  const [firstSyncDone, setFirstSyncDone] = useState(false)
  const [status, setStatus] = useState<SyncStatus>('idle')
  const [lastSync, setLastSync] = useState<Date | null>(null)
  const [lastError, setLastError] = useState('')
  const [family, setFamily] = useState<Family>(NO_FAMILY)
  const running = useRef<Promise<void> | null>(null)
  const again = useRef(false)

  const [recovery, setRecovery] = useState(AUTH_LINK.type === 'recovery')
  const [linkError, setLinkError] = useState(AUTH_LINK.error ?? '')

  useEffect(() => {
    if (!supabase) return
    const db = supabase
    const start = async () => {
      if (AUTH_LINK.access_token && AUTH_LINK.refresh_token) {
        const { error } = await db.auth.setSession({ access_token: AUTH_LINK.access_token, refresh_token: AUTH_LINK.refresh_token })
        if (error) { setRecovery(false); setLinkError('Der Link ist abgelaufen oder wurde schon benutzt. Bitte fordere einen neuen an.') }
      }
      const { data } = await db.auth.getSession()
      setSession(data.session); setReady(true)
    }
    start()
    const { data } = db.auth.onAuthStateChange((event, s) => { setSession(s); if (event === 'PASSWORD_RECOVERY') setRecovery(true) })
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id

  const doSync = useCallback(async () => {
    if (!supabase || !userId) return
    setStatus('syncing')
    try {
      const remote = await fetchRemote(supabase, userId)
      let local = storeRef.current.snapshot()
      // Daten eines anderen Kontos auf diesem Gerät nie vermischen
      if (local.ownerId && local.ownerId !== userId) local = EMPTY
      const { next, plan } = merge(local, remote, userId)
      storeRef.current.replaceState(next)
      if (!planIsEmpty(plan)) {
        await pushPlan(supabase, plan)
        const done = new Set(plan.doneTombstones.map((t) => `${t.table}:${t.id}`))
        if (done.size) {
          const cur = storeRef.current.snapshot()
          storeRef.current.replaceState({ ...cur, tombstones: cur.tombstones.filter((t) => !done.has(`${t.table}:${t.id}`)) })
        }
      }
      setStatus('ok'); setLastSync(new Date()); setLastError('')
      loadFamily(supabase, userId).then(setFamily).catch(() => setFamily(NO_FAMILY))
    } catch (err) {
      console.warn('Livoja Abgleich fehlgeschlagen', err)
      const e = err as { code?: string; message?: string; status?: number }
      setLastError([e?.code, e?.message].filter(Boolean).join(': ') || String(err))
      setStatus(navigator.onLine ? 'error' : 'offline')
    } finally {
      setFirstSyncDone(true)
    }
  }, [userId])

  /** Abgleich starten; läuft schon einer, wird danach genau einmal nachgelegt. */
  const syncNow = useCallback(async () => {
    if (running.current) { again.current = true; return running.current }
    running.current = (async () => {
      do { again.current = false; await doSync() } while (again.current)
    })().finally(() => { running.current = null })
    return running.current
  }, [doSync])

  // Bei Anmeldung, beim Öffnen der App und wenn das Internet wieder da ist
  useEffect(() => {
    if (!userId) { setFirstSyncDone(false); return }
    syncNow()
    const onVisible = () => { if (document.visibilityState === 'visible') syncNow() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', syncNow)
    const timer = setInterval(syncNow, 5 * 60 * 1000)
    return () => { document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('online', syncNow); clearInterval(timer) }
  }, [userId, syncNow])

  // Nach jeder Änderung auf dem Gerät kurz warten und dann hochladen
  const { rev } = store
  useEffect(() => {
    if (!rev || !userId || !firstSyncDone) return
    const t = setTimeout(syncNow, 1500)
    return () => clearTimeout(t)
  }, [rev, userId, firstSyncDone, syncNow])

  const clearLocal = async () => {
    await onSignedOut?.()
    storeRef.current.resetAll()
    for (const k of ['livo-chat-v1', 'livo-rem-prompt', 'livo-settings-updated', 'livo-plan-v1', 'livo-trial-used']) { try { localStorage.removeItem(k) } catch { /* egal */ } }
    // Antworten zur Situation gehören zum Konto, nicht zum Gerät
    try { Object.keys(localStorage).filter((k) => k.startsWith('livo-situation-') || k.startsWith('livo-check-')).forEach((k) => localStorage.removeItem(k)) } catch { /* egal */ }
  }

  const reloadFamily = async () => { if (supabase && userId) setFamily(await loadFamily(supabase, userId).catch(() => NO_FAMILY)) }

  const participants = (p: Project): Participant[] => {
    if (!userId) return []
    const owner = p.ownerId ?? userId
    const ids = [owner, ...family.members.filter((m) => m.owner_id === owner && m.project_id === p.id).map((m) => m.member_id)]
    const myName = storeRef.current.snapshot().profile?.name ?? 'Ich'
    return [...new Set(ids)].map((id) => ({
      id, isMe: id === userId, isOwner: id === owner,
      name: id === userId ? myName : family.names[id] ?? 'Unbekannt',
    }))
  }

  const createInvite = async (projectId: string) => {
    if (!supabase) throw new Error('offline')
    // Projekt muss in der Cloud sein, bevor jemand beitreten kann
    await syncNow()
    for (let i = 0; i < 3; i++) {
      const code = makeCode()
      const { error } = await supabase.from('invites').insert({ code, project_id: projectId })
      if (!error) return code
      if (error.code !== '23505') throw error // 23505 = Code schon vergeben → neuer Versuch
    }
    throw new Error('Kein Code möglich')
  }

  const acceptInvite = async (code: string) => {
    if (!supabase) throw new Error('offline')
    const { data, error } = await supabase.rpc('accept_invite', { p_code: code.replace(/[\s-]/g, '') })
    if (error) throw error
    await syncNow(); await reloadFamily()
    return (data as { title?: string })?.title ?? 'Projekt'
  }

  const removeMember = async (projectId: string, memberId: string) => {
    if (!supabase || !userId) return
    const { error } = await supabase.from('project_members').delete().match({ owner_id: userId, project_id: projectId, member_id: memberId })
    if (error) throw error
    await reloadFamily()
  }

  const leaveProject = async (p: Project) => {
    if (!supabase || !userId || !p.ownerId) return
    const { error } = await supabase.from('project_members').delete().match({ owner_id: p.ownerId, project_id: p.id, member_id: userId })
    if (error) throw error
    // Lokal entfernen, ohne Löschvermerke (die Daten gehören der anderen Person)
    const cur = storeRef.current.snapshot()
    storeRef.current.replaceState({
      ...cur,
      projects: cur.projects.filter((x) => x.id !== p.id),
      tasks: cur.tasks.filter((t) => t.projectId !== p.id),
      expenses: cur.expenses.filter((e) => e.projectId !== p.id),
    })
    await reloadFamily()
  }

  const signOut = async () => {
    if (!supabase) return
    await syncNow().catch(() => {}) // letzte Änderungen sichern
    await clearLocal()
    await supabase.auth.signOut({ scope: 'local' })
    setSession(null)
  }

  const deleteAccount = async () => {
    if (!supabase) return
    const { error } = await supabase.rpc('delete_my_account')
    if (error) throw error
    await clearLocal()
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
    setSession(null)
  }

  return (
    <CloudContext.Provider value={{
      session, ready, recovery, finishRecovery: () => setRecovery(false), linkType: AUTH_LINK.type, linkError,
      firstSyncDone, status, lastSync, lastError, syncNow, signOut, deleteAccount,
      family, reloadFamily, participants, createInvite, acceptInvite, removeMember, leaveProject,
    }}>
      {children}
    </CloudContext.Provider>
  )
}
