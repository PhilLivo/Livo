/**
 * Kacheln der Startseite: welche angezeigt werden und in welcher Reihenfolge.
 * Wird im Konto gespeichert (settings.ts), damit alle Geräte gleich aussehen.
 */
import { useEffect, useState } from 'react'
import { markSettingsChanged } from './settingsEvents'

export type WidgetId = 'aufgabe' | 'countdown' | 'geld' | 'naechstes' | 'geschafft' | 'frist' | 'projekte' | 'werkzeuge' | 'dokumente' | 'ausgaben' | 'papierkram' | 'alltag' | 'vertraege' | 'steuer'

export const WIDGETS: { id: WidgetId; label: string; desc: string }[] = [
  { id: 'aufgabe', label: 'Wichtigste Aufgabe', desc: 'Große Kachel mit dem, was jetzt dran ist' },
  { id: 'countdown', label: 'Countdown', desc: 'Tage bis zum nächsten großen Tag' },
  { id: 'geld', label: 'Geld-Radar', desc: 'Geld, das dir wahrscheinlich zusteht' },
  { id: 'naechstes', label: 'Als Nächstes', desc: 'Die nächsten 3 Aufgaben zum Abhaken' },
  { id: 'geschafft', label: 'Geschafft', desc: 'Wie viele Aufgaben erledigt sind' },
  { id: 'frist', label: 'Nächste Frist', desc: 'Was Livo vorausdenkt' },
  { id: 'projekte', label: 'Deine Projekte', desc: 'Alle Lebensprojekte als Knöpfe' },
  { id: 'werkzeuge', label: 'Werkzeuge', desc: 'Scannen, Briefe, Finanzen und mehr' },
  { id: 'dokumente', label: 'Dokumente', desc: 'Wie viele Dokumente gespeichert sind' },
  { id: 'ausgaben', label: 'Ausgaben', desc: 'Was deine Projekte bisher gekostet haben' },
  { id: 'papierkram', label: 'Papierkram', desc: 'Wie viele Stellen schon informiert sind' },
  { id: 'alltag', label: 'Mein Alltag', desc: 'Ausweise, Verträge, Auto, Gesundheit und mehr' },
  { id: 'vertraege', label: 'Verträge', desc: 'Was deine Verträge im Monat kosten' },
  { id: 'steuer', label: 'Steuer-Belege', desc: 'Was du dieses Jahr gesammelt hast' },
]

export const DEFAULT_WIDGETS: WidgetId[] = ['aufgabe', 'countdown', 'geld', 'naechstes', 'geschafft', 'frist', 'alltag', 'projekte', 'werkzeuge']

export const WIDGET_KEY = 'livo-widgets'
const EVENT = 'livo-widgets-changed'
const NEU_KEY = 'livo-widgets-neu-alltag'
const valid = new Set<string>(WIDGETS.map((w) => w.id))

export function isWidgetList(v: unknown): v is WidgetId[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string' && valid.has(x))
}

export function loadWidgets(): WidgetId[] {
  try {
    const v = JSON.parse(localStorage.getItem(WIDGET_KEY) ?? 'null')
    if (isWidgetList(v)) {
      const list = [...new Set(v)]
      // Neue Kachel „Im Blick“ einmalig auch bei eigener Auswahl einblenden
      if (!list.includes('alltag') && !localStorage.getItem(NEU_KEY)) {
        localStorage.setItem(NEU_KEY, '1')
        const at = list.indexOf('projekte')
        list.splice(at < 0 ? list.length : at, 0, 'alltag')
        localStorage.setItem(WIDGET_KEY, JSON.stringify(list))
      }
      return list
    }
  } catch { /* egal */ }
  return DEFAULT_WIDGETS
}

export function saveWidgets(list: WidgetId[], sync = true) {
  try { localStorage.setItem(WIDGET_KEY, JSON.stringify(list)) } catch { /* egal */ }
  window.dispatchEvent(new Event(EVENT))
  if (sync) markSettingsChanged()
}

/** Aktuelle Auswahl, aktualisiert sich bei Änderungen (auch vom anderen Gerät) */
export function useWidgets(): [WidgetId[], (list: WidgetId[]) => void] {
  const [list, setList] = useState(loadWidgets)
  useEffect(() => {
    const on = () => setList(loadWidgets())
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])
  return [list, saveWidgets]
}
