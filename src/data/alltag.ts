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
  sonstiges: { label: 'Sonstiges', hint: 'Livoja sammelt den Beleg – ob er absetzbar ist, prüft dein Steuerprogramm oder Steuerberater.' },
}

/* ---------- Mein Alltag: Aufgaben, die immer wiederkommen ---------- */
export type Bereich = 'auto' | 'gesundheit' | 'wohnung' | 'geld' | 'kinder' | 'haustier' | 'arbeit'
export interface AlltagAufgabe {
  id: string; bereich: Bereich; title: string; note?: string
  due: string // nächster Termin
  alle?: number // wiederholen alle n Monate
  done?: string // erledigt am (nur ohne Wiederholung)
  vorlage?: string
  wer?: string // wer kümmert sich darum
  kosten?: number // Cent pro Mal
  foto?: string // verkleinertes Foto (z. B. Bonusheft, TÜV-Bericht)
  notiz?: boolean // schnell auf der Startseite notiert („+ Notieren“)
  uhr?: string // Uhrzeit „14:30“ – eine Stunde vorher kommt eine Mitteilung
}

export const BEREICHE: Record<Bereich, { label: string; leer: string }> = {
  auto: { label: 'Auto', leer: 'TÜV, Reifen, Versicherung' },
  gesundheit: { label: 'Gesundheit', leer: 'Zahnarzt, Vorsorge, Impfungen' },
  wohnung: { label: 'Wohnung & Haushalt', leer: 'Rauchmelder, Nebenkosten' },
  geld: { label: 'Geld & Steuer', leer: 'Steuererklärung, Freistellungsauftrag' },
  kinder: { label: 'Kinder', leer: 'U-Untersuchungen, Impfungen, Kindergeld' },
  haustier: { label: 'Haustier', leer: 'Impfung, Hundesteuer, Versicherung' },
  arbeit: { label: 'Arbeit', leer: 'Urlaub, Gehaltsabrechnung, Weiterbildung' },
}
/** Bereiche, nach denen Livoja beim ersten Mal fragt (die anderen passen für fast alle) */
export const FRAG_BEREICHE: Bereich[] = ['auto', 'kinder', 'haustier', 'arbeit']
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

export interface Vorlage { id: string; title: string; alle?: number; note: string; frage?: string; datum: () => string; kosten?: number /* Cent pro Mal, grob */; saison?: number[] /* Monate, in denen Livoja es vorschlägt */; worte?: string /* für die Satz-Eingabe */ }

export const VORLAGEN: Record<Bereich, Vorlage[]> = {
  auto: [
    { id: 'tuev', title: 'TÜV / Hauptuntersuchung', alle: 24, kosten: 15500, worte: 'tuev hu hauptuntersuchung plakette dekra', datum: () => inMonaten(6), frage: 'Wann ist dein nächster TÜV? Monat und Jahr stehen auf der Plakette am hinteren Kennzeichen.', note: 'Termin bei TÜV, DEKRA oder GTÜ machen – oft auch direkt in der Werkstatt. Mitbringen: Fahrzeugschein (Zulassungsbescheinigung Teil I). Kosten etwa 140–170 €. Bis zu 2 Monate überziehen kostet noch kein Bußgeld.' },
    { id: 'sommerreifen', title: 'Sommerreifen aufziehen', alle: 12, kosten: 6000, saison: [3, 4], worte: 'sommerreifen', datum: () => naechster(4, 1), note: 'Faustregel „von O bis O“: Oktober bis Ostern Winterreifen. Profil prüfen – unter 3 mm lieber neue Reifen. Termin in der Werkstatt früh buchen, im Frühjahr ist viel los.' },
    { id: 'winterreifen', title: 'Winterreifen aufziehen', alle: 12, kosten: 6000, saison: [9, 10], worte: 'winterreifen reifenwechsel reifen', datum: () => naechster(10, 15), note: 'Bei Glätte und Schnee sind Winterreifen Pflicht – sonst drohen Bußgeld und Ärger mit der Versicherung. Profil mindestens 4 mm empfohlen.' },
    { id: 'kfz-versicherung', title: 'Kfz-Versicherung vergleichen', alle: 12, saison: [10, 11], worte: 'kfz versicherung autoversicherung', datum: () => naechster(11, 1), note: 'Die meisten Kfz-Versicherungen laufen bis 31. Dezember. Kündigen musst du bis zum 30. November. Vergleichsportale zeigen schnell, ob es günstiger geht – oft 100 € und mehr im Jahr.' },
    { id: 'inspektion', title: 'Inspektion / Ölwechsel', alle: 12, kosten: 35000, worte: 'inspektion oelwechsel service werkstatt', datum: () => inMonaten(6), frage: 'Wann ist die nächste Inspektion fällig? Steht im Serviceheft oder im Display des Autos.', note: 'Inspektion laut Serviceheft machen lassen – wichtig für Garantie und Wiederverkauf. Freie Werkstätten sind oft günstiger als Vertragswerkstätten.' },
  ],
  gesundheit: [
    { id: 'zahnarzt', title: 'Zahnarzt-Kontrolle', alle: 6, worte: 'zahnarzt kontrolle bonusheft zaehne', datum: () => inMonaten(1), note: 'Bonusheft mitnehmen und abstempeln lassen. Nach 5 Jahren lückenlos zahlt die Krankenkasse beim Zahnersatz 70 % statt 60 %, nach 10 Jahren 75 %.' },
    { id: 'zahnreinigung', title: 'Professionelle Zahnreinigung', alle: 12, kosten: 9000, worte: 'zahnreinigung pzr', datum: () => inMonaten(2), note: 'Kostet etwa 80–120 €. Viele Krankenkassen geben einen Zuschuss – in der App deiner Kasse unter „Zusatzleistungen“ nachsehen.' },
    { id: 'checkup', title: 'Gesundheits-Check-up', alle: 36, worte: 'check-up checkup hausarzt vorsorge', datum: () => inMonaten(2), note: 'Ab 35 Jahren alle 3 Jahre kostenlos beim Hausarzt (zwischen 18 und 34 einmal). Mit Blutwerten, Blutdruck und Gespräch.' },
    { id: 'haut', title: 'Hautkrebs-Screening', alle: 24, worte: 'hautkrebs hautarzt screening', datum: () => inMonaten(3), note: 'Ab 35 Jahren alle 2 Jahre kostenlos – beim Hautarzt oder bei vielen Hausärzten.' },
    { id: 'impfpass', title: 'Impfpass prüfen', alle: 12, worte: 'impfpass impfung tetanus auffrischen', datum: () => inMonaten(1), note: 'Tetanus und Diphtherie alle 10 Jahre auffrischen. Einfach den Impfpass zum Hausarzt mitnehmen und fragen, was fehlt.' },
  ],
  wohnung: [
    { id: 'rauchmelder', title: 'Rauchmelder testen', alle: 12, kosten: 500, worte: 'rauchmelder', datum: () => inMonaten(1), note: 'Testknopf drücken, bis es laut piept. Piept er nicht oder zirpt er regelmäßig: Batterie wechseln. In Mietwohnungen kümmert sich oft der Vermieter um die Wartung.' },
    { id: 'nebenkosten', title: 'Nebenkostenabrechnung prüfen', alle: 12, worte: 'nebenkosten betriebskosten abrechnung', datum: () => inMonaten(3), frage: 'Wann kommt meist deine Abrechnung? Ungefähr reicht.', note: 'Prüfe Zeitraum, Wohnfläche, Verteilerschlüssel und deine Vorauszahlungen. Du darfst die Belege beim Vermieter einsehen. Einwände sind bis 12 Monate nach Erhalt möglich.' },
    { id: 'zaehler', title: 'Zählerstände ablesen', alle: 12, saison: [12], worte: 'zaehler zaehlerstand ablesen', datum: () => naechster(12, 31), note: 'Strom, Gas und Wasser ablesen und ein Foto machen. Hilft bei der Jahresabrechnung und wenn der Versorger sich verschätzt.' },
    { id: 'heizung', title: 'Heizung entlüften', alle: 12, saison: [9, 10], worte: 'heizung entlueften heizkoerper', datum: () => naechster(10, 1), note: 'Wenn es gluckert oder der Heizkörper oben kalt bleibt: Lappen unterhalten, mit dem Entlüftungsschlüssel das Ventil kurz öffnen, bis Wasser kommt. Danach den Druck an der Heizung prüfen.' },
  ],
  geld: [
    { id: 'steuer', title: 'Steuererklärung abgeben', alle: 12, saison: [2, 3, 6, 7], worte: 'steuererklaerung steuer elster finanzamt', datum: () => naechster(7, 31), note: 'Pflicht-Abgabe ohne Steuerberater bis 31. Juli des Folgejahres. Freiwillig geht es bis zu 4 Jahre rückwirkend – im Schnitt gibt es über 1.000 € zurück. Kostenlos geht es mit ELSTER. Tipp: Belege das ganze Jahr in Livoja unter „Steuer-Belege“ sammeln.' },
    { id: 'freistellung', title: 'Freistellungsauftrag prüfen', alle: 12, saison: [12, 1], worte: 'freistellungsauftrag freistellung', datum: () => naechster(1, 15), note: 'Bis 1.000 € Zinsen und Dividenden im Jahr sind steuerfrei (2.000 € für Ehepaare) – aber nur mit Freistellungsauftrag bei der Bank. Bei mehreren Banken passend aufteilen. Geht meist im Online-Banking.' },
    { id: 'vertraege', title: 'Verträge durchsehen', alle: 12, saison: [10, 11], worte: 'vertraege durchsehen wechseln', datum: () => naechster(11, 1), note: 'Strom, Gas, Internet, Handy, Versicherungen: Gibt es Günstigeres? Unter „Verträge“ siehst du in Livoja alle Kosten und Kündigungsfristen.' },
    { id: 'rente', title: 'Renteninformation prüfen', alle: 12, worte: 'rente renteninformation rentenversicherung', datum: () => inMonaten(4), note: 'Die Deutsche Rentenversicherung schickt ab 27 jedes Jahr eine Renteninformation. Prüfe, ob alle Zeiten drin sind (Ausbildung, Kinder, Jobs). Lücken früh klären – später ist es schwerer.' },
  ],
  kinder: [
    { id: 'u-untersuchung', title: 'Nächste U-Untersuchung', datum: () => inMonaten(1), frage: 'Wann ist die nächste U-Untersuchung? Der Zeitraum steht im gelben Kinder-Untersuchungsheft.', worte: 'u-untersuchung u untersuchung kinderarzt gelbes heft', note: 'Die U-Untersuchungen sind kostenlos und finden in festen Zeiträumen statt (U1 bis U9, dann J1 mit 12–14 Jahren). Gelbes Heft und Versichertenkarte mitnehmen. Termine beim Kinderarzt früh ausmachen – oft Wochen Wartezeit.' },
    { id: 'kinder-impfung', title: 'Impfungen der Kinder prüfen', alle: 12, datum: () => inMonaten(2), worte: 'kinder impfung impfungen masern', note: 'Impfpass zur nächsten U-Untersuchung mitnehmen. Für Kita und Schule ist der Nachweis der Masern-Impfung Pflicht.' },
    { id: 'kindergeld', title: 'Kindergeld & Kinderzuschlag prüfen', alle: 12, datum: () => inMonaten(1), worte: 'kindergeld kinderzuschlag familienkasse', note: 'Kindergeld gibt es bis 18, in Ausbildung oder Studium bis 25. Ab 18 musst du der Familienkasse Nachweise schicken (z. B. Schul- oder Studienbescheinigung). Mit wenig Einkommen kann es zusätzlich Kinderzuschlag geben – unter „Geld, das dir zusteht“ prüfen.' },
    { id: 'kita-gebuehren', title: 'Kita-Gebühren & Betreuungskosten', alle: 12, datum: () => naechster(1, 31), saison: [1], worte: 'kita gebuehren betreuungskosten', note: 'Kita-Gebühren kannst du als Sonderausgaben absetzen: 80 % der Kosten, bis 4.800 € pro Kind und Jahr. Die Jahresbescheinigung der Kita aufheben – am besten gleich als Steuer-Beleg in Livoja fotografieren.' },
    { id: 'schuljahr', title: 'Schulsachen fürs neue Schuljahr', alle: 12, datum: () => naechster(8, 1), saison: [7, 8], worte: 'schulsachen schuljahr schulbeginn', note: 'Viele Schulen schicken vor den Ferien eine Materialliste. Mit wenig Einkommen gibt es über Bildung und Teilhabe 195 € im Jahr für Schulbedarf.' },
  ],
  haustier: [
    { id: 'tierarzt', title: 'Tierarzt: Impfung & Check', alle: 12, kosten: 9000, datum: () => inMonaten(2), worte: 'tierarzt tier impfung hund katze wurmkur', note: 'Impfpass des Tieres mitnehmen. Bei Hunden und Katzen meist einmal im Jahr: Impfungen auffrischen, Zähne und Gewicht prüfen lassen. Entwurmung je nach Tier alle 3–6 Monate.' },
    { id: 'hundesteuer', title: 'Hundesteuer', alle: 12, datum: () => naechster(2, 15), worte: 'hundesteuer hund steuer', note: 'Hunde müssen bei der Stadt oder Gemeinde angemeldet werden, die Steuer kommt meist einmal im Jahr per Bescheid. Bei Umzug ab- und neu anmelden.' },
    { id: 'tierhaftpflicht', title: 'Tierhaftpflicht prüfen', alle: 12, datum: () => inMonaten(3), worte: 'tierhaftpflicht hundehaftpflicht', note: 'Für Hunde in vielen Bundesländern Pflicht – und wichtig, weil Schäden schnell teuer werden. Lohnt sich, jedes Jahr Preise zu vergleichen.' },
    { id: 'floh', title: 'Floh- & Zeckenschutz', alle: 3, datum: () => inMonaten(1), saison: [3, 4], worte: 'floh zecken zeckenschutz', note: 'Besonders von Frühling bis Herbst wichtig. Mittel vom Tierarzt oder aus der Apotheke – auf das Gewicht des Tieres achten.' },
  ],
  arbeit: [
    { id: 'urlaub', title: 'Resturlaub planen', alle: 12, datum: () => naechster(10, 1), saison: [9, 10], worte: 'urlaub resturlaub urlaubstage', note: 'Urlaub verfällt meist am 31. Dezember oder spätestens am 31. März des Folgejahres – aber nur, wenn dein Arbeitgeber dich vorher darauf hingewiesen hat. Rechtzeitig einreichen.' },
    { id: 'gehalt', title: 'Gehaltsabrechnung prüfen', alle: 1, datum: () => inMonaten(1), worte: 'gehaltsabrechnung lohnabrechnung gehalt', note: 'Kurz prüfen: Steuerklasse, Kinderfreibeträge, Krankenkasse, Überstunden. Fehler fallen sonst oft erst bei der Steuererklärung auf.' },
    { id: 'weiterbildung', title: 'Weiterbildung planen', alle: 12, datum: () => inMonaten(3), worte: 'weiterbildung fortbildung bildungsurlaub', note: 'In den meisten Bundesländern gibt es 5 Tage Bildungsurlaub im Jahr. Kosten für berufliche Weiterbildung sind Werbungskosten in der Steuererklärung.' },
    { id: 'vl', title: 'Vermögenswirksame Leistungen', alle: 12, datum: () => inMonaten(2), worte: 'vermoegenswirksame leistungen vl', note: 'Viele Arbeitgeber zahlen bis zu 40 € im Monat dazu – du musst es aber selbst beantragen und einen VL-Vertrag abschließen. In der Personalabteilung nachfragen.' },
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
/** Bereiche, die nicht passen (z. B. kein Auto). Fehlt der Eintrag, fragt Livoja beim ersten Öffnen. */
export const AUS_KEY = 'livo-alltag-aus'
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
    out.push({ live: true, title: a.title, sub: t < 0 ? 'überfällig' : `fällig ${wannText(a.due)}`, date: a.notiz ? a.due : addDays(a.due, -7), to: `/alltag/${a.bereich}`, ampel: t < 0 ? 'weg' : t <= 14 ? 'bald' : 'ok', aufgabe: a })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/** Für den Erinnerungsdienst: Ausweise ab Vorlauf, Verträge 14 Tage vor Kündigungsschluss, Alltags-Aufgaben 7 Tage vorher.
 *  Ausweise und Verträge bekommen das echte Datum mit, damit der Dienst ganze Sätze bilden kann („Morgen läuft dein Personalausweis ab“). */
export function alltagReminders(limit: string) {
  const today = todayISO()
  const out: { title: string; due: string; project?: string; url?: string; art?: 'ausweis' | 'vertrag'; am?: string; name?: string; uhr?: string }[] = []
  for (const a of loadList<Ausweis>(AUSWEIS_KEY)) {
    const s = ausweisStatus(a)
    const start = addDays(a.ablauf, -AUSWEIS_ARTEN[a.art].vorlauf)
    if (start > limit || s.tage < -30) continue
    const label = ausweisName(a)
    const wer = a.wer?.trim()
    const eigen = a.art === 'sonstiges' ? `„${label}“` : `${label.endsWith('karte') ? 'deine' : 'dein'} ${label}`
    const name = wer ? `${a.art === 'sonstiges' ? `„${label}“` : `${label.endsWith('karte') ? 'die' : 'der'} ${label}`} von ${wer}` : eigen
    out.push({ title: `${label}${wer ? ` (${wer})` : ''} verlängern`, due: start, project: 'Ausweise', url: '/ausweise', art: 'ausweis', am: a.ablauf, name })
  }
  for (const v of loadList<Vertrag>(VERTRAG_KEY)) {
    const bis = kuendigenBis(v)
    if (v.gekuendigt || !bis || daysUntil(bis) < 0) continue
    const start = addDays(bis, -14)
    if (start > limit) continue
    out.push({ title: `${v.name} – kündigen bis ${formatDate(bis, { day: 'numeric', month: 'short' })}`, due: start, project: 'Verträge', url: '/vertraege', art: 'vertrag', am: bis, name: v.name })
  }
  for (const x of alltagItems()) {
    if (!x.aufgabe || x.date > limit) continue
    out.push({ title: x.aufgabe.notiz ? x.title : `${x.title} – ${x.sub}`, due: x.date < today ? today : x.date, project: 'Mein Alltag', url: `/alltag/${x.aufgabe.bereich}?a=${x.aufgabe.id}`, ...(x.aufgabe.uhr && x.date >= today ? { uhr: x.aufgabe.uhr } : {}) })
  }
  return out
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

  const aus = new Set(loadList<Bereich>(AUS_KEY))
  for (const b of Object.keys(BEREICHE) as Bereich[]) {
    if (aus.has(b) && !aufgaben.some((a) => a.bereich === b)) continue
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
  const order: Bereichskarte[] = ['ausweise', 'gesundheit', 'auto', 'vertraege', 'kinder', 'wohnung', 'geld', 'haustier', 'arbeit']
  return alltagKarten().sort((a, b) => rang(a) - rang(b) || order.indexOf(a.id) - order.indexOf(b.id)).slice(0, 4)
}

/** Grobe Kosten im Jahr für einen Bereich (aus wiederkehrenden Aufgaben mit Kosten) */
export function jahresKosten(list: AlltagAufgabe[], b: Bereich) {
  return list.filter((a) => a.bereich === b && !a.done && a.kosten && a.alle).reduce((n, a) => n + (a.kosten! * 12) / a.alle!, 0)
}

/** Vorschläge zur Jahreszeit: diesen und nächsten Monat, noch nicht eingetragen, Bereich passt */
export function saisonVorschlaege(list: AlltagAufgabe[]): { b: Bereich; v: Vorlage }[] {
  const m = new Date().getMonth() + 1
  const months = [m, (m % 12) + 1]
  const aus = new Set(loadList<Bereich>(AUS_KEY))
  const out: { b: Bereich; v: Vorlage }[] = []
  for (const b of Object.keys(VORLAGEN) as Bereich[]) {
    if (aus.has(b)) continue
    for (const v of VORLAGEN[b]) if (v.saison?.some((x) => months.includes(x)) && !list.some((a) => a.vorlage === v.id && !a.done)) out.push({ b, v })
  }
  return out
}

/* ---------- Bereich erraten (Briefe, Satz-Eingabe) ---------- */
const norm = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const BEREICH_WORTE: Record<Bereich, string[]> = {
  auto: ['auto', 'kfz', 'tuev', 'reifen', 'werkstatt', 'fuehrerschein', 'zulassung', 'kennzeichen', 'dekra', 'pkw'],
  gesundheit: ['arzt', 'zahn', 'krankenkasse', 'krankenversicherung', 'impf', 'vorsorge', 'brille', 'apotheke', 'physio', 'praxis', 'klinik'],
  wohnung: ['wohnung', 'miete', 'vermieter', 'nebenkosten', 'betriebskosten', 'heizung', 'rauchmelder', 'strom', 'gas', 'wasser', 'zaehler', 'hausverwaltung', 'grundsteuer', 'muell', 'schornstein'],
  geld: ['steuer', 'finanzamt', 'bank', 'konto', 'rente', 'freistellung', 'versicherung', 'rundfunk', 'beitrag', 'kredit', 'elster'],
  kinder: ['kind', 'kita', 'schule', 'kindergeld', 'familienkasse', 'u-untersuchung', 'kinderarzt', 'elterngeld', 'hort'],
  haustier: ['hund', 'katze', 'tierarzt', 'haustier', 'hundesteuer', 'tier'],
  arbeit: ['arbeit', 'urlaub', 'gehalt', 'lohn', 'arbeitgeber', 'weiterbildung', 'chef', 'personalabteilung'],
}
export function bereichFuer(text: string): Bereich | undefined {
  const t = norm(text)
  let best: Bereich | undefined
  let n = 0
  for (const b of Object.keys(BEREICH_WORTE) as Bereich[]) {
    const hits = BEREICH_WORTE[b].filter((w) => t.includes(w)).length
    if (hits > n) { n = hits; best = b }
  }
  return best
}

/* ---------- Satz-Eingabe: „TÜV läuft im März ab“ ---------- */
const MONATE = ['januar', 'februar', 'maerz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember']
const WOCHENTAGE = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag']
const MONATE_KURZ = ['jan', 'feb', 'maer', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez']

export interface Verstanden { title: string; bereich: Bereich; due: string; alle?: number; vorlage?: string; sicher: boolean }

/** nurSatz: keine Vorlagen (TÜV, Zahnarzt …) erkennen – nur Datum und Titel aus dem Satz holen */
export function verstehe(text: string, nurSatz = false): Verstanden | null {
  const roh = text.trim()
  if (roh.length < 3) return null
  const t = norm(roh)
  const today = todayISO()
  const now = new Date()

  // 1. Passende Vorlage?
  let vorlage: Vorlage | undefined
  let bereich: Bereich | undefined
  for (const b of (nurSatz ? [] : Object.keys(VORLAGEN)) as Bereich[]) {
    for (const v of VORLAGEN[b]) {
      if ((v.worte ?? '').split(' ').some((w) => w.length > 2 && new RegExp(`(^|[^a-z])${w.replace('-', '[- ]?')}`).test(t))) { vorlage = v; bereich = b; break }
    }
    if (vorlage) break
  }
  bereich = bereich ?? bereichFuer(t) ?? 'wohnung'

  // 2. Wiederholung
  let alle: number | undefined = vorlage?.alle
  const m = t.match(/alle (\d+|zwei|drei|vier|sechs) (monat|monate|jahr|jahre|woche|wochen)/)
  if (m) {
    const zahl = ({ zwei: 2, drei: 3, vier: 4, sechs: 6 } as Record<string, number>)[m[1]] ?? Number(m[1])
    alle = m[2].startsWith('jahr') ? zahl * 12 : m[2].startsWith('woche') ? undefined : zahl
  } else if (/halbjaehrlich|alle halbe jahr|zweimal im jahr/.test(t)) alle = 6
  else if (/jaehrlich|jedes jahr|einmal im jahr/.test(t)) alle = 12
  else if (/monatlich|jeden monat/.test(t)) alle = 1
  else if (/vierteljaehrlich|quartal/.test(t)) alle = 3
  else if (/einmalig|nur einmal/.test(t)) alle = undefined

  // 3. Datum
  let due: string | undefined
  const datum = t.match(/(\d{1,2})\.\s?(\d{1,2})\.?\s?(\d{2,4})?/)
  const inX = t.match(/in (\d+|einem|einer|zwei|drei|vier|sechs) (tag|tagen|woche|wochen|monat|monaten|jahr|jahren)/)
  const monat = MONATE.findIndex((n, i) => new RegExp(`(^|[^a-z])(${n}|${MONATE_KURZ[i]}\\.?)([^a-z]|$)`).test(t))
  const jahr = t.match(/(20\d{2})/)
  if (datum) {
    let y = datum[3] ? Number(datum[3].length === 2 ? `20${datum[3]}` : datum[3]) : now.getFullYear()
    const d = new Date(y, Number(datum[2]) - 1, Number(datum[1]))
    if (!datum[3] && toISO(d) < today) { y++; d.setFullYear(y) }
    if (!isNaN(d.getTime())) due = toISO(d)
  } else if (inX) {
    const n = ({ einem: 1, einer: 1, zwei: 2, drei: 3, vier: 4, sechs: 6 } as Record<string, number>)[inX[1]] ?? Number(inX[1])
    due = inX[2].startsWith('tag') ? addDays(today, n) : inX[2].startsWith('woche') ? addDays(today, n * 7) : inX[2].startsWith('monat') ? plusMonths(today, n) : plusMonths(today, n * 12)
  } else if (monat >= 0) {
    const d = new Date(jahr ? Number(jahr[1]) : now.getFullYear(), monat, 1)
    if (!jahr && toISO(d).slice(0, 7) < today.slice(0, 7)) d.setFullYear(d.getFullYear() + 1)
    due = toISO(d) < today ? today : toISO(d)
  } else if (WOCHENTAGE.some((w) => new RegExp(`(^|[^a-z])${w}([^a-z]|$)`).test(t))) {
    // „bis Freitag“: der nächste Freitag (heute zählt nicht – dann ist es nächste Woche)
    const ziel = WOCHENTAGE.findIndex((w) => new RegExp(`(^|[^a-z])${w}([^a-z]|$)`).test(t))
    const diff = (ziel - now.getDay() + 7) % 7 || 7
    due = addDays(today, diff)
  } else if (/naechste woche/.test(t)) due = addDays(today, 7)
  else if (/naechsten monat/.test(t)) due = plusMonths(today, 1)
  else if (/uebermorgen/.test(t)) due = addDays(today, 2)
  else if (/morgen/.test(t)) due = addDays(today, 1)
  else if (/heute/.test(t)) due = today
  else if (jahr) due = `${jahr[1]}-01-01` < today ? today : `${jahr[1]}-01-01`

  // 4. Titel: Vorlage oder der Satz ohne Zeitangaben
  let title = vorlage?.title
  if (!title) {
    title = roh
      .replace(/\b(alle \S+ (Monate?|Jahre?|Wochen?)|halbjährlich|jährlich|monatlich|vierteljährlich|jedes Jahr|jeden Monat|einmalig)\b/gi, '')
      .replace(/\b(am |bis |ab |im |zum )?\d{1,2}\.\s?\d{1,2}\.?(\s?\d{2,4})?/g, '')
      .replace(/\bin (\d+|einem|einer|zwei|drei|vier|sechs) (Tag|Tagen|Woche|Wochen|Monat|Monaten|Jahr|Jahren)\b/gi, '')
      .replace(new RegExp(`\\b(im |bis |ab |zum |Anfang |Ende )?(${['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'].join('|')})( 20\\d{2})?\\b`, 'gi'), '')
      .replace(/(^|\s)(am |bis |zum |ab )?(Sonntag|Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag)\b/gi, ' ')
      .replace(/(^|\s)(bis )?(übermorgen|nächste Woche|nächsten Monat|morgen|heute)\b/gi, ' ')
      .replace(/\s+(läuft|ist|wird|muss|fällig|ab|aus)?\s*$/i, '')
      .replace(/\s{2,}/g, ' ').trim()
    title = title.charAt(0).toUpperCase() + title.slice(1)
    if (title.length < 2) return null
  }
  return { title, bereich, due: due ?? vorlage?.datum() ?? addDays(today, 14), alle, vorlage: vorlage?.id, sicher: !!due }
}

/** Kurzer Name für Vorschlags-Knöpfe: „Sommerreifen“ statt „Sommerreifen aufziehen“ */
const KURZ: Record<string, string> = {
  tuev: 'TÜV', 'kfz-versicherung': 'Kfz-Versicherung', inspektion: 'Inspektion', zahnreinigung: 'Zahnreinigung', checkup: 'Check-up',
  haut: 'Hautkrebs-Vorsorge', 'u-untersuchung': 'U-Untersuchung', 'kinder-impfung': 'Impfungen', kindergeld: 'Kindergeld',
  'kita-gebuehren': 'Kita-Gebühren', schuljahr: 'Schulsachen', tierarzt: 'Tierarzt', floh: 'Zeckenschutz', vl: 'Vermögenswirksame Leistungen', rente: 'Renteninformation',
}
export const kurzName = (v: Vorlage) => KURZ[v.id] ?? v.title.replace(/ (aufziehen|vergleichen|prüfen|abgeben|ablesen|testen|entlüften|planen|durchsehen)$/, '')

/** Alles, was in den nächsten 12 Monaten ansteht – für die Liste „Demnächst“ */
export interface Termin { key: string; title: string; date: string; to: string; bald: boolean; aufgabe?: AlltagAufgabe; art?: 'aufgabe' | 'ausweis' | 'vertrag'; sub?: string }
export function demnaechst(): Termin[] {
  const bis = plusMonths(todayISO(), 12)
  const out: Termin[] = []
  for (const a of loadList<AlltagAufgabe>(AUFGABE_KEY)) {
    if (a.done || !a.due || a.due > bis) continue
    const aus = a.note?.match(/Aus dem Brief: (.+)$/)?.[1]
    const sub = aus ? `aus dem Brief „${aus}“` : a.notiz ? `Von dir notiert${a.uhr ? ` · ${a.uhr} Uhr` : ''}${a.alle === 12 ? ' · jedes Jahr' : a.alle === 1 ? ' · jeden Monat' : a.alle ? ' · wiederkehrend' : ''}` : a.alle ? (a.alle === 12 ? 'kommt jedes Jahr wieder' : a.alle % 12 === 0 ? `alle ${a.alle / 12} Jahre` : `alle ${a.alle} Monate`) : BEREICHE[a.bereich].label
    out.push({ key: a.id, title: a.title, date: a.due, to: `/alltag/${a.bereich}?a=${a.id}`, bald: daysUntil(a.due) <= 14, aufgabe: a, art: 'aufgabe', sub })
  }
  for (const a of loadList<Ausweis>(AUSWEIS_KEY)) {
    const s = ausweisStatus(a)
    if (a.ablauf > bis && s.ampel === 'ok') continue
    out.push({ key: a.id, title: `${ausweisName(a)}${a.wer?.trim() ? ` (${a.wer.trim()})` : ''} ${s.ampel === 'weg' ? 'abgelaufen' : 'läuft ab'}`, date: a.ablauf < todayISO() ? todayISO() : a.ablauf, to: '/ausweise', bald: s.ampel !== 'ok', art: 'ausweis', sub: 'Neuen Ausweis beim Bürgeramt beantragen' })
  }
  for (const v of loadList<Vertrag>(VERTRAG_KEY)) {
    const k = kuendigenBis(v)
    if (v.gekuendigt || !k || k < todayISO() || k > bis) continue
    const jahr = Math.round(monatlich(v) * 12)
    out.push({ key: v.id, title: `${v.name} kündigen bis`, date: k, to: '/vertraege', bald: daysUntil(k) <= 60, art: 'vertrag', sub: [v.anbieter, jahr > 0 ? `kostet ${eur(jahr)} im Jahr` : ''].filter(Boolean).join(' · ') || VERTRAG_ARTEN[v.art] })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/** Anzahl der Einträge je Bereich (für die Kacheln) */
export function anzahl(id: Bereichskarte) {
  if (id === 'ausweise') return loadList<Ausweis>(AUSWEIS_KEY).length
  if (id === 'vertraege') return loadList<Vertrag>(VERTRAG_KEY).filter((v) => !v.gekuendigt).length
  return loadList<AlltagAufgabe>(AUFGABE_KEY).filter((a) => a.bereich === id && !a.done).length
}
