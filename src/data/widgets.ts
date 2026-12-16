/**
 * Kacheln der Startseite: welche angezeigt werden und in welcher Reihenfolge.
 * Wird im Konto gespeichert (settings.ts), damit alle Geräte gleich aussehen.
 */
import { useEffect, useState } from 'react'
import { markSettingsChanged } from './settingsEvents'

export type WidgetId = 'fortschritt' | 'fristen' | 'aufgabe' | 'countdown' | 'geld' | 'naechstes' | 'geschafft' | 'frist' | 'projekte' | 'werkzeuge' | 'dokumente' | 'ausgaben' | 'papierkram' | 'alltag' | 'vertraege' | 'steuer' | 'kennzahlen'

export const WIDGETS: { id: WidgetId; label: string; desc: string }[] = [
  { id: 'fortschritt', label: 'Fortschritt', desc: 'Wie viel von deinem Papierkram im Griff ist – mit einer kleinen Aufgabe für heute' },
  { id: 'fristen', label: 'Zeitstrahl', desc: 'Heute, diese Woche, später – alle Fristen an einem Ort' },
  { id: 'aufgabe', label: 'Wichtigste Aufgabe', desc: 'Große Kachel mit dem, was jetzt dran ist' },
  { id: 'kennzahlen', label: 'Kennzahlen', desc: 'Countdown, Gespart und Geld-Radar in einer Leiste' },
  { id: 'countdown', label: 'Countdown', desc: 'Tage bis zum nächsten großen Tag' },
  { id: 'geld', label: 'Geld-Radar', desc: 'Geld, das dir wahrscheinlich zusteht' },
  { id: 'naechstes', label: 'Als Nächstes', desc: 'Die nächsten 3 Aufgaben zum Abhaken' },
  { id: 'geschafft', label: 'Geschafft', desc: 'Wie viele Aufgaben erledigt sind' },
  { id: 'frist', label: 'Nächste Frist', desc: 'Was Livoja vorausdenkt' },
  { id: 'projekte', label: 'Lebensprojekte', desc: 'Umzug, Hochzeit, Baby … mit fertigem Plan' },
  { id: 'werkzeuge', label: 'Werkzeuge', desc: 'Steckt jetzt in „Projekte & Werkzeuge“' }, // bleibt für alte gespeicherte Listen gültig
  { id: 'dokumente', label: 'Dokumente', desc: 'Wie viele Dokumente gespeichert sind' },
  { id: 'ausgaben', label: 'Ausgaben', desc: 'Was deine Projekte bisher gekostet haben' },
  { id: 'papierkram', label: 'Papierkram', desc: 'Wie viele Stellen schon informiert sind' },
  { id: 'alltag', label: 'Mein Alltag', desc: 'Eigene Ansicht über den Umschalter oben' }, // bleibt für alte gespeicherte Listen gültig
  { id: 'vertraege', label: 'Verträge', desc: 'Was deine Verträge im Monat kosten' },
  { id: 'steuer', label: 'Steuer-Belege', desc: 'Was du dieses Jahr gesammelt hast' },
]

export const DEFAULT_WIDGETS: WidgetId[] = ['fortschritt', 'fristen', 'kennzahlen', 'projekte']
/** Frühere Standard-Auswahl: wer sie nie geändert hat, bekommt die neue */
const ALTE_STANDARDS = [
  ['aufgabe', 'countdown', 'geld', 'naechstes', 'geschafft', 'frist', 'projekte', 'werkzeuge'],
  ['aufgabe', 'countdown', 'geld', 'naechstes', 'geschafft', 'frist', 'alltag', 'projekte', 'werkzeuge'],
  ['aufgabe', 'kennzahlen', 'naechstes', 'projekte'],
].map((l) => l.join())

export const WIDGET_KEY = 'livo-widgets'
const EVENT = 'livo-widgets-changed'
const valid = new Set<string>(WIDGETS.map((w) => w.id))
/** Alte Einzel-Kacheln, die jetzt in „Kennzahlen“ stecken (und „Mein Alltag“ mit eigener Ansicht) */
const IN_KENNZAHLEN: WidgetId[] = ['countdown', 'geld', 'geschafft']
/** Diese Kachel hat jeder (mit goldenem Ziel-Punkt und Fortschritt) – sie lässt sich verschieben, aber nicht entfernen */
export const FEST: WidgetId = 'kennzahlen'
/** Diese Kacheln lassen sich nicht entfernen */
export const FESTE = new Set<WidgetId>(['kennzahlen', 'fristen'])
const ZEITSTRAHL_KEY = 'livo-widgets-zeitstrahl'
const FORTSCHRITT_KEY = 'livo-widgets-fortschritt'
export const NICHT_WAEHLBAR = new Set<WidgetId>(['alltag', 'werkzeuge', 'ausgaben', ...IN_KENNZAHLEN])

export function isWidgetList(v: unknown): v is WidgetId[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string' && valid.has(x))
}

export function loadWidgets(): WidgetId[] {
  try {
    const v = JSON.parse(localStorage.getItem(WIDGET_KEY) ?? 'null')
    if (isWidgetList(v)) {
      // „Mein Alltag“ hat jetzt eine eigene Ansicht auf der Startseite (Umschalter oben)
      if (ALTE_STANDARDS.includes(v.join())) return DEFAULT_WIDGETS
      const list = [...new Set(v)].filter((x) => x !== 'alltag' && x !== 'ausgaben') // Ausgaben: Finanzen sind ausgeblendet
      // Countdown, Geld-Radar und Geschafft sind jetzt eine Kennzahlen-Leiste – sie steht an der Stelle der ersten davon
      const out: WidgetId[] = []
      for (const x of list) {
        if (x === 'kennzahlen' || IN_KENNZAHLEN.includes(x)) { if (!out.includes('kennzahlen')) out.push('kennzahlen') }
        // Werkzeuge stecken jetzt mit in der Projekte-Karte
        else if (x === 'werkzeuge' || x === 'projekte') { if (!out.includes('projekte')) out.push('projekte') }
        else out.push(x)
      }
      // Kennzahlen hat jeder: fehlt sie, kommt sie direkt unter die wichtigste Aufgabe (sonst ganz nach oben)
      if (!out.includes(FEST)) out.splice(out[0] === 'aufgabe' ? 1 : 0, 0, FEST)
      // Neues Design (Dez. 2026): Der Zeitstrahl ist das Herz der Startseite. Einmalig nach oben holen und
      // die Kacheln entfernen, die dasselbe doppelt zeigen würden. Danach bleibt er immer dabei.
      let neu = out
      try {
        if (!localStorage.getItem(ZEITSTRAHL_KEY)) {
          localStorage.setItem(ZEITSTRAHL_KEY, '1')
          neu = ['fristen', ...out.filter((x) => x !== 'fristen' && x !== 'aufgabe' && x !== 'naechstes' && x !== 'frist')]
          localStorage.setItem(WIDGET_KEY, JSON.stringify(neu))
          setTimeout(markSettingsChanged, 0) // auch im Konto speichern, damit alle Geräte gleich aussehen
        }
      } catch { /* egal */ }
      if (!neu.includes('fristen')) neu = ['fristen', ...neu]
      // Fortschritts-Ring (Dez. 2026): einmalig ganz nach oben – wer ihn danach entfernt, behält das so
      try {
        if (!localStorage.getItem(FORTSCHRITT_KEY)) {
          localStorage.setItem(FORTSCHRITT_KEY, '1')
          if (!neu.includes('fortschritt')) {
            neu = ['fortschritt', ...neu]
            localStorage.setItem(WIDGET_KEY, JSON.stringify(neu))
            setTimeout(markSettingsChanged, 0)
          }
        }
      } catch { /* egal */ }
      return neu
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
