import type { LifeEventType, TaskKind } from './store'

/** Vorlage: offset = Tage relativ zum Stichtag (negativ = davor). */
export interface TemplateTask {
  title: string; kind: TaskKind; offset?: number; note?: string
  need?: string   // nur weglassen, wenn diese Frage mit „Nein“ beantwortet wurde
  only?: string   // nur aufnehmen, wenn diese Frage mit „Ja“ beantwortet wurde
  unless?: string // weglassen, wenn diese Frage mit „Ja“ beantwortet wurde
  was?: string    // früherer Titel (ältere Projekte)
}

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
    { title: 'Alte Wohnung kündigen', kind: 'vertrag', offset: -90, need: 'miete', note: 'Gesetzliche Kündigungsfrist für Mieter: in der Regel 3 Monate.' },
    { title: 'Kita- oder Schulplatz am neuen Ort anfragen', kind: 'behoerde', offset: -60, only: 'kinder', note: 'Gerade Kita-Plätze sind knapp – so früh wie möglich anfragen.' },
    { title: 'Umzugsfirma oder Transporter buchen', kind: 'vertrag', offset: -42 },
    { title: 'Internetanschluss umziehen', kind: 'vertrag', offset: -30, note: 'Anbieter brauchen oft mehrere Wochen Vorlauf.' },
    { title: 'Sonderurlaub für den Umzug beantragen', kind: 'dokument', offset: -30 },
    { title: 'Mitgliedschaften am alten Ort kündigen (Verein, Fitnessstudio)', kind: 'vertrag', offset: -30, only: 'stadt', note: 'Bei Umzug gilt oft ein Sonderkündigungsrecht.' },
    { title: 'Halteverbotszone beantragen', kind: 'behoerde', offset: -21, note: 'Bei der Straßenverkehrsbehörde der Stadt, meist 2–3 Wochen vorher.' },
    { title: 'Umzugskartons besorgen', kind: 'termin', offset: -21 },
    { title: 'Nachsendeauftrag stellen', kind: 'dokument', offset: -14 },
    { title: 'Strom und Gas an- bzw. ummelden', kind: 'vertrag', offset: -14 },
    { title: 'Kinderarzt am neuen Ort suchen', kind: 'termin', offset: -14, only: 'kinder' },
    { title: 'Wohnungsübergabe vereinbaren', kind: 'termin', offset: -7, need: 'miete' },
    { title: 'Zählerstände notieren (alt & neu)', kind: 'dokument', offset: 0 },
    { title: 'Wohnsitz beim Bürgeramt ummelden', kind: 'behoerde', offset: 14, note: 'Frist: 2 Wochen nach Einzug. Mitbringen: Ausweis und Wohnungsgeberbestätigung.' },
    { title: 'Rundfunkbeitrag ummelden', kind: 'behoerde', offset: 14 },
    { title: 'Bank, Versicherungen & Arbeitgeber informieren', kind: 'dokument', offset: 14 },
    { title: 'Hund bei der neuen Gemeinde anmelden (Hundesteuer)', kind: 'behoerde', offset: 14, only: 'hund', note: 'Und bei der alten Gemeinde abmelden. Haftpflicht über neue Adresse informieren.' },
    { title: 'Hausarzt und Zahnarzt am neuen Ort suchen', kind: 'termin', offset: 30, only: 'stadt' },
    { title: 'Kfz ummelden', was: 'Kfz ummelden (falls vorhanden)', kind: 'behoerde', offset: 30, need: 'auto', note: 'Adresse im Fahrzeugschein ändern lassen. Das Kennzeichen darfst du meist behalten.' },
    { title: 'Kaution zurückfordern', kind: 'vertrag', offset: 60, only: 'miete', note: 'Der Vermieter darf sich einige Monate Zeit lassen, muss aber abrechnen.' },
  ],
  geburt: [
    { title: 'Hebamme suchen', kind: 'termin', offset: -200, note: 'Am besten früh in der Schwangerschaft – Hebammen sind oft lange ausgebucht.' },
    { title: 'Arbeitgeber über Schwangerschaft informieren', kind: 'dokument', offset: -150, need: 'angestellt' },
    { title: 'Kita-Platz anfragen', kind: 'behoerde', offset: -120, need: 'kita' },
    { title: 'Geburtsvorbereitungskurs buchen', kind: 'termin', offset: -100, only: 'erstes', note: 'Die Krankenkasse zahlt den Kurs für die Schwangere.' },
    { title: 'Vaterschaft anerkennen und Sorgeerklärung abgeben', kind: 'behoerde', offset: -60, unless: 'verheiratet', note: 'Bei unverheirateten Eltern: geht schon vor der Geburt beim Jugendamt oder Standesamt, kostenlos.' },
    { title: 'Geburtsklinik auswählen und anmelden', kind: 'termin', offset: -60 },
    { title: 'Erstausstattung besorgen (Kinderwagen, Babyschale, Bett)', kind: 'termin', offset: -60, only: 'erstes' },
    { title: 'Mutterschaftsgeld bei der Krankenkasse beantragen', kind: 'behoerde', offset: -49, only: 'angestellt', note: 'Mit der Bescheinigung über den Geburtstermin, ab 7 Wochen vor dem Termin.' },
    { title: 'Elternzeit beim Arbeitgeber anmelden', kind: 'dokument', offset: -49, need: 'angestellt', note: 'Spätestens 7 Wochen vor Beginn schriftlich anmelden.' },
    { title: 'Kliniktasche packen', kind: 'termin', offset: -28 },
    { title: 'Geburt beim Standesamt anzeigen', kind: 'behoerde', offset: 7, note: 'Oft übernimmt die Klinik die Anzeige – Geburtsurkunden abholen.' },
    { title: 'Kind bei der Krankenkasse anmelden', kind: 'vertrag', offset: 14 },
    { title: 'Kindergeld bei der Familienkasse beantragen', kind: 'behoerde', offset: 30 },
    { title: 'Elterngeld beantragen', kind: 'behoerde', offset: 60, note: 'Wird nur bis zu 3 Monate rückwirkend gezahlt.' },
  ],
  hochzeit: [
    { title: 'Kirchliche Trauung beim Pfarramt anfragen', kind: 'termin', offset: -300, only: 'kirche' },
    { title: 'Location und Datum festlegen', kind: 'termin', offset: -300 },
    { title: 'Fotograf buchen', kind: 'vertrag', offset: -240, only: 'feier' },
    { title: 'Termin beim Standesamt reservieren', kind: 'behoerde', offset: -180 },
    { title: 'Gästeliste erstellen und Einladungen verschicken', kind: 'dokument', offset: -150, only: 'feier' },
    { title: 'Ehefähigkeitszeugnis besorgen', kind: 'dokument', offset: -150, only: 'ausland', note: 'Für ausländische Staatsangehörige. Beschaffung kann Monate dauern – beim Standesamt fragen, was genau nötig ist.' },
    { title: 'Unterlagen für die Eheschließung besorgen', kind: 'dokument', offset: -120, note: 'Meist: Ausweis, Geburtsurkunde, ggf. erweiterte Meldebescheinigung. Beim Standesamt nachfragen.' },
    { title: 'Eheschließung beim Standesamt anmelden', kind: 'behoerde', offset: -90, note: 'Die Anmeldung ist höchstens 6 Monate vor der Trauung möglich.' },
    { title: 'Trauringe auswählen', kind: 'termin', offset: -90 },
    { title: 'Traugespräch mit Pfarrer:in führen', kind: 'termin', offset: -60, only: 'kirche' },
    { title: 'Steuerklassen prüfen', kind: 'behoerde', offset: 30, need: 'beruf', note: 'Nach der Hochzeit seid ihr automatisch in Klasse 4/4. Wechsel zu 3/5 kann sich bei unterschiedlichem Gehalt lohnen.' },
    { title: 'Personalausweis und Reisepass mit neuem Namen beantragen', was: 'Bei Namensänderung: Ausweis neu beantragen', kind: 'behoerde', offset: 30, need: 'name' },
    { title: 'Bank, Versicherungen & Arbeitgeber informieren', kind: 'dokument', offset: 45 },
  ],
  jobwechsel: [
    { title: 'Neuen Arbeitsvertrag prüfen und unterschreiben', kind: 'vertrag', offset: -90 },
    { title: 'Kündigungsfrist prüfen und kündigen', kind: 'vertrag', offset: -90, need: 'kuendigen' },
    { title: 'Bei der Agentur für Arbeit arbeitsuchend melden', was: 'Falls Lücke: bei der Agentur für Arbeit arbeitsuchend melden', kind: 'behoerde', offset: -90, need: 'luecke', note: 'Spätestens 3 Monate vorher bzw. innerhalb von 3 Tagen nach Kenntnis. Sonst droht eine Sperrzeit.' },
    { title: 'Umzugskosten mit dem neuen Arbeitgeber klären', kind: 'vertrag', offset: -60, only: 'umzug', note: 'Viele Arbeitgeber beteiligen sich. Den Rest kannst du von der Steuer absetzen.' },
    { title: 'Krankenversicherung für die Zeit ohne Job klären', kind: 'vertrag', offset: -30, only: 'luecke' },
    { title: 'Resturlaub klären', kind: 'dokument', offset: -30 },
    { title: 'Arbeitszeugnis anfordern', kind: 'dokument', offset: -14 },
    { title: 'Steuer-ID und Bankdaten an neuen Arbeitgeber', kind: 'dokument', offset: -7 },
    { title: 'Krankenkasse informieren', kind: 'vertrag', offset: -7 },
    { title: 'Betriebliche Altersvorsorge klären', kind: 'vertrag', offset: 30, need: 'bav', note: 'Mitnehmen, beitragsfrei stellen oder privat weiterführen – vor dem Wechsel entscheiden.' },
  ],
  trennung: [
    { title: 'Beratung oder Anwalt kontaktieren', kind: 'termin', offset: 7 },
    { title: 'Wohnsituation klären', kind: 'vertrag', offset: 14, need: 'wohnung' },
    { title: 'Gemeinsame Konten und Verträge auflisten', kind: 'dokument', offset: 14 },
    { title: 'Neue Adresse beim Bürgeramt anmelden (bei Auszug)', kind: 'behoerde', offset: 30, only: 'wohnung', note: 'Frist: 2 Wochen nach Einzug in die neue Wohnung.' },
    { title: 'Unterhalt klären', kind: 'dokument', offset: 30 },
    { title: 'Sorge- und Umgangsregelung für Kinder vereinbaren', kind: 'dokument', offset: 30, need: 'kinder' },
    { title: 'Kindergeld-Empfänger bei der Familienkasse klären', kind: 'behoerde', offset: 30, only: 'kinder', note: 'Kindergeld bekommt der Elternteil, bei dem das Kind hauptsächlich lebt.' },
    { title: 'Versicherungen anpassen', kind: 'vertrag', offset: 45 },
    { title: 'Gemeinsame Immobilie: Wert ermitteln und Lösung finden', kind: 'vertrag', offset: 60, only: 'eigentum' },
    { title: 'Steuerklasse prüfen (ab Folgejahr)', kind: 'behoerde', offset: 60, need: 'verheiratet' },
    { title: 'Ende des Trennungsjahres', kind: 'termin', offset: 365, need: 'verheiratet', note: 'In der Regel Voraussetzung für einen Scheidungsantrag.' },
  ],
  sonstiges: [],
}

// ---------- Rückfragen zur Situation ----------
export interface Question { id: string; text: string }
export type Answers = Record<string, boolean | undefined>

export const QUESTIONS: Record<LifeEventType, Question[]> = {
  umzug: [
    { id: 'miete', text: 'Ziehst du aus einer Mietwohnung aus?' },
    { id: 'stadt', text: 'Ziehst du in eine andere Stadt?' },
    { id: 'auto', text: 'Hast du ein Auto?' },
    { id: 'kinder', text: 'Ziehen Kinder mit um?' },
    { id: 'hund', text: 'Hast du einen Hund?' },
  ],
  geburt: [
    { id: 'erstes', text: 'Ist es euer erstes Kind?' },
    { id: 'angestellt', text: 'Bist du angestellt?' },
    { id: 'verheiratet', text: 'Seid ihr verheiratet?' },
    { id: 'kita', text: 'Möchtet ihr einen Kita-Platz?' },
  ],
  hochzeit: [
    { id: 'name', text: 'Ändert jemand seinen Nachnamen?' },
    { id: 'feier', text: 'Plant ihr eine größere Feier?' },
    { id: 'kirche', text: 'Auch kirchlich heiraten?' },
    { id: 'beruf', text: 'Seid ihr beide berufstätig?' },
    { id: 'ausland', text: 'Hat jemand eine ausländische Staatsangehörigkeit?' },
  ],
  jobwechsel: [
    { id: 'kuendigen', text: 'Musst du selbst kündigen?' },
    { id: 'luecke', text: 'Gibt es eine Lücke ohne Job?' },
    { id: 'umzug', text: 'Ziehst du für den Job um?' },
    { id: 'bav', text: 'Hast du eine Betriebsrente?' },
  ],
  trennung: [
    { id: 'verheiratet', text: 'Seid ihr verheiratet?' },
    { id: 'kinder', text: 'Habt ihr gemeinsame Kinder?' },
    { id: 'wohnung', text: 'Wohnt ihr zusammen?' },
    { id: 'eigentum', text: 'Habt ihr gemeinsames Wohneigentum?' },
  ],
  sonstiges: [],
}

/** Vorlage passend zu den Antworten. Unbeantwortete Fragen: lieber eine Aufgabe zu viel als zu wenig. */
export function templateFor(type: LifeEventType, answers: Answers = {}): TemplateTask[] {
  return TEMPLATES[type].filter((t) =>
    (!t.need || answers[t.need] !== false) &&
    (!t.only || answers[t.only] === true) &&
    (!t.unless || answers[t.unless] !== true))
}
