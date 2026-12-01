/**
 * Livo-Abos: Free, Plus, Familie.
 *
 * Vorerst ohne Bezahlung: Plus lässt sich 7 Tage testen oder per Code freischalten.
 * Die echte Bezahlung kommt mit der App-Store-Version (In-App-Kauf über Apple).
 * Gespeichert pro Gerät.
 */
import { createContext, useContext, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

export type Tier = 'free' | 'plus' | 'familie'
export type Feature = 'projekte' | 'ki' | 'ki-plan' | 'brief' | 'aemter' | 'kosten' | 'familie' | 'erinnerungen' | 'design'

interface PlanState { tier: Tier; until?: string; source?: 'test' | 'code' }

export const PRICES = {
  plus: { month: 4.99, year: 39.99 },
  familie: { month: 8.99, year: 69.99 },
}

/** Grenzen der kostenlosen Version */
export const FREE = { projects: 1, kiPerMonth: 5, documents: 1 }

/** Freischalt-Codes (für Testpersonen) */
const CODES: Record<string, { tier: Tier; days?: number }> = {
  'LIVO-TEST': { tier: 'familie' },
  'LIVO-PLUS': { tier: 'plus' },
}

export const FEATURE_TEXT: Record<Feature, { title: string; text: string; tier: Tier }> = {
  projekte: { title: 'Mehrere Lebensprojekte', text: 'In der kostenlosen Version ist 1 aktives Lebensprojekt enthalten. Mit Plus planst du beliebig viele gleichzeitig.', tier: 'plus' },
  ki: { title: 'KI-Assistent ohne Limit', text: `Kostenlos sind ${FREE.kiPerMonth} Fragen im Monat enthalten. Mit Plus fragst du so oft du willst.`, tier: 'plus' },
  'ki-plan': { title: 'Persönliche KI-Aufgabenlisten', text: 'Livo erstellt dir aus deiner Situation einen passenden Plan – mit Plus.', tier: 'plus' },
  brief: { title: 'Briefe erklären lassen', text: `Kostenlos kannst du ${FREE.documents} Brief testen. Mit Plus erklärt dir Livo jedes Schreiben und findet alle Fristen.`, tier: 'plus' },
  aemter: { title: 'Ämtersuche vor Ort', text: 'Zuständige Stellen mit Adresse, Öffnungszeiten und Terminbuchung – mit Plus.', tier: 'plus' },
  kosten: { title: 'Kosten mit KI schätzen', text: 'Livo schätzt typische Kosten für deine Situation – mit Plus.', tier: 'plus' },
  familie: { title: 'Gemeinsam planen', text: 'Lade bis zu 5 Personen ein und teilt Projekte, Aufgaben und Finanzen – mit Livo Familie.', tier: 'familie' },
  erinnerungen: { title: 'Häufigere Erinnerungen', text: 'Kostenlos erinnert dich Livo 2× am Tag. Mit Plus wählst du 5× oder 7×.', tier: 'plus' },
  design: { title: 'Alle Farben & Hintergründe', text: 'Mit Plus wählst du Grün, Blau oder Pink und jeden Hintergrund für deine App.', tier: 'plus' },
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
  startTrial: () => void
  redeem: (code: string) => string | null // Fehlertext oder null
  reset: () => void
  /** Prüft ein Feature; ohne Zugriff → Abo-Seite öffnen und false zurückgeben */
  require: (f: Feature) => boolean
  /** KI-Frage zählen (Free: max. FREE.kiPerMonth) – false, wenn das Limit erreicht ist */
  useKi: () => boolean
}

const Ctx = createContext<Plan | null>(null)
export const usePlan = () => useContext(Ctx)!

export function PlanProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PlanState>(load)
  const navigate = useNavigate()
  const set = (s: PlanState) => { save(s); setState(s) }
  const trialUsed = (() => { try { return localStorage.getItem('livo-trial-used') === '1' } catch { return false } })()
  const isPlus = state.tier !== 'free'
  const isFamily = state.tier === 'familie'
  const daysLeft = state.until ? Math.max(0, Math.ceil((Date.parse(state.until) - now()) / 86400000)) : undefined

  const has = (f: Feature) => FEATURE_TEXT[f].tier === 'familie' ? isFamily : isPlus

  const value: Plan = {
    ...state, isPlus, isFamily, trialUsed, daysLeft,
    startTrial: () => {
      try { localStorage.setItem('livo-trial-used', '1') } catch { /* egal */ }
      set({ tier: 'plus', source: 'test', until: new Date(now() + 7 * 86400000).toISOString() })
    },
    redeem: (raw) => {
      const c = CODES[raw.trim().toUpperCase().replace(/\s+/g, '')]
      if (!c) return 'Diesen Code gibt es nicht.'
      set({ tier: c.tier, source: 'code', until: c.days ? new Date(now() + c.days * 86400000).toISOString() : undefined })
      return null
    },
    reset: () => set({ tier: 'free' }),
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
