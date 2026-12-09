/**
 * „Livoja denkt voraus“: was nach dem Stichtag eines Lebensprojekts über Monate und Jahre noch kommt.
 * Ergänzt die Vorlagen (templates.ts) um die langfristigen Folgen. Allgemeine Orientierung ohne Gewähr.
 */
import type { LifeEventType, Project, Task, TaskKind } from './store'
import { addDays, parseDate, toISO, todayISO } from './templates'

export interface Voraus {
  id: string
  title: string
  note: string
  kind: TaskKind
  /** Fälligkeit aus dem Stichtag berechnen */
  due: (date: string) => string
  /** kommt jedes Jahr wieder */
  yearly?: boolean
}

const days = (n: number) => (d: string) => addDays(d, n)
const months = (n: number) => (d: string) => { const x = parseDate(d); x.setMonth(x.getMonth() + n); return toISO(x) }
/** Steuererklärung fürs Jahr des Ereignisses: wir erinnern Ende März des Folgejahres */
const steuer = (d: string) => `${parseDate(d).getFullYear() + 1}-03-31`
/** nächster Termin (Monat/Tag) ab dem Stichtag */
const next = (m: number, day: number) => (d: string) => {
  const x = parseDate(d)
  const t = new Date(x.getFullYear(), m - 1, day)
  if (t <= x) t.setFullYear(t.getFullYear() + 1)
  return toISO(t)
}

export const VORAUS: Partial<Record<LifeEventType, Voraus[]>> = {
  geburt: [
    { id: 'u3', title: 'U3 beim Kinderarzt (4.–5. Woche)', kind: 'termin', due: days(28), note: 'Termin rechtzeitig vereinbaren. Das gelbe Kinder-Untersuchungsheft mitnehmen.' },
    { id: 'elterngeld-frist', title: 'Elterngeld-Frist: Antrag muss raus sein', kind: 'behoerde', due: days(80), note: 'Elterngeld wird nur 3 Monate rückwirkend gezahlt. Wer später beantragt, verliert Geld.' },
    { id: 'u4', title: 'U4 beim Kinderarzt (3.–4. Monat)', kind: 'termin', due: months(3), note: 'Mit den ersten Impfungen. Termin früh vereinbaren.' },
    { id: 'kita', title: 'Kita-Platz verbindlich anmelden', kind: 'behoerde', due: months(6), note: 'Ab dem 1. Geburtstag gibt es einen Rechtsanspruch. Viele Städte wollen die Anmeldung 6 Monate vorher.' },
    { id: 'u5', title: 'U5 beim Kinderarzt (6.–7. Monat)', kind: 'termin', due: months(6), note: 'Termin früh vereinbaren.' },
    { id: 'rueckkehr', title: 'Rückkehr in den Job planen', kind: 'dokument', due: months(9), note: 'Elternzeit-Ende, Teilzeitwunsch und Betreuung mit dem Arbeitgeber klären. Teilzeit in Elternzeit mindestens 7 Wochen vorher beantragen.' },
    { id: 'steuer-kind', title: 'Steuererklärung: Kinderbetreuung und Kinderfreibetrag', kind: 'dokument', due: steuer, yearly: true, note: 'Kinderbetreuungskosten (z. B. Kita) sind zu 80 % absetzbar. Das Finanzamt prüft automatisch, ob der Kinderfreibetrag günstiger ist als das Kindergeld.' },
    { id: 'u6', title: 'U6 beim Kinderarzt (10.–12. Monat)', kind: 'termin', due: months(11), note: 'Termin früh vereinbaren.' },
    { id: 'einschulung', title: 'Kind zur Einschulung anmelden', kind: 'behoerde', due: months(66), note: 'Meist ein Jahr vor dem Schulstart, die Stadt schreibt euch oft an. Vorher ist die Schuleingangsuntersuchung.' },
  ],
  umzug: [
    { id: 'hausrat', title: 'Hausratversicherung an neue Wohnung anpassen', kind: 'vertrag', due: days(30), note: 'Neue Wohnfläche angeben, sonst droht Unterversicherung.' },
    { id: 'kaution', title: 'Bei der Kaution nachhaken', kind: 'vertrag', due: months(6), note: 'Der Vermieter darf einen Teil bis zur Nebenkostenabrechnung einbehalten, muss den Rest aber nach einigen Monaten auszahlen.' },
    { id: 'nk-alt', title: 'Nebenkostenabrechnung der alten Wohnung prüfen', kind: 'dokument', due: months(12), note: 'Die Abrechnung muss spätestens 12 Monate nach Ende des Abrechnungszeitraums kommen. Danach muss nicht nachgezahlt werden.' },
    { id: 'strom-bonus', title: 'Strom- und Gastarif vergleichen', kind: 'vertrag', due: months(11), note: 'Nach dem ersten Jahr fällt der Neukundenbonus oft weg. Rechtzeitig wechseln spart Geld.' },
    { id: 'steuer-umzug', title: 'Umzugskosten in die Steuererklärung', kind: 'dokument', due: steuer, note: 'Handwerker- und Umzugsfirma-Kosten (Arbeitslohn) sind zu 20 % absetzbar, beruflich bedingte Umzüge sogar komplett.' },
  ],
  hochzeit: [
    { id: 'versicherungen', title: 'Versicherungen zusammenlegen', kind: 'vertrag', due: days(60), note: 'Haftpflicht, Hausrat und Rechtsschutz gibt es als Familien- oder Paartarif. Doppelte Verträge kündigen.' },
    { id: 'vorsorge', title: 'Vorsorge regeln: Vollmacht und Testament', kind: 'dokument', due: months(6), note: 'Ehepartner dürfen sich in Notfällen nur begrenzt vertreten. Eine Vorsorgevollmacht schafft Klarheit.' },
    { id: 'steuer-ehe', title: 'Erste gemeinsame Steuererklärung', kind: 'dokument', due: steuer, note: 'Für das ganze Hochzeitsjahr könnt ihr schon zusammen veranlagt werden – oft gibt es Geld zurück.' },
    { id: 'jahrestag', title: 'Hochzeitstag 💍', kind: 'termin', due: months(12), yearly: true, note: 'Ein kleiner Gruß von Livoja.' },
  ],
  jobwechsel: [
    { id: 'abrechnung', title: 'Erste Gehaltsabrechnung prüfen', kind: 'dokument', due: days(35), note: 'Steuerklasse, Kinderfreibeträge und Krankenkasse kontrollieren.' },
    { id: 'probezeit', title: 'Ende der Probezeit', kind: 'termin', due: months(6), note: 'Danach gilt die normale Kündigungsfrist. Guter Zeitpunkt für ein Feedback-Gespräch.' },
    { id: 'steuer-job', title: 'Steuererklärung: Bewerbungs- und Fahrtkosten', kind: 'dokument', due: steuer, note: 'Bewerbungskosten, Fahrten und ein beruflicher Umzug senken die Steuer.' },
    { id: 'gehalt', title: 'Gehaltsgespräch vorbereiten', kind: 'termin', due: months(12), note: 'Nach einem Jahr ist ein guter Zeitpunkt, über das Gehalt zu sprechen.' },
  ],
  trennung: [
    { id: 'versicherungen-tr', title: 'Gemeinsame Versicherungen und Konten trennen', kind: 'vertrag', due: days(30), note: 'Haftpflicht, Hausrat, Kfz und Gemeinschaftskonto prüfen.' },
    { id: 'steuerklasse', title: 'Steuerklasse ändern', kind: 'behoerde', due: next(1, 2), note: 'Ab dem Jahr nach der Trennung gilt meist Steuerklasse 1 oder 2 (mit Kind). Beim Finanzamt ändern.' },
    { id: 'trennungsjahr', title: 'Trennungsjahr vorbei: Scheidung möglich', kind: 'behoerde', due: months(12), note: 'Eine Scheidung ist in der Regel erst nach einem Jahr Trennung möglich. Dafür braucht es eine Anwältin oder einen Anwalt.' },
    { id: 'unterhalt', title: 'Unterhalt prüfen', kind: 'dokument', due: next(1, 15), yearly: true, note: 'Die Düsseldorfer Tabelle wird meist zum Jahresbeginn angepasst.' },
  ],
  hauskauf: [
    { id: 'grundbuch', title: 'Grundbucheintrag prüfen', kind: 'dokument', due: days(60), note: 'Nach der Eintragung schickt das Grundbuchamt eine Mitteilung. Prüfen, ob alles stimmt.' },
    { id: 'grundsteuer', title: 'Grundsteuer-Bescheid prüfen', kind: 'dokument', due: months(3), note: 'Die Stadt schickt einen Bescheid. Bei Fehlern innerhalb eines Monats widersprechen.' },
    { id: 'steuer-haus', title: 'Handwerkerkosten in die Steuererklärung', kind: 'dokument', due: steuer, yearly: true, note: '20 % der Arbeitskosten von Handwerkern sind absetzbar – bis zu 1.200 € im Jahr.' },
    { id: 'wartung', title: 'Heizung warten lassen', kind: 'termin', due: months(12), yearly: true, note: 'Regelmäßige Wartung spart Energie und vermeidet teure Schäden.' },
  ],
  ausbildung: [
    { id: 'steuer-ausb', title: 'Steuererklärung machen (Verlustvortrag)', kind: 'dokument', due: steuer, note: 'Bei einer Zweitausbildung oder Erstausbildung im Job lohnt sich die Erklärung – Kosten können später die Steuer senken.' },
    { id: 'bafoeg-folge', title: 'BAföG-Folgeantrag stellen', kind: 'behoerde', due: months(10), yearly: true, note: 'Spätestens 2 Monate vor Ende des Bewilligungszeitraums stellen, damit das Geld ohne Lücke weiterläuft.' },
    { id: 'kv-25', title: 'Krankenversicherung prüfen', kind: 'vertrag', due: months(12), note: 'Ab 25 endet die Familienversicherung über die Eltern. Dann eigene Versicherung abschließen.' },
  ],
  rente: [
    { id: 'bescheid', title: 'Rentenbescheid prüfen', kind: 'dokument', due: days(30), note: 'Gegen Fehler kann man innerhalb eines Monats Widerspruch einlegen.' },
    { id: 'anpassung', title: 'Rentenanpassung prüfen', kind: 'dokument', due: next(7, 15), yearly: true, note: 'Die Rente steigt meist zum 1. Juli. Die Mitteilung kurz prüfen.' },
    { id: 'steuer-rente', title: 'Steuererklärung als Rentner:in prüfen', kind: 'dokument', due: steuer, yearly: true, note: 'Ob du eine Erklärung machen musst, hängt von der Höhe der Rente ab. Ein Lohnsteuerhilfeverein hilft günstig.' },
  ],
  pflege: [
    { id: 'beratung', title: 'Beratungsbesuch für Pflegegeld', kind: 'termin', due: months(6), yearly: true, note: 'Bei Pflegegeld ist ein Beratungsbesuch Pflicht (Pflegegrad 2–3 halbjährlich, 4–5 vierteljährlich). Sonst kann das Pflegegeld gekürzt werden.' },
    { id: 'hoeher', title: 'Pflegegrad überprüfen', kind: 'behoerde', due: months(12), note: 'Wenn sich der Zustand verschlechtert, einen höheren Pflegegrad beantragen.' },
    { id: 'entlastung', title: 'Entlastungsbetrag aus dem Vorjahr nutzen', kind: 'behoerde', due: next(6, 1), yearly: true, note: 'Nicht genutzte Beträge aus dem Vorjahr verfallen am 30. Juni.' },
    { id: 'steuer-pflege', title: 'Pflege-Pauschbetrag in die Steuererklärung', kind: 'dokument', due: steuer, yearly: true, note: 'Wer unentgeltlich pflegt, kann einen Pauschbetrag absetzen (je nach Pflegegrad bis 1.800 €).' },
  ],
  todesfall: [
    { id: 'vorschuss', title: 'Rentenvorschuss für Hinterbliebene beantragen', kind: 'behoerde', due: days(30), note: 'Ehepartner können innerhalb von 30 Tagen einen Vorschuss auf die Witwen- oder Witwerrente beantragen – bei der Rentenzahlstelle der Post.' },
    { id: 'ausschlagen', title: 'Frist zum Ausschlagen des Erbes', kind: 'behoerde', due: days(42), note: 'Wer das Erbe nicht annehmen will (z. B. bei Schulden), muss es innerhalb von 6 Wochen beim Nachlassgericht ausschlagen.' },
    { id: 'erbschaft', title: 'Erbschaft dem Finanzamt anzeigen', kind: 'behoerde', due: months(3), note: 'Innerhalb von 3 Monaten, wenn das Finanzamt nicht schon durch Notar oder Bank informiert ist.' },
    { id: 'steuer-tod', title: 'Letzte Steuererklärung der verstorbenen Person', kind: 'dokument', due: steuer, note: 'Erben müssen sie abgeben, wenn sie nötig ist. Ein Lohnsteuerhilfeverein kann helfen.' },
  ],
}

/** Ein Vorhaben mit berechnetem Datum und Status */
export interface VorausItem extends Voraus { date: string; planned: boolean }

/** Alle kommenden Schritte eines Projekts – erst ab 14 Tagen vor heute, damit Verpasstes kurz sichtbar bleibt */
export function vorausFor(p: Project, tasks: Task[]): VorausItem[] {
  if (!p.date) return []
  const from = addDays(todayISO(), -14)
  const pt = tasks.filter((t) => t.projectId === p.id)
  return (VORAUS[p.type] ?? [])
    .map((v) => ({ ...v, date: v.due(p.date!), planned: pt.some((t) => t.title === v.title) }))
    .filter((v) => v.date >= from)
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** Text wie „in 3 Wochen“ / „in 5 Monaten“ */
export function wannText(iso: string) {
  const n = Math.round((parseDate(iso).getTime() - parseDate(todayISO()).getTime()) / 86400000)
  if (n < 0) return 'überfällig'
  if (n === 0) return 'heute'
  if (n === 1) return 'morgen'
  if (n < 14) return `in ${n} Tagen`
  if (n < 60) return `in ${Math.round(n / 7)} Wochen`
  if (n < 700) return `in ${Math.round(n / 30.4)} Monaten`
  return `in ${Math.round(n / 365)} Jahren`
}
