import type { Expense, LifeEventType, Project, TaskKind } from './store'

// ---------- Geldbeträge (intern in Cent) ----------

const fmt = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const fmtRound = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

/** 123456 → „1.234,56 €“ (ganze Euro ohne Nachkommastellen) */
export const euro = (cents: number) => (cents % 100 === 0 ? fmtRound : fmt).format(cents / 100)

/** „1.234,56“, „1234.5“, „1 234 €“ → Cent. Gibt null zurück, wenn es keine gültige Zahl ist. */
export function parseEuro(input: string): number | null {
  let s = input.replace(/[€\s]/g, '').trim()
  if (!s) return null
  // Deutsches Format: Punkt = Tausender, Komma = Dezimal. Nur Punkt mit 1–2 Nachkommastellen = Dezimal.
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  return Math.round(parseFloat(s) * 100)
}

/** Cent → Eingabetext „1234,56“ */
export const euroInput = (cents?: number) => (cents == null ? '' : (cents / 100).toFixed(2).replace('.', ',').replace(/,00$/, ''))

// ---------- Summen ----------

export function totals(expenses: Expense[], budget?: number) {
  const paid = expenses.filter((e) => e.status === 'bezahlt').reduce((a, e) => a + e.amount, 0)
  const planned = expenses.filter((e) => e.status === 'geplant').reduce((a, e) => a + e.amount, 0)
  const total = paid + planned
  return { paid, planned, total, budget, free: budget != null ? budget - total : undefined, over: budget != null && total > budget }
}

export const projectExpenses = (expenses: Expense[], p: Project) => expenses.filter((e) => e.projectId === p.id)

// ---------- Geld, das dir zusteht ----------
// Allgemeine Hinweise, ohne Gewähr. Beträge und Regeln können sich jährlich ändern.

export interface Benefit {
  id: string
  title: string
  value: string // worum geht es / wie viel
  how: string // wie bekomme ich es
  link?: { label: string; url: string }
  task: { title: string; kind: TaskKind; note?: string }
}

export const BENEFITS: Record<LifeEventType, Benefit[]> = {
  umzug: [
    {
      id: 'steuer-umzug', title: 'Umzugskosten von der Steuer absetzen',
      value: 'Beruflich bedingter Umzug: Kosten als Werbungskosten. Privat: 20 % der Arbeitskosten für Umzugsfirma und Handwerker direkt von der Steuer abziehen.',
      how: 'Rechnungen aufheben und per Überweisung zahlen (Barzahlung wird nicht anerkannt). In der Steuererklärung angeben.',
      task: { title: 'Belege für Umzugskosten sammeln (Steuer)', kind: 'dokument', note: 'Rechnungen von Umzugsfirma/Handwerkern, nur Überweisungen zählen.' },
    },
    {
      id: 'kaution', title: 'Mietkaution zurückbekommen',
      value: 'Bis zu drei Nettokaltmieten plus Zinsen.',
      how: 'Wohnung ordentlich übergeben, Übergabeprotokoll unterschreiben lassen und die Kaution schriftlich zurückfordern.',
      task: { title: 'Mietkaution schriftlich zurückfordern', kind: 'vertrag' },
    },
    {
      id: 'arbeitgeber', title: 'Zuschuss vom Arbeitgeber',
      value: 'Bei einem Umzug für den Job übernehmen manche Arbeitgeber Umzugskosten steuerfrei.',
      how: 'In der Personalabteilung nachfragen, bevor du Aufträge vergibst.',
      task: { title: 'Arbeitgeber nach Umzugskostenzuschuss fragen', kind: 'termin' },
    },
    {
      id: 'wohngeld', title: 'Wohngeld prüfen',
      value: 'Zuschuss zur Miete bei kleinem oder mittlerem Einkommen.',
      how: 'Mit einem Wohngeldrechner prüfen und bei der Wohngeldstelle der Stadt beantragen.',
      link: { label: 'Wohngeld-Infos des Bundes', url: 'https://www.bmwsb.bund.de' },
      task: { title: 'Anspruch auf Wohngeld prüfen', kind: 'behoerde' },
    },
  ],
  geburt: [
    {
      id: 'kindergeld', title: 'Kindergeld',
      value: 'Rund 250 € pro Kind und Monat, für jedes Kind gleich.',
      how: 'Bei der Familienkasse beantragen, sobald die Geburtsurkunde und die Steuer-ID des Kindes da sind. Höchstens 6 Monate rückwirkend.',
      link: { label: 'Familienkasse', url: 'https://www.arbeitsagentur.de' },
      task: { title: 'Kindergeld bei der Familienkasse beantragen', kind: 'behoerde' },
    },
    {
      id: 'elterngeld', title: 'Elterngeld',
      value: 'Etwa 65–67 % des Nettoeinkommens vor der Geburt, mindestens 300 €, höchstens 1.800 € im Monat.',
      how: 'Bei der Elterngeldstelle beantragen, gern online. Wird nur 3 Monate rückwirkend gezahlt.',
      link: { label: 'Familienportal des Bundes', url: 'https://familienportal.de' },
      task: { title: 'Elterngeld beantragen', kind: 'behoerde', note: 'Nur 3 Monate rückwirkend – nicht zu lange warten.' },
    },
    {
      id: 'mutterschaftsgeld', title: 'Mutterschaftsgeld',
      value: 'Bis zu 13 € pro Tag von der Krankenkasse, dazu ein Zuschuss vom Arbeitgeber bis zum bisherigen Nettogehalt.',
      how: 'Mit der Bescheinigung über den Geburtstermin bei der Krankenkasse beantragen.',
      task: { title: 'Mutterschaftsgeld bei der Krankenkasse beantragen', kind: 'behoerde' },
    },
    {
      id: 'kinderzuschlag', title: 'Kinderzuschlag',
      value: 'Zusätzlich zum Kindergeld, wenn das Einkommen für die Familie knapp ist.',
      how: 'Mit dem „KiZ-Lotsen“ der Familienkasse prüfen und bei der Familienkasse beantragen.',
      link: { label: 'Familienkasse', url: 'https://www.arbeitsagentur.de' },
      task: { title: 'Anspruch auf Kinderzuschlag prüfen', kind: 'behoerde' },
    },
    {
      id: 'betreuung', title: 'Kita- und Betreuungskosten absetzen',
      value: 'Ein großer Teil der Betreuungskosten lässt sich steuerlich absetzen.',
      how: 'Rechnungen der Kita oder Tagesmutter aufheben und in der Steuererklärung angeben.',
      task: { title: 'Belege für Kinderbetreuung sammeln (Steuer)', kind: 'dokument' },
    },
  ],
  hochzeit: [
    {
      id: 'steuerklasse', title: 'Steuerklassen-Kombination wählen',
      value: 'Durch das Ehegattensplitting könnt ihr Steuern sparen, besonders bei unterschiedlichen Einkommen.',
      how: 'Nach der Hochzeit seid ihr automatisch in Steuerklasse IV/IV. Ein Wechsel auf III/V geht beim Finanzamt (Elster).',
      task: { title: 'Steuerklassen-Kombination prüfen und ggf. wechseln', kind: 'behoerde' },
    },
    {
      id: 'versicherungen', title: 'Versicherungen zusammenlegen',
      value: 'Haftpflicht, Hausrat und Rechtsschutz sind als Paar oft deutlich günstiger.',
      how: 'Doppelte Verträge kündigen bzw. auf einen Partnertarif umstellen.',
      task: { title: 'Doppelte Versicherungen zusammenlegen', kind: 'vertrag' },
    },
    {
      id: 'sonderurlaub', title: 'Freier Tag zur Hochzeit',
      value: 'Viele Arbeits- und Tarifverträge sehen bezahlten Sonderurlaub für die eigene Hochzeit vor.',
      how: 'Im Arbeitsvertrag nachsehen bzw. die Personalabteilung fragen.',
      task: { title: 'Sonderurlaub für die Hochzeit beantragen', kind: 'dokument' },
    },
  ],
  jobwechsel: [
    {
      id: 'alg', title: 'Arbeitslosengeld bei einer Lücke',
      value: 'Schützt dein Einkommen, falls zwischen altem und neuem Job Zeit vergeht.',
      how: 'Spätestens 3 Monate vor Ende des alten Jobs arbeitsuchend melden, sonst droht eine Sperrzeit.',
      link: { label: 'Agentur für Arbeit', url: 'https://www.arbeitsagentur.de' },
      task: { title: 'Bei der Agentur für Arbeit arbeitsuchend melden (falls Lücke)', kind: 'behoerde' },
    },
    {
      id: 'bewerbungskosten', title: 'Bewerbungskosten absetzen',
      value: 'Fahrten zu Vorstellungsgesprächen, Bewerbungsfotos, Mappen usw. sind Werbungskosten.',
      how: 'Belege sammeln und in der Steuererklärung angeben.',
      task: { title: 'Belege für Bewerbungskosten sammeln (Steuer)', kind: 'dokument' },
    },
    {
      id: 'resturlaub', title: 'Resturlaub auszahlen lassen',
      value: 'Kannst du Urlaub vor dem Wechsel nicht mehr nehmen, muss er ausgezahlt werden.',
      how: 'Mit dem alten Arbeitgeber klären, schriftlich festhalten.',
      task: { title: 'Resturlaub nehmen oder Auszahlung klären', kind: 'dokument' },
    },
    {
      id: 'umzug-beruflich', title: 'Beruflichen Umzug absetzen',
      value: 'Ziehst du für den neuen Job um, sind die Umzugskosten Werbungskosten.',
      how: 'Alle Rechnungen aufheben, auch für Makler und doppelte Miete.',
      task: { title: 'Belege für beruflichen Umzug sammeln (Steuer)', kind: 'dokument' },
    },
  ],
  trennung: [
    {
      id: 'entlastungsbetrag', title: 'Entlastungsbetrag für Alleinerziehende',
      value: '4.260 € im Jahr steuerfrei (Steuerklasse II), mehr für jedes weitere Kind.',
      how: 'Beim Finanzamt Steuerklasse II beantragen, wenn das Kind bei dir wohnt und du allein lebst.',
      task: { title: 'Steuerklasse II (Alleinerziehend) beantragen', kind: 'behoerde' },
    },
    {
      id: 'unterhaltsvorschuss', title: 'Unterhaltsvorschuss',
      value: 'Der Staat springt ein, wenn der andere Elternteil keinen oder zu wenig Unterhalt zahlt.',
      how: 'Beim Jugendamt deiner Stadt beantragen.',
      task: { title: 'Unterhaltsvorschuss beim Jugendamt beantragen', kind: 'behoerde' },
    },
    {
      id: 'wohngeld', title: 'Wohngeld prüfen',
      value: 'Zuschuss zur Miete, wenn das Einkommen allein nicht reicht.',
      how: 'Mit einem Wohngeldrechner prüfen und bei der Wohngeldstelle beantragen.',
      link: { label: 'Wohngeld-Infos des Bundes', url: 'https://www.bmwsb.bund.de' },
      task: { title: 'Anspruch auf Wohngeld prüfen', kind: 'behoerde' },
    },
    {
      id: 'kinderzuschlag', title: 'Kinderzuschlag',
      value: 'Zusätzlich zum Kindergeld bei kleinem Einkommen.',
      how: 'Mit dem „KiZ-Lotsen“ der Familienkasse prüfen und bei der Familienkasse beantragen.',
      link: { label: 'Familienkasse', url: 'https://www.arbeitsagentur.de' },
      task: { title: 'Anspruch auf Kinderzuschlag prüfen', kind: 'behoerde' },
    },
  ],
  hauskauf: [
    {
      id: 'kfw-wohneigentum', title: 'Förderkredite für Wohneigentum',
      value: 'Zinsgünstige Kredite von KfW, Bundesland oder Gemeinde – besonders für Familien mit Kindern.',
      how: 'Vor Unterschrift des Kaufvertrags über die eigene Bank beantragen. Programme und Bedingungen auf kfw.de prüfen.',
      link: { label: 'kfw.de', url: 'https://www.kfw.de/inlandsfoerderung/Privatpersonen/' },
      task: { title: 'Förderkredit über die Bank beantragen (vor dem Kaufvertrag)', kind: 'vertrag' },
    },
    {
      id: 'handwerker-steuer', title: 'Handwerkerkosten von der Steuer absetzen',
      value: '20 % der Arbeitskosten für Renovierung im selbst bewohnten Zuhause, bis zu 1.200 € Steuerersparnis im Jahr.',
      how: 'Rechnung aufheben und per Überweisung zahlen. Gilt nicht für Neubau-Leistungen.',
      task: { title: 'Handwerkerrechnungen für die Steuer sammeln', kind: 'dokument' },
    },
  ],
  ausbildung: [
    {
      id: 'bafoeg', title: 'BAföG',
      value: 'Monatliche Unterstützung fürs Studium, zur Hälfte als Zuschuss, der Rest zinsfreies Darlehen.',
      how: 'Online über bafög-digital.de beantragen. Gilt erst ab dem Monat der Antragstellung.',
      link: { label: 'bafög-digital.de', url: 'https://www.bafoeg-digital.de' },
      task: { title: 'BAföG online beantragen', kind: 'behoerde' },
    },
    {
      id: 'kindergeld-ausbildung', title: 'Kindergeld bis 25',
      value: 'Kindergeld läuft während Ausbildung oder Erststudium weiter bis zum 25. Geburtstag.',
      how: 'Ausbildungs- oder Studienbescheinigung an die Familienkasse schicken.',
      task: { title: 'Bescheinigung an die Familienkasse schicken', kind: 'behoerde' },
    },
  ],
  rente: [
    {
      id: 'rente-steuer', title: 'Steuern im Ruhestand senken',
      value: 'Beiträge zur Kranken- und Pflegeversicherung sowie Handwerker- und Haushaltshilfen mindern die Steuer.',
      how: 'Belege sammeln und in der Steuererklärung angeben. Lohnsteuerhilfevereine helfen günstig.',
      task: { title: 'Belege für die Steuererklärung im Ruhestand sammeln', kind: 'dokument' },
    },
  ],
  pflege: [
    {
      id: 'pflegegeld', title: 'Pflegegeld',
      value: 'Ab Pflegegrad 2 monatliches Geld, wenn Angehörige zu Hause pflegen.',
      how: 'Pflegegrad bei der Pflegekasse beantragen – Leistungen gibt es ab dem Antragsmonat.',
      task: { title: 'Pflegegeld nach Einstufung prüfen', kind: 'behoerde' },
    },
    {
      id: 'pflege-pauschbetrag', title: 'Pflege-Pauschbetrag (Steuer)',
      value: 'Wer unentgeltlich pflegt, kann je nach Pflegegrad einen festen Betrag von der Steuer absetzen.',
      how: 'In der Steuererklärung angeben, Nachweis des Pflegegrads beilegen.',
      task: { title: 'Pflege-Pauschbetrag in der Steuererklärung angeben', kind: 'dokument' },
    },
  ],
  todesfall: [
    {
      id: 'sterbevierteljahr', title: 'Sterbevierteljahr',
      value: 'Hinterbliebene Ehepartner bekommen 3 Monate lang die volle Rente der verstorbenen Person weiter.',
      how: 'Vorschuss innerhalb von 30 Tagen beim Renten Service der Deutschen Post beantragen.',
      task: { title: 'Vorschuss Sterbevierteljahr beantragen', kind: 'behoerde' },
    },
    {
      id: 'bestattung-steuer', title: 'Bestattungskosten absetzen',
      value: 'Wenn der Nachlass die Kosten nicht deckt, können sie als außergewöhnliche Belastung zählen.',
      how: 'Rechnungen aufheben und in der Steuererklärung angeben.',
      task: { title: 'Rechnungen der Bestattung aufheben (Steuer)', kind: 'dokument' },
    },
  ],
  sonstiges: [],
}
