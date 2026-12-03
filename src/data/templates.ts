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
    { title: 'Mutterschutz: Beginn mit Arbeitgeber klären', kind: 'dokument', offset: -45, need: 'angestellt', note: 'Der Mutterschutz beginnt 6 Wochen vor dem errechneten Termin und endet in der Regel 8 Wochen nach der Geburt (bei Früh- oder Mehrlingsgeburten 12 Wochen). Gilt für die Schwangere.' },
    { title: 'Kinderarzt suchen und U-Untersuchungen planen', kind: 'termin', offset: -30, note: 'Die U2 findet meist noch in der Klinik statt (3.–10. Lebenstag), die U3 in der 4.–5. Lebenswoche beim Kinderarzt. Viele Praxen nehmen neue Patienten nur nach Anmeldung auf.' },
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
  hauskauf: [
    { title: 'Budget und Finanzierungsrahmen klären', kind: 'vertrag', offset: -120, need: 'finanzierung', note: 'Faustregel: Kaufnebenkosten (Grunderwerbsteuer, Notar, Grundbuch, ggf. Makler) machen 10–15 % des Kaufpreises aus.' },
    { title: 'Fördermöglichkeiten prüfen (KfW, Bundesland, Gemeinde)', kind: 'dokument', offset: -100, note: 'Förderkredite müssen meist vor dem Kaufvertrag beantragt werden.' },
    { title: 'Finanzierungsbestätigung der Bank einholen', kind: 'vertrag', offset: -90, need: 'finanzierung' },
    { title: 'Unterlagen anfordern: Grundbuchauszug, Energieausweis, Flurkarte', kind: 'dokument', offset: -60 },
    { title: 'Protokolle der Eigentümerversammlungen und Wirtschaftsplan prüfen', kind: 'dokument', offset: -60, only: 'wohnung', note: 'Zeigt geplante Sanierungen, Rücklagen und Streit in der Gemeinschaft.' },
    { title: 'Gutachter zur Besichtigung mitnehmen', kind: 'termin', offset: -45, only: 'alt', note: 'Bei älteren Häusern lohnt sich der Blick von Fachleuten auf Dach, Feuchtigkeit und Heizung.' },
    { title: 'Kaufvertragsentwurf vom Notar prüfen', kind: 'dokument', offset: -30, note: 'Als Verbraucher bekommst du den Entwurf in der Regel 2 Wochen vor dem Notartermin. Nutze die Zeit.' },
    { title: 'Darlehensvertrag unterschreiben', kind: 'vertrag', offset: -21, need: 'finanzierung' },
    { title: 'Wohngebäudeversicherung abschließen', kind: 'vertrag', offset: -14, unless: 'wohnung', note: 'Spätestens ab Übergabe muss das Haus versichert sein.' },
    { title: 'Notartermin: Kaufvertrag beurkunden', kind: 'termin', offset: 0 },
    { title: 'Grunderwerbsteuer zahlen', kind: 'behoerde', offset: 30, note: 'Der Bescheid kommt vom Finanzamt. Je nach Bundesland 3,5–6,5 % des Kaufpreises.' },
    { title: 'Kaufpreis nach Fälligkeitsmitteilung des Notars zahlen', kind: 'vertrag', offset: 45, note: 'Erst zahlen, wenn der Notar schriftlich mitteilt, dass alles bereit ist.' },
    { title: 'Schlüsselübergabe mit Protokoll und Zählerständen', kind: 'termin', offset: 60 },
    { title: 'Umzug planen (eigenes Lebensprojekt anlegen)', kind: 'termin', offset: 60, only: 'selbst' },
    { title: 'Grundbucheintragung prüfen', kind: 'behoerde', offset: 120, note: 'Erst mit der Eintragung im Grundbuch gehört dir die Immobilie.' },
  ],
  ausbildung: [
    { title: 'Bewerbungsfristen prüfen und bewerben', kind: 'dokument', offset: -150, unless: 'ausbildung', note: 'Bei zulassungsbeschränkten Fächern oft 15. Juli (Wintersemester) bzw. 15. Januar (Sommersemester).' },
    { title: 'Ausbildungsvertrag prüfen und unterschreiben', kind: 'vertrag', offset: -90, only: 'ausbildung' },
    { title: 'BAföG beantragen', kind: 'behoerde', offset: -60, only: 'geld', unless: 'ausbildung', note: 'BAföG gibt es frühestens ab dem Monat, in dem du den Antrag stellst – nicht rückwirkend. Lieber früh und unvollständig stellen.' },
    { title: 'Berufsausbildungsbeihilfe (BAB) prüfen', kind: 'behoerde', offset: -60, only: 'ausbildung', note: 'Für Azubis, die nicht bei den Eltern wohnen können – bei der Agentur für Arbeit.' },
    { title: 'Einschreibung (Immatrikulation) erledigen', kind: 'behoerde', offset: -45, unless: 'ausbildung' },
    { title: 'Wohnung oder WG-Zimmer suchen', kind: 'vertrag', offset: -45, only: 'umzug' },
    { title: 'Krankenversicherung klären', kind: 'vertrag', offset: -30, note: 'Bis 25 oft über die Familie versichert. Danach studentisch versichert, Azubis sind selbst pflichtversichert.' },
    { title: 'Semesterbeitrag zahlen', kind: 'dokument', offset: -21, unless: 'ausbildung', note: 'Ohne Zahlung keine Einschreibung bzw. Rückmeldung.' },
    { title: 'Kindergeld: Nachweis an die Familienkasse schicken', kind: 'behoerde', offset: 14, note: 'Während Ausbildung oder Erststudium gibt es Kindergeld bis zum 25. Geburtstag.' },
    { title: 'Wohnsitz am neuen Ort anmelden', kind: 'behoerde', offset: 14, only: 'umzug', note: 'Frist: 2 Wochen nach Einzug.' },
    { title: 'Befreiung vom Rundfunkbeitrag beantragen', kind: 'behoerde', offset: 30, only: 'geld', note: 'Möglich, wenn du BAföG oder BAB bekommst und nicht bei den Eltern wohnst.' },
    { title: 'Steuer-ID und Bankdaten an den Ausbildungsbetrieb', kind: 'dokument', offset: -7, only: 'ausbildung' },
  ],
  rente: [
    { title: 'Rentenauskunft prüfen und Lücken klären', kind: 'dokument', offset: -365, note: 'Fehlende Zeiten (Ausbildung, Kindererziehung) bei der Rentenversicherung nachmelden.' },
    { title: 'Beratung bei der Rentenversicherung vereinbaren', kind: 'termin', offset: -180, note: 'Die Beratung ist kostenlos, auch telefonisch oder per Video.' },
    { title: 'Rentenantrag stellen', kind: 'behoerde', offset: -90, note: 'Etwa 3 Monate vor dem gewünschten Rentenbeginn, damit keine Lücke entsteht.' },
    { title: 'Arbeitsverhältnis beenden bzw. Ende vereinbaren', kind: 'vertrag', offset: -90, need: 'angestellt', note: 'Das Arbeitsverhältnis endet nicht automatisch mit dem Rentenbeginn – Kündigungsfrist beachten.' },
    { title: 'Betriebsrente beantragen', kind: 'vertrag', offset: -60, only: 'bav' },
    { title: 'Private Renten- und Lebensversicherungen abrufen', kind: 'vertrag', offset: -60, only: 'privat' },
    { title: 'Krankenversicherung im Ruhestand klären', kind: 'vertrag', offset: -30, note: 'Ob du in der Krankenversicherung der Rentner pflichtversichert bist, hängt von deinen Vorversicherungszeiten ab.' },
    { title: 'Prüfen, ob eine Steuererklärung nötig ist', kind: 'behoerde', offset: 60, note: 'Ein Teil der Rente ist steuerpflichtig – oft wird eine Steuererklärung fällig.' },
  ],
  pflege: [
    { title: 'Pflegegrad bei der Pflegekasse beantragen', kind: 'behoerde', offset: 0, note: 'Ein Anruf bei der Pflegekasse (bei der Krankenkasse) genügt. Leistungen gibt es ab dem Monat der Antragstellung.' },
    { title: 'Pflegetagebuch führen', kind: 'dokument', offset: 3, note: 'Notiere eine Woche lang, wobei Hilfe nötig ist. Das hilft bei der Begutachtung.' },
    { title: 'Kurzzeitige Arbeitsverhinderung beim Arbeitgeber melden', kind: 'dokument', offset: 3, only: 'beruf', note: 'Bis zu 10 Arbeitstage Freistellung, dafür gibt es Pflegeunterstützungsgeld von der Pflegekasse.' },
    { title: 'Pflegeberatung beim Pflegestützpunkt nutzen', kind: 'termin', offset: 14, note: 'Du hast einen Anspruch auf kostenlose Pflegeberatung.' },
    { title: 'Begutachtung durch den Medizinischen Dienst vorbereiten', kind: 'termin', offset: 21, note: 'Pflegetagebuch, Medikamentenliste und Arztberichte bereitlegen. Am besten ist eine Bezugsperson dabei.' },
    { title: 'Pflegedienst oder Tagespflege auswählen', kind: 'vertrag', offset: 30, unless: 'heim' },
    { title: 'Pflegegeld oder Pflegesachleistung wählen', kind: 'behoerde', offset: 30, unless: 'heim', note: 'Ab Pflegegrad 2: Pflegegeld, wenn Angehörige pflegen, oder Sachleistung für einen Pflegedienst – beides lässt sich auch kombinieren.' },
    { title: 'Verhinderungspflege und Kurzzeitpflege kennen', kind: 'dokument', offset: 45, unless: 'heim', note: 'Wenn du als pflegende Person ausfällst (Urlaub, Krankheit), zahlt die Pflegekasse ab Pflegegrad 2 eine Ersatzpflege – zu Hause oder kurzzeitig in einer Einrichtung. Rechtzeitig beantragen.' },
    { title: 'Pflegeheim-Plätze anfragen und besichtigen', kind: 'termin', offset: 14, only: 'heim', note: 'Gute Heime haben oft Wartelisten – früh anfragen.' },
    { title: 'Vorsorgevollmacht und Patientenverfügung prüfen', kind: 'dokument', offset: 30 },
    { title: 'Zuschuss für Umbauten (z. B. Bad, Treppenlift) beantragen', was: 'Zuschuss für Umbauten (z. B. Bad) beantragen', kind: 'behoerde', offset: 45, unless: 'heim', note: 'Die Pflegekasse bezuschusst wohnumfeldverbessernde Maßnahmen. Vor dem Umbau beantragen.' },
    { title: 'Entlastungsbetrag nutzen', kind: 'dokument', offset: 60, note: 'Ab Pflegegrad 1 gibt es monatlich Geld für anerkannte Hilfe im Alltag, z. B. Haushaltshilfe.' },
  ],
  todesfall: [
    { title: 'Ärztin oder Arzt für den Totenschein rufen', kind: 'termin', offset: 0, note: 'Bei einem Tod zu Hause. Im Krankenhaus oder Pflegeheim übernimmt das die Einrichtung.' },
    { title: 'Bestattungsinstitut beauftragen', kind: 'vertrag', offset: 1, note: 'Das Bestattungsinstitut kann viele Formalitäten übernehmen, z. B. die Anzeige beim Standesamt.' },
    { title: 'Testament und Vorsorgeunterlagen suchen', kind: 'dokument', offset: 2 },
    { title: 'Tod beim Standesamt anzeigen und Sterbeurkunden beantragen', kind: 'behoerde', offset: 3, note: 'Frist: spätestens am dritten Werktag. Mehrere Urkunden bestellen – Banken und Versicherungen brauchen sie.' },
    { title: 'Lebens- oder Sterbegeldversicherung informieren', kind: 'vertrag', offset: 3, only: 'versicherung', note: 'Viele Versicherungen verlangen eine Meldung innerhalb weniger Tage.' },
    { title: 'Arbeitgeber bzw. Rentenversicherung informieren', kind: 'dokument', offset: 5 },
    { title: 'Trauerfeier und Beisetzung planen', kind: 'termin', offset: 7 },
    { title: 'Testament beim Nachlassgericht abgeben', kind: 'behoerde', offset: 7, only: 'testament', note: 'Gesetzliche Pflicht: Wer ein Testament findet, muss es unverzüglich beim Nachlassgericht abliefern.' },
    { title: 'Vorschuss auf die Hinterbliebenenrente beantragen', kind: 'behoerde', offset: 14, only: 'partner', note: 'Innerhalb von 30 Tagen beim Renten Service der Deutschen Post. In den ersten 3 Monaten gibt es die volle Rente weiter.' },
    { title: 'Banken informieren und Konten klären', kind: 'dokument', offset: 14 },
    { title: 'Mietvertrag kündigen', kind: 'vertrag', offset: 21, only: 'wohnung', note: 'Erben können innerhalb eines Monats, nachdem sie vom Tod erfahren haben, mit gesetzlicher Frist kündigen.' },
    { title: 'Verträge kündigen: Strom, Telefon, Abos, Mitgliedschaften', kind: 'vertrag', offset: 30 },
    { title: 'Krankenkasse und Versicherungen informieren', kind: 'vertrag', offset: 30 },
    { title: 'Rundfunkbeitrag abmelden', kind: 'behoerde', offset: 30 },
    { title: 'Erbe annehmen oder ausschlagen', kind: 'behoerde', offset: 35, note: 'Ausschlagen ist nur innerhalb von 6 Wochen möglich, nachdem du vom Erbe erfahren hast – beim Nachlassgericht.' },
    { title: 'Erbschein beantragen, falls nötig', kind: 'behoerde', offset: 45, note: 'Banken verlangen ihn oft, wenn es kein notarielles Testament gibt.' },
    { title: 'Hinterbliebenenrente beantragen', kind: 'behoerde', offset: 60, only: 'partner' },
    { title: 'Online-Konten und Mitgliedschaften schließen', kind: 'dokument', offset: 60 },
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
  hauskauf: [
    { id: 'finanzierung', text: 'Brauchst du eine Finanzierung?' },
    { id: 'wohnung', text: 'Ist es eine Eigentumswohnung?' },
    { id: 'alt', text: 'Ist das Haus älter (vor 1990)?' },
    { id: 'selbst', text: 'Ziehst du selbst ein?' },
  ],
  ausbildung: [
    { id: 'ausbildung', text: 'Machst du eine Ausbildung statt eines Studiums?' },
    { id: 'umzug', text: 'Ziehst du dafür um?' },
    { id: 'geld', text: 'Brauchst du finanzielle Unterstützung (BAföG/BAB)?' },
  ],
  rente: [
    { id: 'angestellt', text: 'Bist du noch angestellt?' },
    { id: 'bav', text: 'Hast du eine Betriebsrente?' },
    { id: 'privat', text: 'Hast du private Rentenversicherungen?' },
  ],
  pflege: [
    { id: 'heim', text: 'Ist ein Pflegeheim geplant?' },
    { id: 'beruf', text: 'Bist du berufstätig?' },
  ],
  todesfall: [
    { id: 'testament', text: 'Gibt es ein Testament?' },
    { id: 'partner', text: 'War die Person verheiratet?' },
    { id: 'wohnung', text: 'Hatte die Person eine Mietwohnung?' },
    { id: 'versicherung', text: 'Gab es eine Lebens- oder Sterbegeldversicherung?' },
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

/** Frist aus der Vorlage; liegt sie beim Anlegen schon in der Vergangenheit, gilt „heute“ (niemand ist am ersten Tag im Rückstand). */
export function templateDue(date: string | undefined, offset: number | undefined): string | undefined {
  if (!date || offset === undefined) return undefined
  const due = addDays(date, offset)
  const today = todayISO()
  return due < today ? today : due
}
