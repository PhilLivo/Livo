/**
 * Musterbriefe: feste Vorlagen, die mit den eigenen Angaben gefüllt werden.
 * Allgemeine Vorlagen ohne Gewähr – keine Rechtsberatung.
 */
import type { LifeEventType } from './store'

export interface LetterField {
  id: string
  label: string
  placeholder?: string
  type?: 'text' | 'date' | 'textarea' | 'check'
  optional?: boolean
}

export interface LetterValues { [id: string]: string }

export interface LetterTemplate {
  id: string
  title: string
  emoji: string
  sub: string
  events: LifeEventType[]
  recipientLabel: string
  fields: LetterField[]
  /** Muss eigenhändig unterschrieben werden (E-Mail reicht nicht) */
  signed?: boolean
  hint?: string
  build: (v: LetterValues) => { subject: string; body: string; attachment?: string }
  defaults?: () => LetterValues
}

export const fmtDate = (iso?: string) => iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''
const toISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/**
 * Mieter: Geht die Kündigung bis zum 3. Werktag (Mo–Sa) eines Monats zu, endet die Miete mit Ablauf des
 * übernächsten Monats, sonst einen Monat später. Wir rechnen 2 Tage Postlaufzeit ein.
 */
export function rentEndDate(sent = new Date()): string {
  const arrives = new Date(sent.getFullYear(), sent.getMonth(), sent.getDate() + 2)
  let workdays = 0
  for (let day = 1; day <= arrives.getDate(); day++) {
    if (new Date(arrives.getFullYear(), arrives.getMonth(), day).getDay() !== 0) workdays++
  }
  const monthsAhead = workdays <= 3 ? 3 : 4
  return toISO(new Date(arrives.getFullYear(), arrives.getMonth() + monthsAhead, 0))
}

const ref = (label: string, v?: string) => (v?.trim() ? `${label}: ${v.trim()}\n` : '')

export const LETTERS: LetterTemplate[] = [
  {
    id: 'kuendigung-miete', title: 'Mietvertrag kündigen', emoji: '🏠', sub: 'Kündigung der Wohnung als Mieter:in',
    events: ['umzug', 'trennung'], recipientLabel: 'Vermieter:in (Name und Adresse)', signed: true,
    hint: 'Die gesetzliche Frist für Mieter beträgt 3 Monate. Geht die Kündigung bis zum 3. Werktag eines Monats zu, zählt dieser Monat mit. Per Einschreiben oder mit Zeugen einwerfen.',
    fields: [
      { id: 'wohnung', label: 'Adresse der Wohnung', placeholder: 'Musterstraße 1, 2. OG links, 12345 Musterstadt' },
      { id: 'vertrag', label: 'Mietvertrag vom', type: 'date', optional: true },
      { id: 'ende', label: 'Kündigung zum', type: 'date' },
      { id: 'mieter', label: 'Weitere Mieter:innen im Vertrag', placeholder: 'z. B. Partner:in – muss mit unterschreiben', optional: true },
    ],
    defaults: () => ({ ende: rentEndDate() }),
    build: (v) => ({
      subject: 'Kündigung des Mietvertrags',
      body: `hiermit kündige ich${v.mieter?.trim() ? ' (gemeinsam mit ' + v.mieter.trim() + ')' : ''} das Mietverhältnis über die Wohnung ${v.wohnung || '[Adresse]'}${v.vertrag ? `, Mietvertrag vom ${fmtDate(v.vertrag)},` : ''} fristgerecht zum ${fmtDate(v.ende) || '[Datum]'}, hilfsweise zum nächstmöglichen Zeitpunkt.

Bitte bestätigen Sie mir den Eingang dieser Kündigung und das Ende des Mietverhältnisses schriftlich. Für die Wohnungsübergabe schlage ich vor, rechtzeitig einen Termin zu vereinbaren.

Die Mietkaution überweisen Sie bitte nach der Abrechnung auf mein Konto, das ich Ihnen bei der Übergabe mitteile.`,
    }),
  },
  {
    id: 'kuendigung-vertrag', title: 'Vertrag kündigen', emoji: '📄', sub: 'Strom, Internet, Handy, Fitnessstudio, Versicherung',
    events: ['umzug', 'trennung', 'jobwechsel', 'sonstiges'], recipientLabel: 'Anbieter (Name und Adresse)',
    hint: 'Bei Internet und Telefon gibt es ein Sonderkündigungsrecht mit 1 Monat Frist, wenn der Anbieter am neuen Wohnort nicht liefern kann.',
    fields: [
      { id: 'vertrag', label: 'Art des Vertrags', placeholder: 'z. B. Stromvertrag, Mitgliedschaft' },
      { id: 'nummer', label: 'Kunden- oder Vertragsnummer', optional: true },
      { id: 'ende', label: 'Kündigung zum (leer = nächstmöglicher Zeitpunkt)', type: 'date', optional: true },
      { id: 'umzug', label: 'Wegen Umzug kündigen (Sonderkündigung)', type: 'check', optional: true },
    ],
    build: (v) => ({
      subject: `Kündigung ${v.vertrag?.trim() ? 'meines ' + v.vertrag.trim() : 'meines Vertrags'}`,
      body: `${ref('Kunden-/Vertragsnummer', v.nummer)}${v.nummer?.trim() ? '\n' : ''}hiermit kündige ich ${v.vertrag?.trim() ? 'meinen ' + v.vertrag.trim() : 'meinen Vertrag'} ${v.ende ? `zum ${fmtDate(v.ende)}, hilfsweise zum nächstmöglichen Zeitpunkt` : 'zum nächstmöglichen Zeitpunkt'}.${v.umzug === '1' ? '\n\nGrund ist mein Umzug. Ich mache von meinem Sonderkündigungsrecht Gebrauch, soweit Sie die Leistung an meiner neuen Adresse nicht in gleicher Form erbringen können. Eine Meldebestätigung reiche ich auf Wunsch nach.' : ''}

Bitte bestätigen Sie mir die Kündigung und das Vertragsende schriftlich. Einer Verlängerung oder Rückwerbung per Telefon widerspreche ich.

Eine erteilte Einzugsermächtigung (SEPA-Lastschriftmandat) widerrufe ich zum Vertragsende.`,
    }),
  },
  {
    id: 'adresse', title: 'Neue Adresse mitteilen', emoji: '📬', sub: 'Für Bank, Versicherungen, Arbeitgeber',
    events: ['umzug', 'ausbildung', 'trennung'], recipientLabel: 'Empfänger (Name und Adresse)',
    fields: [
      { id: 'nummer', label: 'Kunden-, Versicherungs- oder Personalnummer', optional: true },
      { id: 'alt', label: 'Alte Adresse', placeholder: 'Alte Straße 1, 12345 Altstadt' },
      { id: 'neu', label: 'Neue Adresse', placeholder: 'Neue Straße 2, 54321 Neustadt' },
      { id: 'ab', label: 'Gültig ab', type: 'date' },
    ],
    build: (v) => ({
      subject: 'Mitteilung meiner neuen Adresse',
      body: `${ref('Kunden-/Vertragsnummer', v.nummer)}${v.nummer?.trim() ? '\n' : ''}ich bin umgezogen. Bitte ändern Sie meine Adresse ab dem ${fmtDate(v.ab) || '[Datum]'}:

Bisher: ${v.alt || '[alte Adresse]'}
Neu: ${v.neu || '[neue Adresse]'}

Bitte schicken Sie künftige Post an die neue Adresse und bestätigen Sie mir die Änderung kurz.`,
    }),
  },
  {
    id: 'name', title: 'Neuen Namen mitteilen', emoji: '💍', sub: 'Namensänderung nach der Hochzeit',
    events: ['hochzeit'], recipientLabel: 'Empfänger (Name und Adresse)',
    fields: [
      { id: 'nummer', label: 'Kunden-, Versicherungs- oder Personalnummer', optional: true },
      { id: 'alt', label: 'Bisheriger Name' },
      { id: 'neu', label: 'Neuer Name' },
      { id: 'datum', label: 'Datum der Eheschließung', type: 'date' },
    ],
    build: (v) => ({
      subject: 'Änderung meines Namens',
      body: `${ref('Kunden-/Vertragsnummer', v.nummer)}${v.nummer?.trim() ? '\n' : ''}durch meine Eheschließung am ${fmtDate(v.datum) || '[Datum]'} hat sich mein Name geändert.

Bisheriger Name: ${v.alt || '[bisheriger Name]'}
Neuer Name: ${v.neu || '[neuer Name]'}

Bitte ändern Sie meine Daten entsprechend und bestätigen Sie mir die Änderung. Falls Sie neue Karten oder Unterlagen ausstellen, schicken Sie diese bitte auf meinen neuen Namen.`,
      attachment: 'Kopie der Eheurkunde',
    }),
  },
  {
    id: 'kuendigung-arbeit', title: 'Arbeitsvertrag kündigen', emoji: '💼', sub: 'Ordentliche Kündigung als Arbeitnehmer:in',
    events: ['jobwechsel', 'rente'], recipientLabel: 'Arbeitgeber (Firma, Ansprechperson, Adresse)', signed: true,
    hint: 'Die Kündigung muss auf Papier und eigenhändig unterschrieben sein – E-Mail oder WhatsApp sind unwirksam. Am besten persönlich gegen Empfangsbestätigung abgeben.',
    fields: [
      { id: 'ende', label: 'Kündigung zum', type: 'date' },
      { id: 'zeugnis', label: 'Um ein qualifiziertes Arbeitszeugnis bitten', type: 'check', optional: true },
    ],
    defaults: () => ({ zeugnis: '1' }),
    build: (v) => ({
      subject: 'Kündigung meines Arbeitsverhältnisses',
      body: `hiermit kündige ich mein Arbeitsverhältnis ordentlich und fristgerecht zum ${fmtDate(v.ende) || '[Datum]'}, hilfsweise zum nächstmöglichen Zeitpunkt.

Bitte bestätigen Sie mir den Erhalt dieser Kündigung und das Ende des Arbeitsverhältnisses schriftlich.${v.zeugnis === '1' ? '\n\nAußerdem bitte ich um ein qualifiziertes Arbeitszeugnis.' : ''}

Für die Zusammenarbeit bedanke ich mich.`,
    }),
  },
  {
    id: 'elternzeit', title: 'Elternzeit anmelden', emoji: '👶', sub: 'Antrag beim Arbeitgeber',
    events: ['geburt'], recipientLabel: 'Arbeitgeber (Firma, Ansprechperson, Adresse)', signed: true,
    hint: 'Spätestens 7 Wochen vor Beginn schriftlich und eigenhändig unterschrieben anmelden. Für die ersten 2 Jahre musst du verbindlich festlegen, wann du Elternzeit nimmst.',
    fields: [
      { id: 'kind', label: 'Name des Kindes (falls schon bekannt)', optional: true },
      { id: 'geburt', label: 'Geburtsdatum bzw. errechneter Termin', type: 'date' },
      { id: 'von', label: 'Elternzeit von', type: 'date' },
      { id: 'bis', label: 'Elternzeit bis', type: 'date' },
    ],
    build: (v) => ({
      subject: 'Anmeldung von Elternzeit',
      body: `hiermit nehme ich für mein Kind${v.kind?.trim() ? ' ' + v.kind.trim() : ''}, geboren bzw. erwartet am ${fmtDate(v.geburt) || '[Datum]'}, Elternzeit nach § 16 BEEG in Anspruch:

vom ${fmtDate(v.von) || '[Datum]'} bis zum ${fmtDate(v.bis) || '[Datum]'}.

Bitte bestätigen Sie mir die Elternzeit schriftlich, damit ich die Bestätigung für den Elterngeldantrag nutzen kann.`,
      attachment: 'Geburtsurkunde bzw. Bescheinigung über den errechneten Termin (wird nachgereicht)',
    }),
  },
  {
    id: 'widerspruch', title: 'Widerspruch gegen einen Bescheid', emoji: '✋', sub: 'Gegen eine Entscheidung einer Behörde',
    events: ['geburt', 'umzug', 'trennung', 'rente', 'pflege', 'ausbildung', 'jobwechsel', 'sonstiges'], recipientLabel: 'Behörde (Name und Adresse aus dem Bescheid)', signed: true,
    hint: 'Frist: in der Regel 1 Monat ab Zugang des Bescheids – steht in der Rechtsbehelfsbelehrung. Die Begründung kannst du nachreichen, Hauptsache die Frist ist gewahrt.',
    fields: [
      { id: 'zeichen', label: 'Aktenzeichen bzw. Geschäftszeichen' },
      { id: 'datum', label: 'Bescheid vom', type: 'date' },
      { id: 'worum', label: 'Worum geht es?', placeholder: 'z. B. Ablehnung meines Antrags auf Wohngeld' },
      { id: 'grund', label: 'Begründung (leer = wird nachgereicht)', type: 'textarea', optional: true },
    ],
    build: (v) => ({
      subject: `Widerspruch gegen Ihren Bescheid vom ${fmtDate(v.datum) || '[Datum]'}`,
      body: `${ref('Aktenzeichen', v.zeichen)}\nhiermit lege ich Widerspruch gegen Ihren Bescheid vom ${fmtDate(v.datum) || '[Datum]'}${v.worum?.trim() ? ` (${v.worum.trim()})` : ''} ein.

${v.grund?.trim() ? `Begründung:\n${v.grund.trim()}` : 'Eine ausführliche Begründung reiche ich nach. Bitte gewähren Sie mir dafür Akteneinsicht bzw. eine angemessene Frist.'}

Bitte bestätigen Sie mir den Eingang dieses Widerspruchs.`,
    }),
  },
  {
    id: 'pflegegrad', title: 'Pflegegrad beantragen', emoji: '🤲', sub: 'Formloser Antrag bei der Pflegekasse',
    events: ['pflege'], recipientLabel: 'Pflegekasse (bei der Krankenkasse der pflegebedürftigen Person)',
    hint: 'Leistungen gibt es ab dem Monat, in dem der Antrag eingeht – also lieber heute als morgen.',
    fields: [
      { id: 'person', label: 'Pflegebedürftige Person (Name, Geburtsdatum)' },
      { id: 'nummer', label: 'Versichertennummer', optional: true },
      { id: 'leistung', label: 'Gewünschte Leistung', placeholder: 'z. B. Pflegegeld, Pflegesachleistung', optional: true },
      { id: 'vertretung', label: 'Ich stelle den Antrag als Bevollmächtigte:r', type: 'check', optional: true },
    ],
    build: (v) => ({
      subject: 'Antrag auf Leistungen der Pflegeversicherung',
      body: `${ref('Versichertennummer', v.nummer)}${v.nummer?.trim() ? '\n' : ''}hiermit beantrage ich ${v.vertretung === '1' ? 'im Namen von' : 'für'} ${v.person || '[Name, Geburtsdatum]'} Leistungen der Pflegeversicherung${v.leistung?.trim() ? `, insbesondere ${v.leistung.trim()}` : ''}, und bitte um Feststellung eines Pflegegrads.

Bitte schicken Sie mir die nötigen Formulare und beauftragen Sie den Medizinischen Dienst mit der Begutachtung. Außerdem bitte ich um einen Termin für eine Pflegeberatung.`,
      attachment: v.vertretung === '1' ? 'Kopie der Vollmacht' : undefined,
    }),
  },
  {
    id: 'kuendigung-tod', title: 'Vertrag wegen Todesfall kündigen', emoji: '🕊️', sub: 'Verträge einer verstorbenen Person beenden',
    events: ['todesfall'], recipientLabel: 'Anbieter (Name und Adresse)',
    fields: [
      { id: 'person', label: 'Name der verstorbenen Person' },
      { id: 'tod', label: 'Todestag', type: 'date' },
      { id: 'vertrag', label: 'Art des Vertrags', placeholder: 'z. B. Mobilfunkvertrag, Zeitschriften-Abo' },
      { id: 'nummer', label: 'Kunden- oder Vertragsnummer', optional: true },
      { id: 'rolle', label: 'Du bist …', placeholder: 'z. B. Sohn und Erbe, Ehefrau' },
    ],
    build: (v) => ({
      subject: `Kündigung wegen Todesfall – ${v.person || '[Name]'}`,
      body: `${ref('Kunden-/Vertragsnummer', v.nummer)}${v.nummer?.trim() ? '\n' : ''}${v.person || '[Name]'} ist am ${fmtDate(v.tod) || '[Datum]'} verstorben. Als ${v.rolle || '[Beziehung]'} kündige ich hiermit ${v.vertrag?.trim() ? 'den ' + v.vertrag.trim() : 'den Vertrag'} zum nächstmöglichen Zeitpunkt, bei Verträgen mit Sonderkündigungsrecht im Todesfall mit sofortiger Wirkung.

Bitte bestätigen Sie die Kündigung schriftlich, stellen Sie alle Abbuchungen ein und erstatten Sie zu viel gezahlte Beiträge.`,
      attachment: 'Kopie der Sterbeurkunde',
    }),
  },
]

/** Passender Musterbrief zu einer Aufgabe */
export function letterForTask(title: string, type?: LifeEventType): LetterTemplate | undefined {
  const t = title.toLowerCase()
  const id =
    /alte wohnung kündigen|mietvertrag kündigen/.test(t) ? 'kuendigung-miete'
    : /kündigungsfrist prüfen und kündigen|arbeitsverhältnis beenden/.test(t) ? 'kuendigung-arbeit'
    : /elternzeit/.test(t) ? 'elternzeit'
    : /pflegegrad/.test(t) ? 'pflegegrad'
    : /bank, versicherungen & arbeitgeber informieren/.test(t) ? (type === 'hochzeit' ? 'name' : 'adresse')
    : /verträge kündigen|mitgliedschaften .*kündigen/.test(t) ? (type === 'todesfall' ? 'kuendigung-tod' : 'kuendigung-vertrag')
    : undefined
  return LETTERS.find((l) => l.id === id)
}
