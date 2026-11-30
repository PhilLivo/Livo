import type { LifeEventType, TaskKind } from './store'

/** Vorlage: offset = Tage relativ zum Stichtag (negativ = davor). */
export interface TemplateTask { title: string; kind: TaskKind; offset?: number; note?: string }

// ---------- Datumshilfen (lokale Zeit, Format yyyy-mm-dd) ----------
export function parseDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export function toISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const todayISO = () => toISO(new Date())
export function addDays(iso: string, days: number) {
  const d = parseDate(iso)
  d.setDate(d.getDate() + days)
  return toISO(d)
}
export function daysUntil(iso: string) {
  return Math.round((parseDate(iso).getTime() - parseDate(todayISO()).getTime()) / 86400000)
}
export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) {
  return parseDate(iso).toLocaleDateString('de-DE', opts)
}
export function dueText(iso?: string) {
  if (!iso) return 'Ohne Frist'
  const n = daysUntil(iso)
  if (n < 0) return `Überfällig seit ${formatDate(iso)}`
  if (n === 0) return 'Heute fällig'
  if (n === 1) return 'Morgen fällig'
  return `Bis zum ${formatDate(iso)}`
}

// ---------- Vorlagen ----------
// Allgemeine Orientierung, keine Rechtsberatung. Fristen bitte im Einzelfall prüfen.
export const TEMPLATES: Record<LifeEventType, TemplateTask[]> = {
  umzug: [
    { title: 'Alte Wohnung kündigen', kind: 'vertrag', offset: -90, note: 'Gesetzliche Kündigungsfrist für Mieter: in der Regel 3 Monate.' },
    { title: 'Umzugsfirma oder Transporter buchen', kind: 'vertrag', offset: -42 },
    { title: 'Internetanschluss umziehen', kind: 'vertrag', offset: -30, note: 'Anbieter brauchen oft mehrere Wochen Vorlauf.' },
    { title: 'Sonderurlaub für den Umzug beantragen', kind: 'dokument', offset: -30 },
    { title: 'Halteverbotszone beantragen', kind: 'behoerde', offset: -21, note: 'Bei der Straßenverkehrsbehörde der Stadt, meist 2–3 Wochen vorher.' },
    { title: 'Umzugskartons besorgen', kind: 'termin', offset: -21 },
    { title: 'Nachsendeauftrag stellen', kind: 'dokument', offset: -14 },
    { title: 'Strom und Gas an- bzw. ummelden', kind: 'vertrag', offset: -14 },
    { title: 'Wohnungsübergabe vereinbaren', kind: 'termin', offset: -7 },
    { title: 'Zählerstände notieren (alt & neu)', kind: 'dokument', offset: 0 },
    { title: 'Wohnsitz beim Bürgeramt ummelden', kind: 'behoerde', offset: 14, note: 'Frist: 2 Wochen nach Einzug. Mitbringen: Ausweis und Wohnungsgeberbestätigung.' },
    { title: 'Rundfunkbeitrag ummelden', kind: 'behoerde', offset: 14 },
    { title: 'Bank, Versicherungen & Arbeitgeber informieren', kind: 'dokument', offset: 14 },
    { title: 'Kfz ummelden (falls vorhanden)', kind: 'behoerde', offset: 30 },
  ],
  geburt: [
    { title: 'Hebamme suchen', kind: 'termin', offset: -200, note: 'Am besten früh in der Schwangerschaft – Hebammen sind oft lange ausgebucht.' },
    { title: 'Arbeitgeber über Schwangerschaft informieren', kind: 'dokument', offset: -150 },
    { title: 'Kita-Platz anfragen', kind: 'behoerde', offset: -120 },
    { title: 'Geburtsklinik auswählen und anmelden', kind: 'termin', offset: -60 },
    { title: 'Elternzeit beim Arbeitgeber anmelden', kind: 'dokument', offset: -49, note: 'Spätestens 7 Wochen vor Beginn schriftlich anmelden.' },
    { title: 'Kliniktasche packen', kind: 'termin', offset: -28 },
    { title: 'Geburt beim Standesamt anzeigen', kind: 'behoerde', offset: 7, note: 'Oft übernimmt die Klinik die Anzeige – Geburtsurkunden abholen.' },
    { title: 'Kind bei der Krankenkasse anmelden', kind: 'vertrag', offset: 14 },
    { title: 'Kindergeld bei der Familienkasse beantragen', kind: 'behoerde', offset: 30 },
    { title: 'Elterngeld beantragen', kind: 'behoerde', offset: 60, note: 'Wird nur bis zu 3 Monate rückwirkend gezahlt.' },
  ],
  hochzeit: [
    { title: 'Location und Datum festlegen', kind: 'termin', offset: -300 },
    { title: 'Termin beim Standesamt reservieren', kind: 'behoerde', offset: -180 },
    { title: 'Unterlagen für die Eheschließung besorgen', kind: 'dokument', offset: -120, note: 'Meist: Ausweis, Geburtsurkunde, ggf. erweiterte Meldebescheinigung. Beim Standesamt nachfragen.' },
    { title: 'Eheschließung beim Standesamt anmelden', kind: 'behoerde', offset: -90, note: 'Die Anmeldung ist höchstens 6 Monate vor der Trauung möglich.' },
    { title: 'Trauringe auswählen', kind: 'termin', offset: -90 },
    { title: 'Steuerklassen prüfen', kind: 'behoerde', offset: 30 },
    { title: 'Bei Namensänderung: Ausweis neu beantragen', kind: 'behoerde', offset: 30 },
    { title: 'Bank, Versicherungen & Arbeitgeber informieren', kind: 'dokument', offset: 45 },
  ],
  jobwechsel: [
    { title: 'Neuen Arbeitsvertrag prüfen und unterschreiben', kind: 'vertrag', offset: -90 },
    { title: 'Kündigungsfrist prüfen und kündigen', kind: 'vertrag', offset: -90 },
    { title: 'Falls Lücke: bei der Agentur für Arbeit arbeitsuchend melden', kind: 'behoerde', offset: -90, note: 'Spätestens 3 Monate vorher bzw. innerhalb von 3 Tagen nach Kenntnis.' },
    { title: 'Resturlaub klären', kind: 'dokument', offset: -30 },
    { title: 'Arbeitszeugnis anfordern', kind: 'dokument', offset: -14 },
    { title: 'Steuer-ID und Bankdaten an neuen Arbeitgeber', kind: 'dokument', offset: -7 },
    { title: 'Krankenkasse informieren', kind: 'vertrag', offset: -7 },
    { title: 'Betriebliche Altersvorsorge klären', kind: 'vertrag', offset: 30 },
  ],
  trennung: [
    { title: 'Beratung oder Anwalt kontaktieren', kind: 'termin', offset: 7 },
    { title: 'Wohnsituation klären', kind: 'vertrag', offset: 14 },
    { title: 'Gemeinsame Konten und Verträge auflisten', kind: 'dokument', offset: 14 },
    { title: 'Unterhalt klären', kind: 'dokument', offset: 30 },
    { title: 'Sorge- und Umgangsregelung für Kinder vereinbaren', kind: 'dokument', offset: 30 },
    { title: 'Versicherungen anpassen', kind: 'vertrag', offset: 45 },
    { title: 'Steuerklasse prüfen (ab Folgejahr)', kind: 'behoerde', offset: 60 },
    { title: 'Ende des Trennungsjahres', kind: 'termin', offset: 365, note: 'In der Regel Voraussetzung für einen Scheidungsantrag.' },
  ],
  sonstiges: [],
}
