/**
 * Einstellungen im Konto: Farbe, Hintergrund, Startseiten-Kacheln und Antworten zur Situation.
 * Wer zuletzt geändert hat, gewinnt (Gerät oder Konto).
 */
import { useEffect } from 'react'
import { supabase } from './cloud'
import { applyAccent, applyBackground, isBackground, loadAccent, loadBackground, type Accent, type Background } from '../theme'
import { SETTINGS_EVENT, SETTINGS_TIME_KEY } from './settingsEvents'
import type { Answers } from './templates'
import { AUFGABE_KEY, AUS_KEY, AUSWEIS_KEY, BELEG_KEY, VERTRAG_KEY, loadList, saveList } from './alltag'
import { isWidgetList, loadWidgets, saveWidgets, WIDGET_KEY, type WidgetId } from './widgets'

interface SettingsData { farben?: number; accent?: Accent; hintergrund?: Background; answers?: Record<string, Answers>; checks?: Record<string, string[]>; widgets?: WidgetId[]; ausweise?: unknown[]; vertraege?: unknown[]; belege?: unknown[]; aufgaben?: unknown[]; alltagAus?: unknown[] }

const ANSWER_PREFIX = 'livo-situation-'
const CHECK_PREFIX = 'livo-check-'

function localTime(): string | null { try { return localStorage.getItem(SETTINGS_TIME_KEY) } catch { return null } }

function collect(): SettingsData {
  const answers: Record<string, Answers> = {}
  const checks: Record<string, string[]> = {}
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!
      if (k.startsWith(ANSWER_PREFIX)) answers[k.slice(ANSWER_PREFIX.length)] = JSON.parse(localStorage.getItem(k) || '{}')
      if (k.startsWith(CHECK_PREFIX)) checks[k.slice(CHECK_PREFIX.length)] = JSON.parse(localStorage.getItem(k) || '[]')
    }
  } catch { /* egal */ }
  let widgets: WidgetId[] | undefined
  try { if (localStorage.getItem(WIDGET_KEY)) widgets = loadWidgets() } catch { /* egal */ }
  const list = (k: string) => { try { return localStorage.getItem(k) ? loadList(k) : undefined } catch { return undefined } }
  return { farben: 2, accent: loadAccent(), hintergrund: loadBackground(), answers, checks, widgets, ausweise: list(AUSWEIS_KEY), vertraege: list(VERTRAG_KEY), belege: list(BELEG_KEY), aufgaben: list(AUFGABE_KEY), alltagAus: list(AUS_KEY) }
}

function apply(d: SettingsData, time: string) {
  try {
    // Ältere Stände kannten Koralle und Himmel noch nicht: dort waren Nachtblau/Pur nur der Standard, keine Wahl
    const alt = d.farben !== 2
    if (d.accent && !(alt && d.accent === 'nachtblau')) { localStorage.setItem('livo-accent', d.accent); applyAccent(loadAccent()) }
    if (isBackground(d.hintergrund) && !(alt && d.hintergrund === 'pur')) { localStorage.setItem('livo-hintergrund', d.hintergrund); applyBackground(d.hintergrund) }
    if (isWidgetList(d.widgets)) saveWidgets(d.widgets, false)
    if (Array.isArray(d.ausweise)) saveList(AUSWEIS_KEY, d.ausweise, false)
    if (Array.isArray(d.vertraege)) saveList(VERTRAG_KEY, d.vertraege, false)
    if (Array.isArray(d.belege)) saveList(BELEG_KEY, d.belege, false)
    if (Array.isArray(d.aufgaben)) saveList(AUFGABE_KEY, d.aufgaben, false)
    if (Array.isArray(d.alltagAus)) saveList(AUS_KEY, d.alltagAus, false)
    for (const [id, a] of Object.entries(d.answers ?? {})) localStorage.setItem(ANSWER_PREFIX + id, JSON.stringify(a))
    for (const [id, c] of Object.entries(d.checks ?? {})) localStorage.setItem(CHECK_PREFIX + id, JSON.stringify(c))
    localStorage.setItem(SETTINGS_TIME_KEY, time)
  } catch { /* egal */ }
}

async function push() {
  if (!supabase) return
  const time = localTime() ?? new Date().toISOString()
  const { error } = await supabase.from('user_settings').upsert({ data: collect(), updated_at: time })
  if (error && !/does not exist|schema cache|PGRST205|42P01/i.test(`${error.code} ${error.message}`)) console.warn('Livoja: Einstellungen', error.message)
}

/** Nach dem Anmelden abgleichen und spätere Änderungen hochladen. */
export function useSettingsSync(userId: string | undefined) {
  useEffect(() => {
    if (!supabase || !userId) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    ;(async () => {
      const { data, error } = await supabase!.from('user_settings').select('data, updated_at').maybeSingle()
      if (cancelled || error) return // Tabelle fehlt (Update 5) oder offline: einfach lokal weiter
      const row = data as { data: SettingsData; updated_at: string } | null
      const mine = localTime()
      if (row && (!mine || Date.parse(row.updated_at) > Date.parse(mine))) apply(row.data, row.updated_at)
      else if (mine) await push()
    })()
    // Schnell hochladen: Auf dem iPhone geht eine Änderung sonst verloren, wenn die App direkt danach geschlossen wird.
    let pending = false
    const flush = () => { clearTimeout(timer); if (pending) { pending = false; void push() } }
    const onChange = () => { pending = true; clearTimeout(timer); timer = setTimeout(flush, 250) }
    const onHide = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener(SETTINGS_EVENT, onChange)
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => {
      cancelled = true; clearTimeout(timer)
      window.removeEventListener(SETTINGS_EVENT, onChange)
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flush)
    }
  }, [userId])
}
