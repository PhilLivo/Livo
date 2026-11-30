/**
 * Konten und Online-Speicher (Supabase).
 *
 * Ist Supabase nicht eingerichtet (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY fehlen),
 * läuft Livo wie bisher nur auf dem Gerät.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'
import { EMPTY, useStore } from './store'
import { merge, planIsEmpty, type DocumentRow, type ExpenseRow, type ProfileRow, type ProjectRow, type PushPlan, type RemoteData, type TaskRow } from './sync'

// Versehentlich mitkopierte Pfade (/rest/v1/ …), Schrägstriche und Leerzeichen entfernen
const URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
  .replace(/\/(rest|auth|storage|functions)\/v1\/?.*$/i, '').replace(/\/+$/, '') || undefined
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || undefined

export const supabase: SupabaseClient | null = URL && KEY
  ? createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'livo-auth' } })
  : null
export const cloudEnabled = !!supabase

/** Anmelde-Token für Anfragen an den Livo-Server (KI, Erinnerungen). */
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
    db.from('projects').select('*').eq('user_id', userId),
    db.from('tasks').select('*').eq('user_id', userId),
    db.from('documents').select('*').eq('user_id', userId),
    db.from('expenses').select('*').eq('user_id', userId),
  ])
  for (const r of [profile, projects, tasks, documents, expenses]) if (r.error) throw r.error
  return {
    profile: profile.data as ProfileRow | null,
    projects: (projects.data ?? []) as ProjectRow[],
    tasks: (tasks.data ?? []) as TaskRow[],
    documents: (documents.data ?? []) as DocumentRow[],
    expenses: (expenses.data ?? []) as ExpenseRow[],
  }
}

async function pushPlan(db: SupabaseClient, plan: PushPlan) {
  const jobs = []
  if (plan.profile) jobs.push(db.from('profiles').upsert(plan.profile, { onConflict: 'id' }))
  if (plan.projects.length) jobs.push(db.from('projects').upsert(plan.projects, { onConflict: 'user_id,id' }))
  if (plan.tasks.length) jobs.push(db.from('tasks').upsert(plan.tasks, { onConflict: 'user_id,id' }))
  if (plan.documents.length) jobs.push(db.from('documents').upsert(plan.documents, { onConflict: 'user_id,id' }))
  if (plan.expenses.length) jobs.push(db.from('expenses').upsert(plan.expenses, { onConflict: 'user_id,id' }))
  for (const r of await Promise.all(jobs)) if (r.error) throw r.error
}

// ---------- Kontext ----------

export type SyncStatus = 'idle' | 'syncing' | 'ok' | 'offline' | 'error'

interface Cloud {
  session: Session | null
  ready: boolean // Anmeldestatus bekannt
  firstSyncDone: boolean
  status: SyncStatus
  lastSync: Date | null
  lastError: string
  syncNow: () => Promise<void>
  signOut: () => Promise<void>
  deleteAccount: () => Promise<void>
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
  const running = useRef<Promise<void> | null>(null)
  const again = useRef(false)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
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
    } catch (err) {
      console.warn('Livo Abgleich fehlgeschlagen', err)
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
    for (const k of ['livo-chat-v1', 'livo-rem-prompt']) { try { localStorage.removeItem(k) } catch { /* egal */ } }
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
    <CloudContext.Provider value={{ session, ready, firstSyncDone, status, lastSync, lastError, syncNow, signOut, deleteAccount }}>
      {children}
    </CloudContext.Provider>
  )
}
