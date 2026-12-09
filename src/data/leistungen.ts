/**
 * „Geld, das dir zusteht“ – Leistungs-Check nach festen Regeln (ohne KI).
 * Allgemeine Orientierung, ohne Gewähr. Beträge und Grenzen ändern sich jährlich;
 * deshalb nennen wir Beträge nur ungefähr und verweisen auf die offiziellen Stellen.
 */
import type { LifeEventType, Project } from './store'

export type Q = 'kinder' | 'baby' | 'alleinerziehend' | 'miete' | 'wenig' | 'ausbildung' | 'pflege' | 'rente' | 'pendeln' | 'steuer'

export const LEISTUNG_QUESTIONS: { id: Q; text: string; hint?: string }[] = [
  { id: 'kinder', text: 'Hast du Kinder unter 18 (oder bis 25 in Ausbildung)?' },
  { id: 'baby', text: 'Erwartest du ein Baby oder ist dein Kind jünger als 14 Monate?' },
  { id: 'alleinerziehend', text: 'Bist du alleinerziehend?' },
  { id: 'miete', text: 'Wohnst du zur Miete?' },
  { id: 'wenig', text: 'Ist euer Einkommen eher knapp?', hint: 'Grob: allein unter ca. 1.500 € netto, als Familie unter ca. 3.000 € netto im Monat.' },
  { id: 'ausbildung', text: 'Bist du in Ausbildung oder im Studium?' },
  { id: 'pflege', text: 'Pflegst du einen Angehörigen?' },
  { id: 'rente', text: 'Bist du in Rente oder gehst du bald?' },
  { id: 'pendeln', text: 'Pendelst du zur Arbeit oder bist du beruflich umgezogen?' },
  { id: 'steuer', text: 'Machst du jedes Jahr eine Steuererklärung?' },
]

export type Antworten = Partial<Record<Q, boolean>>

export interface Leistung {
  id: string
  title: string
  value: string
  how: string
  link?: { label: string; url: string }
  task: string
  events: LifeEventType[] // passt zu diesen Lebensprojekten (für die Zuordnung der Aufgabe)
  /** vorsichtige Schätzung in € pro Jahr – nur für die Gesamtsumme im Geld-Radar */
  jahr: number
  sicher: boolean // true: Anspruch sehr wahrscheinlich; false: „prüfen lohnt sich“
  when: (a: Antworten) => boolean
}

const yes = (v?: boolean) => v === true

export const LEISTUNGEN: Leistung[] = [
  {
    id: 'kindergeld', jahr: 3000, title: 'Kindergeld', sicher: true, events: ['geburt'],
    value: 'Rund 250 € pro Kind und Monat – unabhängig vom Einkommen.',
    how: 'Bei der Familienkasse beantragen, auch online. Rückwirkend nur für 6 Monate.',
    link: { label: 'Familienkasse', url: 'https://www.arbeitsagentur.de/familie-und-kinder/kindergeld-beantragen' },
    task: 'Kindergeld beantragen bzw. prüfen', when: (a) => yes(a.kinder) || yes(a.baby),
  },
  {
    id: 'elterngeld', jahr: 3600, title: 'Elterngeld', sicher: true, events: ['geburt'],
    value: '65–100 % des wegfallenden Einkommens, mindestens 300 € im Monat.',
    how: 'Bei der Elterngeldstelle beantragen. Rückwirkend nur für 3 Lebensmonate – früh stellen.',
    link: { label: 'Elterngeld-Rechner in Livoja', url: '#/rechner/elterngeld' },
    task: 'Elterngeld beantragen', when: (a) => yes(a.baby),
  },
  {
    id: 'kinderzuschlag', jahr: 1800, title: 'Kinderzuschlag', sicher: false, events: ['geburt', 'trennung'],
    value: 'Bis knapp 300 € pro Kind und Monat zusätzlich zum Kindergeld – für Familien mit kleinem Einkommen.',
    how: 'Bei der Familienkasse beantragen. Der „KiZ-Lotse“ der Familienkasse zeigt in 5 Minuten, ob es klappt.',
    link: { label: 'KiZ-Lotse', url: 'https://www.arbeitsagentur.de/familie-und-kinder/kinderzuschlag-verstehen/kiz-lotse' },
    task: 'Kinderzuschlag prüfen und beantragen', when: (a) => (yes(a.kinder) || yes(a.baby)) && yes(a.wenig),
  },
  {
    id: 'but', jahr: 200, title: 'Bildung und Teilhabe', sicher: false, events: ['geburt'],
    value: 'Zuschüsse für Schulbedarf, Klassenfahrten, Mittagessen, Nachhilfe und Vereine.',
    how: 'Wer Kinderzuschlag oder Wohngeld bekommt, kann es bei der Stadt oder dem Landkreis beantragen.',
    task: 'Bildung und Teilhabe beantragen', when: (a) => yes(a.kinder) && yes(a.wenig),
  },
  {
    id: 'unterhaltsvorschuss', jahr: 2400, title: 'Unterhaltsvorschuss', sicher: false, events: ['trennung'],
    value: 'Monatlicher Vorschuss, wenn der andere Elternteil keinen oder zu wenig Unterhalt zahlt.',
    how: 'Beim Jugendamt beantragen.',
    task: 'Unterhaltsvorschuss beim Jugendamt beantragen', when: (a) => yes(a.alleinerziehend) && (yes(a.kinder) || yes(a.baby)),
  },
  {
    id: 'entlastung-allein', jahr: 800, title: 'Steuer-Entlastung für Alleinerziehende', sicher: true, events: ['trennung'],
    value: 'Ein Freibetrag von über 4.000 € im Jahr senkt die Steuer – mit Steuerklasse 2 schon im Monatsgehalt.',
    how: 'Steuerklasse 2 beim Finanzamt beantragen bzw. in der Steuererklärung angeben.',
    task: 'Steuerklasse 2 für Alleinerziehende beantragen', when: (a) => yes(a.alleinerziehend),
  },
  {
    id: 'wohngeld', jahr: 2000, title: 'Wohngeld', sicher: false, events: ['umzug', 'trennung', 'rente', 'ausbildung'],
    value: 'Zuschuss zur Miete – oft mehrere hundert Euro im Monat, auch für Rentner und Berufstätige.',
    how: 'Bei der Wohngeldstelle der Stadt beantragen. Viele Städte haben einen Online-Rechner.',
    task: 'Wohngeld-Anspruch prüfen und beantragen', when: (a) => yes(a.miete) && yes(a.wenig) && !yes(a.ausbildung),
  },
  {
    id: 'bafoeg', jahr: 4800, title: 'BAföG oder Berufsausbildungsbeihilfe', sicher: false, events: ['ausbildung'],
    value: 'Monatliche Unterstützung fürs Studium bzw. für Azubis, die nicht bei den Eltern wohnen.',
    how: 'BAföG online beantragen, BAB bei der Agentur für Arbeit. Gilt erst ab dem Antragsmonat.',
    link: { label: 'BAföG Digital', url: 'https://www.bafoeg-digital.de' },
    task: 'BAföG bzw. BAB beantragen', when: (a) => yes(a.ausbildung),
  },
  {
    id: 'rundfunk', jahr: 220, title: 'Befreiung vom Rundfunkbeitrag', sicher: false, events: ['ausbildung', 'rente'],
    value: 'Spart rund 220 € im Jahr – z. B. bei BAföG (ohne Eltern), Grundsicherung oder Bürgergeld.',
    how: 'Beim Beitragsservice beantragen, Bescheid der Leistung beilegen.',
    task: 'Befreiung vom Rundfunkbeitrag beantragen', when: (a) => yes(a.wenig) && (yes(a.ausbildung) || yes(a.rente)),
  },
  {
    id: 'pflege', jahr: 4000, title: 'Pflegeleistungen und Entlastung', sicher: true, events: ['pflege'],
    value: 'Pflegegeld ab Pflegegrad 2, monatlicher Entlastungsbetrag ab Pflegegrad 1, dazu der Pflege-Pauschbetrag in der Steuer.',
    how: 'Pflegegrad bei der Pflegekasse beantragen – Leistungen gibt es ab dem Antragsmonat.',
    task: 'Pflegegrad und Pflegeleistungen beantragen', when: (a) => yes(a.pflege),
  },
  {
    id: 'grundsicherung', jahr: 2400, title: 'Grundsicherung im Alter', sicher: false, events: ['rente'],
    value: 'Aufstockung, wenn die Rente nicht zum Leben reicht. Viele Berechtigte beantragen sie nie.',
    how: 'Beim Sozialamt beantragen. Kinder müssen meist nicht zahlen (erst ab sehr hohem Einkommen).',
    task: 'Grundsicherung im Alter prüfen', when: (a) => yes(a.rente) && yes(a.wenig),
  },
  {
    id: 'pendler', jahr: 500, title: 'Pendler- und Umzugskosten absetzen', sicher: true, events: ['umzug', 'jobwechsel'],
    value: 'Entfernungspauschale für jeden Arbeitstag und beruflich bedingte Umzugskosten senken die Steuer.',
    how: 'In der Steuererklärung angeben, Belege aufheben.',
    task: 'Fahrt- und Umzugskosten für die Steuererklärung sammeln', when: (a) => yes(a.pendeln),
  },
  {
    id: 'steuer', jahr: 1000, title: 'Steuererklärung machen', sicher: false, events: [],
    value: 'Angestellte bekommen im Schnitt rund 1.000 € zurück – auch rückwirkend für die letzten 4 Jahre.',
    how: 'Kostenlos über ELSTER, mit einer Steuer-App oder einem Lohnsteuerhilfeverein.',
    link: { label: 'ELSTER', url: 'https://www.elster.de' },
    task: 'Steuererklärung machen (auch rückwirkend)', when: (a) => a.steuer === false,
  },
]

/** Vorbelegung aus den Lebensprojekten */
export function vorbelegen(projects: Project[]): Antworten {
  const has = (t: LifeEventType) => projects.some((p) => p.type === t)
  const a: Antworten = {}
  if (has('geburt')) a.baby = true
  if (has('ausbildung')) a.ausbildung = true
  if (has('pflege')) a.pflege = true
  if (has('rente')) a.rente = true
  return a
}

export const LEISTUNG_KEY = 'livo-leistungen'

/** Gespeicherte Antworten (oder Vorbelegung aus den Projekten) */
export function readAntworten(projects: Project[]): { a: Antworten; stored: boolean } {
  try { const s = JSON.parse(localStorage.getItem(LEISTUNG_KEY) ?? 'null'); if (s) return { a: s, stored: true } } catch { /* egal */ }
  return { a: vorbelegen(projects), stored: false }
}

/** Geld-Radar: passende Leistungen und die geschätzte Summe pro Jahr */
export function geldRadar(a: Antworten) {
  const hits = LEISTUNGEN.filter((l) => l.when(a)).sort((x, y) => Number(y.sicher) - Number(x.sicher) || y.jahr - x.jahr)
  return { hits, sum: hits.reduce((n, l) => n + l.jahr, 0) }
}

export const euro = (n: number) => `${n.toLocaleString('de-DE')} €`
