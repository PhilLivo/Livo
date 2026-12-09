/**
 * Fristo-Abos: Free, Plus, Familie.
 *
 * Plus lässt sich 7 Tage testen, per Code freischalten oder über Stripe bezahlen
 * (server/billing-core.ts, sobald die Schlüssel in Netlify stehen).
 *
 * Mit Konto (Supabase, Update 5) gilt das Abo im Konto auf allen Geräten und wird
 * auf dem Server geprüft. Codes liegen nur in der Datenbank.
 * Ohne Konto oder ohne Update 5: wie früher pro Gerät (ohne Codes).
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { authHeaders, supabase, useCloud } from './cloud'

export type Tier = 'free' | 'plus' | 'familie'
export type Feature = 'projekte' | 'ki' | 'ki-plan' | 'brief' | 'aemter' | 'kosten' | 'familie' | 'erinnerungen' | 'design'

interface PlanState { tier: Tier; until?: string; source?: 'test' | 'code' | string; trialUsed?: boolean; admin?: boolean }

export const PRICES = {
  plus: { month: 4.99, year: 39.99 },
  familie: { month: 8.99, year: 69.99 },
}

/** Grenzen der kostenlosen Version */
export const FREE = { projects: 2, kiPerMonth: 5, documents: 1 }

export const FEATURE_TEXT: Record<Feature, { title: string; text: string; tier: Tier }> = {
  projekte: { title: 'Mehr als 2 Lebensprojekte', text: 'In der kostenlosen Version sind 2 Lebensprojekte gleichzeitig enthalten. Mit Plus planst du beliebig viele.', tier: 'plus' },
  ki: { title: 'KI-Assistent ohne Limit', text: `Kostenlos sind ${FREE.kiPerMonth} Fragen im Monat enthalten. Mit Plus fragst du so oft du willst.`, tier: 'plus' },
  'ki-plan': { title: 'Persönliche KI-Aufgabenlisten', text: 'Fristo erstellt dir aus deiner Situation einen passenden Plan – mit Plus.', tier: 'plus' },
  brief: { title: 'Briefe erklären lassen', text: `Kostenlos erklärt dir Fristo ${FREE.documents} Brief pro Monat. Mit Plus erklärt dir Fristo jedes Schreiben und findet alle Fristen.`, tier: 'plus' },
  aemter: { title: 'Ämtersuche vor Ort', text: 'Zuständige Stellen mit Adresse, Öffnungszeiten und Terminbuchung – mit Plus.', tier: 'plus' },
  kosten: { title: 'Kosten mit KI schätzen', text: 'Fristo schätzt typische Kosten für deine Situation – mit Plus.', tier: 'plus' },
  familie: { title: 'Gemeinsam planen', text: 'Lade bis zu 5 Personen ein und teilt Projekte, Aufgaben und Finanzen – mit Fristo Familie.', tier: 'familie' },
  erinnerungen: { title: 'Häufigere Erinnerungen', text: 'Kostenlos erinnert dich Fristo 2× am Tag. Mit Plus wählst du 5× oder 7×.', tier: 'plus' },
  design: { title: 'Alle Farben & Hintergründe', text: 'Mit Plus wählst du zusätzlich Blau oder Pink und jeden Hintergrund für deine App.', tier: 'plus' },
}

const KEY = 'livo-plan-v1'
const KI_KEY = 'livo-ki-count'
const now = () => Date.now()

function load(): PlanState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as PlanState | null
    if (s && (!s.until || Date.parse(s.until) > now())) return s
  } catch { /* egal */ }
  return { tier: 'free' }
}
function save(s: PlanState) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* egal */ } }

const month = () => new Date().toISOString().slice(0, 7)
export function kiUsedThisMonth(): number {
  try { const s = JSON.parse(localStorage.getItem(KI_KEY) ?? 'null'); return s?.month === month() ? s.n : 0 } catch { return 0 }
}
function countKi() { try { localStorage.setItem(KI_KEY, JSON.stringify({ month: month(), n: kiUsedThisMonth() + 1 })) } catch { /* egal */ } }

interface Plan extends PlanState {
  isPlus: boolean // Plus oder Familie
  isFamily: boolean
  trialUsed: boolean
  daysLeft?: number
  /** true: Abo liegt im Konto (alle Geräte) */
  inAccount: boolean
  /** Fristo-Admin (Statistik, Codes verwalten) */
  isAdmin: boolean
  startTrial: () => Promise<string | null> // Fehlertext oder null
  redeem: (code: string) => Promise<string | null>
  reset: () => Promise<void>
  /** Prüft ein Feature; ohne Zugriff → Abo-Seite öffnen und false zurückgeben */
  require: (f: Feature) => boolean
  /** Bezahlen über Stripe ist eingerichtet (Server meldet es); buchen geht nur mit Konto */
  billing: boolean
  /** Bezahlseite öffnen; Rückgabe: Fehlertext oder null */
  checkout: (interval: 'month' | 'year') => Promise<string | null>
  /** Abo verwalten oder kündigen (Stripe) */
  portal: () => Promise<string | null>
  refresh: () => Promise<void>
  /** KI-Frage zählen (Free: max. FREE.kiPerMonth) – false, wenn das Limit erreicht ist */
  useKi: () => boolean
}

const Ctx = createContext<Plan | null>(null)
export const usePlan = () => useContext(Ctx)!

const ERRORS: Record<string, string> = {
  code_invalid: 'Diesen Code gibt es nicht.',
  code_used_up: 'Dieser Code wurde schon zu oft eingelöst.',
  trial_used: 'Den Testzeitraum hast du schon genutzt.',
  already_plus: 'Du hast schon Plus.',
}
const errorText = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? ''
  const key = Object.keys(ERRORS).find((k) => m.includes(k))
  if (key) return ERRORS[key]
  if (/fetch|network/i.test(m)) return 'Keine Verbindung. Bitte prüfe dein Internet.'
  return 'Das hat nicht geklappt. Bitte versuche es noch einmal.'
}
const isMissing = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === 'PGRST205' || e.code === 'PGRST202' || e.code === '42P01' || /does not exist|schema cache/i.test(e.message ?? ''))

/** Server meldet „braucht Plus“ (402) → Abo-Seite öffnen */
export const PLAN_EVENT = 'livo-plan-required'

export function PlanProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const cloud = useCloud()
  const userId = cloud.session?.user.id
  const [local, setLocal] = useState<PlanState>(load)
  const [remote, setRemote] = useState<PlanState | null>(null) // null = Konto-Abo (noch) nicht verfügbar

  const refresh = useCallback(async () => {
    if (!supabase || !userId) { setRemote(null); return }
    // Ab Update 6: Abo inkl. Admin-Kennzeichen in einem Aufruf
    const mine = await supabase.rpc('my_plan')
    if (!mine.error && mine.data) {
      const r = mine.data as { tier: Tier; until: string | null; source: string | null; trial_used: boolean; admin: boolean }
      const active = r.tier !== 'free' && (!r.until || Date.parse(r.until) > now())
      setRemote(active
        ? { tier: r.tier, until: r.until ?? undefined, source: r.source ?? undefined, trialUsed: r.trial_used, admin: r.admin }
        : { tier: 'free', trialUsed: r.trial_used, admin: r.admin })
      return
    }
    const { data, error } = await supabase.from('subscriptions').select('tier, until, source, trial_used').maybeSingle()
    if (error) { if (isMissing(error)) setRemote(null); return }
    const row = data as { tier: Tier; until: string | null; source: string | null; trial_used: boolean } | null
    const active = row && row.tier !== 'free' && (!row.until || Date.parse(row.until) > now())
    setRemote(active
      ? { tier: row.tier, until: row.until ?? undefined, source: row.source ?? undefined, trialUsed: row.trial_used }
      : { tier: 'free', trialUsed: row?.trial_used ?? false })
  }, [userId])

  useEffect(() => { refresh() }, [refresh])
  // Nach dem Bezahlen (anderes Fenster) zurück in der App: Abo neu laden
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])
  const [billing, setBilling] = useState(false)
  useEffect(() => {
    fetch('./api/billing/config').then((r) => (r.ok ? r.json() : null)).then((d) => setBilling(!!d?.enabled)).catch(() => {})
  }, [])
  useEffect(() => {
    const onRequired = (e: Event) => { refresh(); navigate(`/einstellungen/abo?grund=${(e as CustomEvent<string>).detail || 'ki'}`) }
    window.addEventListener(PLAN_EVENT, onRequired)
    return () => window.removeEventListener(PLAN_EVENT, onRequired)
  }, [refresh, navigate])

  const inAccount = remote !== null
  const state = remote ?? local
  const setLocalPlan = (s: PlanState) => { save(s); setLocal(s) }
  const trialUsed = inAccount ? !!remote.trialUsed : (() => { try { return localStorage.getItem('livo-trial-used') === '1' } catch { return false } })()
  const isPlus = state.tier !== 'free'
  const isFamily = state.tier === 'familie'
  const daysLeft = state.until ? Math.max(0, Math.ceil((Date.parse(state.until) - now()) / 86400000)) : undefined
  const has = (f: Feature) => FEATURE_TEXT[f].tier === 'familie' ? isFamily : isPlus

  const rpc = async (fn: string, args?: object) => {
    const { error } = await supabase!.rpc(fn, args)
    if (error) throw error
    await refresh()
  }

  const billingCall = async (path: string, body: object) => {
    try {
      const res = await fetch(`./api/billing/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify(body) })
      const d = (await res.json().catch(() => ({}))) as { url?: string; error?: string }
      if (!res.ok || !d.url) return d.error ?? 'Das hat nicht geklappt. Bitte versuche es noch einmal.'
      window.location.href = d.url
      return null
    } catch { return 'Keine Verbindung. Bitte prüfe dein Internet.' }
  }

  const value: Plan = {
    ...state, isPlus, isFamily, trialUsed, daysLeft, inAccount, isAdmin: inAccount && !!remote?.admin,
    startTrial: async () => {
      if (inAccount) { try { await rpc('start_trial'); return null } catch (e) { return errorText(e) } }
      try { localStorage.setItem('livo-trial-used', '1') } catch { /* egal */ }
      setLocalPlan({ tier: 'plus', source: 'test', until: new Date(now() + 7 * 86400000).toISOString() })
      return null
    },
    redeem: async (raw) => {
      if (!raw.trim()) return 'Bitte gib einen Code ein.'
      if (!inAccount) return supabase ? 'Codes funktionieren nach dem Datenbank-Update 5.' : 'Codes funktionieren nur mit Fristo-Konto.'
      try { await rpc('redeem_code', { p_code: raw }); return null } catch (e) { return errorText(e) }
    },
    reset: async () => {
      if (inAccount) { try { await rpc('reset_plan') } catch { /* egal */ } return }
      setLocalPlan({ tier: 'free' })
    },
    billing,
    checkout: (interval) => billingCall('checkout', { interval }),
    portal: () => billingCall('portal', {}),
    refresh,
    require: (f) => {
      if (has(f)) return true
      navigate(`/einstellungen/abo?grund=${f}`)
      return false
    },
    useKi: () => {
      if (isPlus) return true
      if (kiUsedThisMonth() >= FREE.kiPerMonth) { navigate('/einstellungen/abo?grund=ki'); return false }
      countKi(); return true
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
