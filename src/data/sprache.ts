/** Briefe in deiner Sprache: Übersetzung einer Brief-Erklärung und Vorlesen. */
import { askAi } from './ai'

export type Sprache = 'de' | 'en' | 'tr' | 'ar' | 'uk' | 'ru' | 'pl'

export const SPRACHEN: { id: Sprache; label: string; bcp47: string }[] = [
  { id: 'de', label: 'Deutsch', bcp47: 'de-DE' },
  { id: 'en', label: 'English', bcp47: 'en-GB' },
  { id: 'tr', label: 'Türkçe', bcp47: 'tr-TR' },
  { id: 'ar', label: 'العربية', bcp47: 'ar-SA' },
  { id: 'uk', label: 'Українська', bcp47: 'uk-UA' },
  { id: 'ru', label: 'Русский', bcp47: 'ru-RU' },
  { id: 'pl', label: 'Polski', bcp47: 'pl-PL' },
]

export interface UebersetzterBrief {
  titel: string
  zusammenfassung: string
  wichtigePunkte: string[]
  fristen: { titel: string; beschreibung: string }[]
  naechsteSchritte: string[]
}

const KEY = 'livo-sprache'
const CACHE = 'livo-uebersetzungen'

export function loadSprache(): Sprache {
  try { const s = localStorage.getItem(KEY); if (SPRACHEN.some((x) => x.id === s)) return s as Sprache } catch { /* egal */ }
  return 'de'
}
export function saveSprache(s: Sprache) {
  try { localStorage.setItem(KEY, s) } catch { /* egal */ }
}

function cache(): Record<string, UebersetzterBrief> {
  try { return JSON.parse(localStorage.getItem(CACHE) ?? '{}') as Record<string, UebersetzterBrief> } catch { return {} }
}

/** Schon übersetzt? (gespeichert auf diesem Gerät) */
export function gespeicherteUebersetzung(docId: string, s: Sprache): UebersetzterBrief | null {
  return cache()[`${docId}:${s}`] ?? null
}

export async function uebersetzen(docId: string, s: Sprache, doc: UebersetzterBrief): Promise<UebersetzterBrief> {
  const fertig = gespeicherteUebersetzung(docId, s)
  if (fertig) return fertig
  const text = await askAi({
    action: 'translate', lang: s,
    doc: {
      titel: doc.titel, zusammenfassung: doc.zusammenfassung, wichtigePunkte: doc.wichtigePunkte,
      fristen: doc.fristen.map((f) => ({ titel: f.titel, beschreibung: f.beschreibung })), naechsteSchritte: doc.naechsteSchritte,
    },
  })
  const ergebnis = JSON.parse(text) as UebersetzterBrief
  try {
    const c = cache()
    // höchstens 60 Übersetzungen merken, die ältesten fliegen raus
    const keys = Object.keys(c)
    if (keys.length >= 60) delete c[keys[0]]
    c[`${docId}:${s}`] = ergebnis
    localStorage.setItem(CACHE, JSON.stringify(c))
  } catch { /* Speicher voll: dann eben ohne Merken */ }
  return ergebnis
}

// ---------- Vorlesen ----------

export function kannVorlesen() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

export function vorlesen(text: string, s: Sprache, onEnde?: () => void) {
  if (!kannVorlesen()) return
  const synth = window.speechSynthesis
  synth.cancel()
  const bcp = SPRACHEN.find((x) => x.id === s)?.bcp47 ?? 'de-DE'
  const u = new SpeechSynthesisUtterance(text)
  u.lang = bcp
  const stimme = synth.getVoices().find((v) => v.lang === bcp) ?? synth.getVoices().find((v) => v.lang.startsWith(s))
  if (stimme) u.voice = stimme
  u.rate = 0.95
  u.onend = () => onEnde?.()
  u.onerror = () => onEnde?.()
  synth.speak(u)
}

export function vorlesenStopp() {
  if (kannVorlesen()) window.speechSynthesis.cancel()
}
