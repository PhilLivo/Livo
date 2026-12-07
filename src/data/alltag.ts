/**
 * Alltag: Ausweise mit Ablaufdatum, laufende Verträge und Steuer-Belege.
 * Wird lokal gespeichert und über die Konto-Einstellungen (settings.ts) abgeglichen.
 */
import { useEffect, useState } from 'react'
import { markSettingsChanged } from './settingsEvents'
import { addDays, daysUntil, formatDate, parseDate, toISO, todayISO } from './templates'

/* ---------- Ausweise ---------- */
export type AusweisArt = 'personalausweis' | 'reisepass' | 'fuehrerschein' | 'gesundheitskarte' | 'aufenthalt' | 'sonstiges'
export interface Ausweis { id: string; art: AusweisArt; wer?: string; titel?: string; ablauf: string }

export const AUSWEIS_ARTEN: Record<AusweisArt, { label: string; vorlauf: number; hint: string; amt?: string }> = {
  personalausweis: { label: 'Personalausweis', vorlauf: 90, amt: 'Bürgeramt', hint: 'Neuen Ausweis beim Bürgeramt beantragen. Die Herstellung dauert etwa 3–4 Wochen. Mitbringen: alter Ausweis und ein biometrisches Passfoto.' },
  reisepass: { label: 'Reisepass', vorlauf: 120, amt: 'Bürgeramt', hint: 'Beim Bürgeramt beantragen. Die Herstellung dauert etwa 4–6 Wochen, als Express (gegen Aufpreis) wenige Tage. Viele Länder verlangen 6 Monate Restgültigkeit!' },
  fuehrerschein: { label: 'Führerschein', vorlauf: 90, amt: 'Führerscheinstelle', hint: 'Umtausch bei der Führerscheinstelle. Mitbringen: alter Führerschein, Ausweis und ein biometrisches Passfoto.' },
  gesundheitskarte: { label: 'Gesundheitskarte', vorlauf: 30, hint: 'Die Krankenkasse schickt meist automatisch eine neue Karte. Falls nicht, kurz in der App der Krankenkasse melden.' },
  aufenthalt: { label: 'Aufenthaltstitel', vorlauf: 120, amt: 'Ausländerbehörde', hint: 'Verlängerung rechtzeitig vor Ablauf bei der Ausländerbehörde beantragen – Termine sind oft knapp.' },
  sonstiges: { label: 'Sonstiges', vorlauf: 60, hint: '' },
}

export const ausweisName = (a: Ausweis) => (a.art === 'sonstiges' && a.titel?.trim()) || AUSWEIS_ARTEN[a.art].label

export type Ampel = 'ok' | 'bald' | 'weg'
export function ausweisStatus(a: Ausweis): { ampel: Ampel; text: string; tage: number } {
  const tage = daysUntil(a.ablauf)
  if (tage < 0) return { ampel: 'weg', text: `Abgelaufen seit ${formatDate(a.ablauf, { day: 'numeric', month: 'short', year: 'numeric' })}`, tage }
  if (tage <= AUSWEIS_ARTEN[a.art].vorlauf) return { ampel: 'bald', text: `Läuft ${tage === 0 ? 'heute' : `in ${tage} Tagen`} ab – jetzt verlängern`, tage }
  return { ampel: 'ok', text: `Gültig bis ${formatDate(a.ablauf, { day: 'numeric', month: 'short', year: 'numeric' })}`, tage }
}

/* ---------- Verträge ---------- */
export type VertragArt = 'strom' | 'gas' | 'internet' | 'handy' | 'versicherung' | 'fitness' | 'streaming' | 'sonstiges'
export interface Vertrag {
  id: string; art: VertragArt; name: string; anbieter?: string; nummer?: string
  kosten?: number // in Cent
  turnus: 'monat' | 'jahr'
  ende?: string // Ende der (Mindest-)Laufzeit
  frist: number // Kündigungsfrist in Monaten
  gekuendigt?: boolean
}

export const VERTRAG_ARTEN: Record<VertragArt, string> = {
  strom: 'Strom', gas: 'Gas', internet: 'Internet', handy: 'Handy', versicherung: 'Versicherung', fitness: 'Fitnessstudio', streaming: 'Streaming', sonstiges: 'Sonstiges',
}

export const monatlich = (v: Vertrag) => (v.kosten ?? 0) / (v.turnus === 'jahr' ? 12 : 1)

function minusMonths(iso: string, n: number) {
  const d = parseDate(iso)
  const day = d.getDate()
  d.setDate(1); d.setMonth(d.getMonth() - n)
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
  return toISO(d)
}

/** Spätester Tag, an dem die Kündigung beim Anbieter sein muss */
export const kuendigenBis = (v: Vertrag) => (v.ende ? minusMonths(v.ende, v.frist) : undefined)

export function vertragStatus(v: Vertrag): { ampel: Ampel; text: string } {
  if (v.gekuendigt) return { ampel: 'ok', text: v.ende ? `Gekündigt zum ${formatDate(v.ende, { day: 'numeric', month: 'short', year: 'numeric' })}` : 'Gekündigt' }
  const bis = kuendigenBis(v)
  if (!bis) return { ampel: 'ok', text: `Kündigungsfrist ${v.frist} ${v.frist === 1 ? 'Monat' : 'Monate'}` }
  const t = daysUntil(bis)
  if (t < 0) {
    if (v.ende && daysUntil(v.ende) >= 0) return { ampel: 'bald', text: `Kündigungsfrist verpasst – verlängert sich nach dem ${formatDate(v.ende, { day: 'numeric', month: 'short' })}, dann meist monatlich kündbar` }
    return { ampel: 'ok', text: 'Mindestlaufzeit vorbei – meist monatlich kündbar' }
  }
  const datum = formatDate(bis, { day: 'numeric', month: 'short', year: 'numeric' })
  return { ampel: t <= 60 ? 'bald' : 'ok', text: t <= 60 ? `Jetzt prüfen: kündigen bis ${datum}` : `Kündbar bis ${datum}` }
}

/* ---------- Steuer-Belege ---------- */
export type BelegArt = 'handwerker' | 'haushalt' | 'umzug' | 'arbeit' | 'gesundheit' | 'spende' | 'sonstiges'
export interface Beleg { id: string; datum: string; titel: string; betrag: number /* Cent */; art: BelegArt; foto?: string }

export const BELEG_ARTEN: Record<BelegArt, { label: string; hint: string }> = {
  handwerker: { label: 'Handwerker', hint: '20 % der Arbeitskosten (nicht Material) direkt von der Steuer, bis 1.200 € im Jahr. Nur mit Rechnung und Überweisung.' },
  haushalt: { label: 'Haushaltshilfe', hint: 'Haushaltsnahe Dienste wie Reinigung oder Gartenpflege: 20 % direkt von der Steuer, bis 4.000 € im Jahr.' },
  umzug: { label: 'Umzug', hint: 'Beruflicher Umzug: Werbungskosten. Privater Umzug: Arbeitskosten der Umzugsfirma als haushaltsnahe Dienstleistung.' },
  arbeit: { label: 'Arbeit', hint: 'Arbeitsmittel, Fortbildung, Fahrten: Werbungskosten – lohnt sich über der Pauschale von 1.230 € im Jahr.' },
  gesundheit: { label: 'Gesundheit', hint: 'Brille, Zahnarzt, Zuzahlungen: außergewöhnliche Belastungen, ab einer Grenze, die vom Einkommen abhängt.' },
  spende: { label: 'Spende', hint: 'Spenden und Mitgliedsbeiträge an gemeinnützige Vereine: Sonderausgaben. Bis 300 € reicht der Kontoauszug.' },
  sonstiges: { label: 'Sonstiges', hint: 'Livo sammelt den Beleg – ob er absetzbar ist, prüft dein Steuerprogramm oder Steuerberater.' },
}

/* ---------- Speichern ---------- */
export const AUSWEIS_KEY = 'livo-ausweise'
export const VERTRAG_KEY = 'livo-vertraege'
export const BELEG_KEY = 'livo-belege'
const EVENT = 'livo-alltag-changed'

export function loadList<T>(key: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch { return [] }
}

/** Speichert die Liste; false, wenn der Speicher des Geräts voll ist */
export function saveList<T>(key: string, list: T[], sync = true): boolean {
  try { localStorage.setItem(key, JSON.stringify(list)) } catch { return false }
  window.dispatchEvent(new Event(EVENT))
  if (sync) markSettingsChanged()
  return true
}

export function useList<T>(key: string): [T[], (list: T[]) => boolean] {
  const [list, setList] = useState(() => loadList<T>(key))
  useEffect(() => {
    const on = () => setList(loadList<T>(key))
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [key])
  return [list, (l) => saveList(key, l)]
}

/** Zähler, der sich bei jeder Änderung erhöht (für Erinnerungen) */
export function useAlltagVersion() {
  const [n, setN] = useState(0)
  useEffect(() => {
    const on = () => setN((x) => x + 1)
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])
  return n
}

/* ---------- Was bald ansteht (Startseite und Erinnerungen) ---------- */
export interface AlltagItem { live: boolean; title: string; sub: string; date: string; to: string; ampel: Ampel }

export function alltagItems(): AlltagItem[] {
  const out: AlltagItem[] = []
  for (const a of loadList<Ausweis>(AUSWEIS_KEY)) {
    const s = ausweisStatus(a)
    out.push({ live: s.tage >= -30, title: `${ausweisName(a)}${a.wer?.trim() ? ` (${a.wer.trim()})` : ''}`, sub: s.ampel === 'ok' ? s.text : s.ampel === 'weg' ? 'Abgelaufen – jetzt verlängern' : `Läuft ${s.tage === 0 ? 'heute' : `in ${s.tage} Tagen`} ab`, date: addDays(a.ablauf, -AUSWEIS_ARTEN[a.art].vorlauf), to: '/ausweise', ampel: s.ampel })
  }
  for (const v of loadList<Vertrag>(VERTRAG_KEY)) {
    const bis = kuendigenBis(v)
    if (v.gekuendigt || !bis || daysUntil(bis) < 0) continue
    out.push({ live: true, title: v.name, sub: `kündigen bis ${formatDate(bis, { day: 'numeric', month: 'short' })}`, date: addDays(bis, -14), to: '/vertraege', ampel: daysUntil(bis) <= 60 ? 'bald' : 'ok' })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/** Für den Erinnerungsdienst: Ausweise ab Vorlauf, Verträge 14 Tage vor Kündigungsschluss */
export function alltagReminders(limit: string) {
  const today = todayISO()
  return alltagItems()
    .filter((x) => x.date <= limit && x.live)
    .map((x) => ({ title: x.to === '/ausweise' ? `${x.title} verlängern` : `${x.title} – ${x.sub}`, due: x.date < today ? today : x.date, project: x.to === '/ausweise' ? 'Ausweise' : 'Verträge' }))
}

/* ---------- Beträge ---------- */
export function parseEuro(s: string): number | undefined {
  const t = s.trim().replace(/[€\s]/g, '')
  if (!t) return undefined
  const n = t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t) ? Number(t.replace(/\./g, '').replace(',', '.')) : Number(t)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : undefined
}

export const eur = (cent: number) =>
  (cent / 100).toLocaleString('de-DE', { minimumFractionDigits: cent % 100 ? 2 : 0, maximumFractionDigits: 2 }) + ' €'

export const centToInput = (cent?: number) => (cent === undefined ? '' : (cent / 100).toLocaleString('de-DE', { maximumFractionDigits: 2, useGrouping: false }))
