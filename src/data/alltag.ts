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

/* ---------- Mein Alltag: Aufgaben, die immer wiederkommen ---------- */
export type Bereich = 'auto' | 'gesundheit' | 'wohnung' | 'geld'
export interface AlltagAufgabe {
  id: string; bereich: Bereich; title: string; note?: string
  due: string // nächster Termin
  alle?: number // wiederholen alle n Monate
  done?: string // erledigt am (nur ohne Wiederholung)
  vorlage?: string
}

export const BEREICHE: Record<Bereich, { label: string; leer: string }> = {
  auto: { label: 'Auto', leer: 'TÜV, Reifen, Versicherung' },
  gesundheit: { label: 'Gesundheit', leer: 'Zahnarzt, Vorsorge, Impfungen' },
  wohnung: { label: 'Wohnung', leer: 'Rauchmelder, Nebenkosten' },
  geld: { label: 'Geld & Steuer', leer: 'Steuererklärung, Freistellungsauftrag' },
}
export const isBereich = (x: unknown): x is Bereich => typeof x === 'string' && x in BEREICHE

export const WIEDERHOLEN: Record<string, string> = { '0': 'Nie', '1': 'Monatlich', '3': 'Alle 3 Monate', '6': 'Halbjährlich', '12': 'Jährlich', '24': 'Alle 2 Jahre' }
export function alleText(n?: number) {
  if (!n) return ''
  return ({ 1: 'monatlich', 3: 'alle 3 Monate', 6: 'halbjährlich', 12: 'jährlich', 24: 'alle 2 Jahre', 36: 'alle 3 Jahre' } as Record<number, string>)[n] ?? `alle ${n} Monate`
}

export function plusMonths(iso: string, n: number) { return minusMonths(iso, -n) }

/** Nächster Tag im Jahr (Monat 1–12), heute oder später */
function naechster(month: number, day: number) {
  const now = new Date()
  const d = new Date(now.getFullYear(), month - 1, day)
  if (toISO(d) < todayISO()) d.setFullYear(d.getFullYear() + 1)
  return toISO(d)
}
const inMonaten = (n: number) => plusMonths(todayISO(), n)

export interface Vorlage { id: string; title: string; alle?: number; note: string; frage?: string; datum: () => string }

export const VORLAGEN: Record<Bereich, Vorlage[]> = {
  auto: [
    { id: 'tuev', title: 'TÜV / Hauptuntersuchung', alle: 24, datum: () => inMonaten(6), frage: 'Wann ist dein nächster TÜV? Monat und Jahr stehen auf der Plakette am hinteren Kennzeichen.', note: 'Termin bei TÜV, DEKRA oder GTÜ machen – oft auch direkt in der Werkstatt. Mitbringen: Fahrzeugschein (Zulassungsbescheinigung Teil I). Kosten etwa 140–170 €. Bis zu 2 Monate überziehen kostet noch kein Bußgeld.' },
    { id: 'sommerreifen', title: 'Sommerreifen aufziehen', alle: 12, datum: () => naechster(4, 1), note: 'Faustregel „von O bis O“: Oktober bis Ostern Winterreifen. Profil prüfen – unter 3 mm lieber neue Reifen. Termin in der Werkstatt früh buchen, im Frühjahr ist viel los.' },
    { id: 'winterreifen', title: 'Winterreifen aufziehen', alle: 12, datum: () => naechster(10, 15), note: 'Bei Glätte und Schnee sind Winterreifen Pflicht – sonst drohen Bußgeld und Ärger mit der Versicherung. Profil mindestens 4 mm empfohlen.' },
    { id: 'kfz-versicherung', title: 'Kfz-Versicherung vergleichen', alle: 12, datum: () => naechster(11, 1), note: 'Die meisten Kfz-Versicherungen laufen bis 31. Dezember. Kündigen musst du bis zum 30. November. Vergleichsportale zeigen schnell, ob es günstiger geht – oft 100 € und mehr im Jahr.' },
    { id: 'inspektion', title: 'Inspektion / Ölwechsel', alle: 12, datum: () => inMonaten(6), frage: 'Wann ist die nächste Inspektion fällig? Steht im Serviceheft oder im Display des Autos.', note: 'Inspektion laut Serviceheft machen lassen – wichtig für Garantie und Wiederverkauf. Freie Werkstätten sind oft günstiger als Vertragswerkstätten.' },
  ],
  gesundheit: [
    { id: 'zahnarzt', title: 'Zahnarzt-Kontrolle', alle: 6, datum: () => inMonaten(1), note: 'Bonusheft mitnehmen und abstempeln lassen. Nach 5 Jahren lückenlos zahlt die Krankenkasse beim Zahnersatz 70 % statt 60 %, nach 10 Jahren 75 %.' },
    { id: 'zahnreinigung', title: 'Professionelle Zahnreinigung', alle: 12, datum: () => inMonaten(2), note: 'Kostet etwa 80–120 €. Viele Krankenkassen geben einen Zuschuss – in der App deiner Kasse unter „Zusatzleistungen“ nachsehen.' },
    { id: 'checkup', title: 'Gesundheits-Check-up', alle: 36, datum: () => inMonaten(2), note: 'Ab 35 Jahren alle 3 Jahre kostenlos beim Hausarzt (zwischen 18 und 34 einmal). Mit Blutwerten, Blutdruck und Gespräch.' },
    { id: 'haut', title: 'Hautkrebs-Screening', alle: 24, datum: () => inMonaten(3), note: 'Ab 35 Jahren alle 2 Jahre kostenlos – beim Hautarzt oder bei vielen Hausärzten.' },
    { id: 'impfpass', title: 'Impfpass prüfen', alle: 12, datum: () => inMonaten(1), note: 'Tetanus und Diphtherie alle 10 Jahre auffrischen. Einfach den Impfpass zum Hausarzt mitnehmen und fragen, was fehlt.' },
  ],
  wohnung: [
    { id: 'rauchmelder', title: 'Rauchmelder testen', alle: 12, datum: () => inMonaten(1), note: 'Testknopf drücken, bis es laut piept. Piept er nicht oder zirpt er regelmäßig: Batterie wechseln. In Mietwohnungen kümmert sich oft der Vermieter um die Wartung.' },
    { id: 'nebenkosten', title: 'Nebenkostenabrechnung prüfen', alle: 12, datum: () => inMonaten(3), frage: 'Wann kommt meist deine Abrechnung? Ungefähr reicht.', note: 'Prüfe Zeitraum, Wohnfläche, Verteilerschlüssel und deine Vorauszahlungen. Du darfst die Belege beim Vermieter einsehen. Einwände sind bis 12 Monate nach Erhalt möglich.' },
    { id: 'zaehler', title: 'Zählerstände ablesen', alle: 12, datum: () => naechster(12, 31), note: 'Strom, Gas und Wasser ablesen und ein Foto machen. Hilft bei der Jahresabrechnung und wenn der Versorger sich verschätzt.' },
    { id: 'heizung', title: 'Heizung entlüften', alle: 12, datum: () => naechster(10, 1), note: 'Wenn es gluckert oder der Heizkörper oben kalt bleibt: Lappen unterhalten, mit dem Entlüftungsschlüssel das Ventil kurz öffnen, bis Wasser kommt. Danach den Druck an der Heizung prüfen.' },
  ],
  geld: [
    { id: 'steuer', title: 'Steuererklärung abgeben', alle: 12, datum: () => naechster(7, 31), note: 'Pflicht-Abgabe ohne Steuerberater bis 31. Juli des Folgejahres. Freiwillig geht es bis zu 4 Jahre rückwirkend – im Schnitt gibt es über 1.000 € zurück. Kostenlos geht es mit ELSTER. Tipp: Belege das ganze Jahr in Livo unter „Steuer-Belege“ sammeln.' },
    { id: 'freistellung', title: 'Freistellungsauftrag prüfen', alle: 12, datum: () => naechster(1, 15), note: 'Bis 1.000 € Zinsen und Dividenden im Jahr sind steuerfrei (2.000 € für Ehepaare) – aber nur mit Freistellungsauftrag bei der Bank. Bei mehreren Banken passend aufteilen. Geht meist im Online-Banking.' },
    { id: 'vertraege', title: 'Verträge durchsehen', alle: 12, datum: () => naechster(11, 1), note: 'Strom, Gas, Internet, Handy, Versicherungen: Gibt es Günstigeres? Unter „Verträge“ siehst du in Livo alle Kosten und Kündigungsfristen.' },
    { id: 'rente', title: 'Renteninformation prüfen', alle: 12, datum: () => inMonaten(4), note: 'Die Deutsche Rentenversicherung schickt ab 27 jedes Jahr eine Renteninformation. Prüfe, ob alle Zeiten drin sind (Ausbildung, Kinder, Jobs). Lücken früh klären – später ist es schwerer.' },
  ],
}

/** Abhaken: Wiederkehrendes rückt zum nächsten Termin, Einmaliges wird erledigt */
export function aufgabeErledigen(a: AlltagAufgabe): AlltagAufgabe {
  const today = todayISO()
  if (!a.alle) return { ...a, done: today }
  const basis = a.due > today ? a.due : today
  return { ...a, due: plusMonths(basis, a.alle) }
}

/* ---------- Speichern ---------- */
export const AUFGABE_KEY = 'livo-alltag-aufgaben'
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
export interface AlltagItem { live: boolean; title: string; sub: string; date: string; to: string; ampel: Ampel; aufgabe?: AlltagAufgabe }

/** „18. Dez.“, „morgen“, „überfällig“ */
export function wannText(iso: string) {
  const t = daysUntil(iso)
  if (t < 0) return 'überfällig'
  if (t === 0) return 'heute'
  if (t === 1) return 'morgen'
  return formatDate(iso, t > 300 ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' })
}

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
  for (const a of loadList<AlltagAufgabe>(AUFGABE_KEY)) {
    if (a.done || !a.due) continue
    const t = daysUntil(a.due)
    out.push({ live: true, title: a.title, sub: t < 0 ? 'überfällig' : `fällig ${wannText(a.due)}`, date: addDays(a.due, -7), to: `/alltag/${a.bereich}`, ampel: t < 0 ? 'weg' : t <= 14 ? 'bald' : 'ok', aufgabe: a })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/** Für den Erinnerungsdienst: Ausweise ab Vorlauf, Verträge 14 Tage vor Kündigungsschluss, Alltags-Aufgaben 7 Tage vorher */
export function alltagReminders(limit: string) {
  const today = todayISO()
  return alltagItems()
    .filter((x) => x.date <= limit && x.live)
    .map((x) => ({ title: x.to === '/ausweise' ? `${x.title} verlängern` : `${x.title} – ${x.sub}`, due: x.date < today ? today : x.date, project: x.to === '/ausweise' ? 'Ausweise' : x.aufgabe ? 'Mein Alltag' : 'Verträge' }))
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

/* ---------- Übersicht „Mein Alltag“ (Startseite und Übersichtsseite) ---------- */
export type Bereichskarte = 'ausweise' | 'vertraege' | Bereich
export interface Karte { id: Bereichskarte; label: string; to: string; sub: string; ampel: Ampel; leer: boolean }

const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function alltagKarten(): Karte[] {
  const ausweise = loadList<Ausweis>(AUSWEIS_KEY)
  const vertraege = loadList<Vertrag>(VERTRAG_KEY)
  const aufgaben = loadList<AlltagAufgabe>(AUFGABE_KEY).filter((a) => !a.done)
  const out: Karte[] = []

  const aw = [...ausweise].sort((a, b) => a.ablauf.localeCompare(b.ablauf)).find((a) => ausweisStatus(a).ampel !== 'ok')
  out.push({ id: 'ausweise', label: 'Ausweise', to: '/ausweise', leer: !ausweise.length, ampel: aw ? ausweisStatus(aw).ampel : 'ok',
    sub: aw ? `${ausweisName(aw)} ${ausweisStatus(aw).ampel === 'weg' ? 'abgelaufen' : 'läuft bald ab'}` : ausweise.length ? 'Alle gültig' : 'Ablaufdaten eintragen' })

  const aktiv = vertraege.filter((v) => !v.gekuendigt)
  const vb = aktiv.find((v) => vertragStatus(v).ampel === 'bald' && kuendigenBis(v) && daysUntil(kuendigenBis(v)!) >= 0)
  const summe = aktiv.reduce((n, v) => n + monatlich(v), 0)
  out.push({ id: 'vertraege', label: 'Verträge', to: '/vertraege', leer: !aktiv.length, ampel: vb ? 'bald' : 'ok',
    sub: vb ? `${vb.name}: kündigen bis ${formatDate(kuendigenBis(vb)!, { day: 'numeric', month: 'short' })}` : aktiv.length ? (summe ? `${eur(Math.round(summe))} im Monat` : `${aktiv.length} ${aktiv.length === 1 ? 'Vertrag' : 'Verträge'}`) : 'Kosten und Fristen' })

  for (const b of Object.keys(BEREICHE) as Bereich[]) {
    const next = aufgaben.filter((a) => a.bereich === b).sort((x, y) => x.due.localeCompare(y.due))[0]
    const t = next ? daysUntil(next.due) : 99
    out.push({ id: b, label: BEREICHE[b].label, to: `/alltag/${b}`, leer: !next, ampel: !next ? 'ok' : t < 0 ? 'weg' : t <= 14 ? 'bald' : 'ok',
      sub: next ? `${gross(wannText(next.due))}: ${next.title}` : BEREICHE[b].leer })
  }
  return out
}

/** Die vier wichtigsten Karten für die Startseite: Dringendes zuerst, dann Bereiche mit Inhalt */
export function startKarten(): Karte[] {
  const rang = (k: Karte) => (k.ampel !== 'ok' ? 0 : k.leer ? 2 : 1)
  const order: Bereichskarte[] = ['ausweise', 'gesundheit', 'auto', 'vertraege', 'wohnung', 'geld']
  return alltagKarten().sort((a, b) => rang(a) - rang(b) || order.indexOf(a.id) - order.indexOf(b.id)).slice(0, 4)
}
