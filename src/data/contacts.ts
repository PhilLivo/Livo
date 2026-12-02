import type { LifeEventType } from './store'

// ---------- Bundesweite Anlaufstellen ----------
// Nur Angaben, die bundesweit gelten. Telefonnummern nur bei bekannten, festen Servicenummern.

export interface NationalContact {
  id: string
  name: string
  what: string
  phone?: string
  url: string
  events: (LifeEventType | 'alle')[]
}

export const NATIONAL: NationalContact[] = [
  { id: '115', name: 'Behördennummer 115', what: 'Auskunft zu Ämtern und Zuständigkeiten in deiner Region', phone: '115', url: 'https://www.115.de', events: ['alle'] },
  { id: 'verbraucherzentrale', name: 'Verbraucherzentrale', what: 'Beratung zu Verträgen, Energie, Versicherungen und Kündigungen', url: 'https://www.verbraucherzentrale.de', events: ['alle'] },
  { id: 'rundfunk', name: 'Rundfunkbeitrag (Beitragsservice)', what: 'An-, Ab- und Ummelden des Rundfunkbeitrags', url: 'https://www.rundfunkbeitrag.de', events: ['umzug', 'hochzeit', 'trennung'] },
  { id: 'mieterbund', name: 'Deutscher Mieterbund', what: 'Mietervereine vor Ort: Hilfe bei Kündigung, Kaution, Nebenkosten', url: 'https://www.mieterbund.de', events: ['umzug', 'trennung'] },
  { id: 'post', name: 'Deutsche Post – Nachsendeservice', what: 'Nachsendeauftrag für deine Post einrichten', url: 'https://www.deutschepost.de', events: ['umzug'] },
  { id: 'familienkasse', name: 'Familienkasse', what: 'Kindergeld und Kinderzuschlag', phone: '0800 4 5555 30', url: 'https://www.arbeitsagentur.de', events: ['geburt', 'trennung'] },
  { id: 'familienportal', name: 'Familienportal des Bundes', what: 'Elterngeld, Mutterschutz, Unterhaltsvorschuss – mit Elterngeldstellen-Suche', url: 'https://familienportal.de', events: ['geburt', 'trennung', 'hochzeit'] },
  { id: 'hebamme', name: 'Hebammensuche', what: 'Hebammen in deiner Nähe finden (Deutscher Hebammenverband)', url: 'https://www.hebammenverband.de', events: ['geburt'] },
  { id: 'profamilia', name: 'pro familia', what: 'Beratung zu Schwangerschaft, Partnerschaft und Familie', url: 'https://www.profamilia.de', events: ['geburt', 'hochzeit', 'trennung'] },
  { id: 'arbeitsagentur', name: 'Agentur für Arbeit', what: 'Arbeitsuchend melden, Arbeitslosengeld, Beratung', phone: '0800 4 5555 00', url: 'https://www.arbeitsagentur.de', events: ['jobwechsel', 'trennung'] },
  { id: 'elster', name: 'ELSTER (Finanzamt online)', what: 'Steuerklasse wechseln, Steuererklärung, Adressänderung', url: 'https://www.elster.de', events: ['hochzeit', 'trennung', 'jobwechsel', 'umzug'] },
  { id: 'drv', name: 'Deutsche Rentenversicherung', what: 'Rentenkonto, Beratung zu Kindererziehungszeiten und Versorgungsausgleich', url: 'https://www.deutsche-rentenversicherung.de', events: ['geburt', 'trennung', 'jobwechsel'] },
  { id: 'telefonseelsorge', name: 'TelefonSeelsorge', what: 'Rund um die Uhr, anonym und kostenlos – wenn dir alles zu viel wird', phone: '0800 111 0 111', url: 'https://www.telefonseelsorge.de', events: ['trennung', 'alle'] },
  { id: 'hilfetelefon', name: 'Hilfetelefon Gewalt gegen Frauen', what: 'Rund um die Uhr, anonym, in vielen Sprachen', phone: '116 016', url: 'https://www.hilfetelefon.de', events: ['trennung'] },
]

// ---------- Örtliche Stellen ----------

export interface OfficeType { id: string; label: string; query: string; emoji: string; events: LifeEventType[] }

export const OFFICES: OfficeType[] = [
  { id: 'buergeramt', label: 'Bürgeramt', query: 'Bürgeramt / Einwohnermeldeamt (Ummeldung, Personalausweis)', emoji: '🏛️', events: ['umzug', 'hochzeit', 'geburt', 'trennung', 'ausbildung'] },
  { id: 'standesamt', label: 'Standesamt', query: 'Standesamt (Eheschließung, Geburtsurkunde)', emoji: '💍', events: ['hochzeit', 'geburt', 'todesfall'] },
  { id: 'zulassung', label: 'Kfz-Zulassung', query: 'Kfz-Zulassungsstelle', emoji: '🚗', events: ['umzug', 'hochzeit'] },
  { id: 'jugendamt', label: 'Jugendamt', query: 'Jugendamt (Beistandschaft, Unterhaltsvorschuss, Sorgerecht)', emoji: '🧸', events: ['geburt', 'trennung'] },
  { id: 'elterngeld', label: 'Elterngeldstelle', query: 'Elterngeldstelle', emoji: '👶', events: ['geburt'] },
  { id: 'kita', label: 'Kita-Anmeldung', query: 'Kita-Platz-Vergabe / Kita-Portal der Gemeinde', emoji: '🎒', events: ['geburt', 'umzug'] },
  { id: 'wohngeld', label: 'Wohngeldstelle', query: 'Wohngeldstelle', emoji: '🏠', events: ['umzug', 'trennung', 'ausbildung', 'rente'] },
  { id: 'finanzamt', label: 'Finanzamt', query: 'zuständiges Finanzamt', emoji: '📑', events: ['hochzeit', 'trennung', 'jobwechsel', 'umzug', 'hauskauf', 'rente', 'todesfall'] },
  { id: 'jobcenter', label: 'Agentur für Arbeit vor Ort', query: 'Agentur für Arbeit / Jobcenter vor Ort', emoji: '💼', events: ['jobwechsel', 'trennung'] },
  { id: 'nachlass', label: 'Nachlassgericht', query: 'Nachlassgericht (Amtsgericht) – Testament, Erbschein, Ausschlagung', emoji: '⚖️', events: ['todesfall'] },
  { id: 'pflege', label: 'Pflegestützpunkt', query: 'Pflegestützpunkt / Pflegeberatung', emoji: '🤲', events: ['pflege'] },
  { id: 'rente', label: 'Rentenberatung', query: 'Beratungsstelle der Deutschen Rentenversicherung', emoji: '🌅', events: ['rente'] },
  { id: 'bafoeg', label: 'BAföG-Amt', query: 'BAföG-Amt / Studierendenwerk', emoji: '🎓', events: ['ausbildung'] },
  { id: 'verkehr', label: 'Halteverbot', query: 'Straßenverkehrsbehörde (Halteverbotszone für Umzug beantragen)', emoji: '🚧', events: ['umzug'] },
]

/** Welche Stelle passt zu einer Aufgabe? (für den Knopf an Behörden-Aufgaben) */
export function officeForTask(title: string): OfficeType | undefined {
  const t = title.toLowerCase()
  const rules: [RegExp, string][] = [
    // Speziellere Stellen zuerst („Kfz ummelden“ gehört zur Zulassungsstelle, nicht zum Bürgeramt)
    [/kfz|zulassung|kennzeichen|auto ummeld/, 'zulassung'],
    [/nachlassgericht|testament beim|erbschein|erbe annehmen/, 'nachlass'],
    [/standesamt|eheschließung|geburt.*anzeig|geburtsurkunde|sterbeurkunde/, 'standesamt'],
    [/bafög/, 'bafoeg'],
    [/pflegestützpunkt|pflegeberatung/, 'pflege'],
    [/rentenversicherung vereinbaren|rentenauskunft|rentenantrag/, 'rente'],
    [/rundfunk/, '__keins'],
    [/ummeld|wohnsitz|bürgeramt|personalausweis|ausweis|meldebescheinigung/, 'buergeramt'],
    [/jugendamt|unterhaltsvorschuss|sorgerecht|sorge- und umgang|umgangsregel|beistandschaft/, 'jugendamt'],
    [/elterngeld/, 'elterngeld'],
    [/kita/, 'kita'],
    [/wohngeld/, 'wohngeld'],
    [/steuer|finanzamt/, 'finanzamt'],
    [/arbeitsuchend|agentur für arbeit|arbeitslos/, 'jobcenter'],
    [/halteverbot/, 'verkehr'],
  ]
  const id = rules.find(([re]) => re.test(t))?.[1]
  return OFFICES.find((o) => o.id === id)
}

export interface Place { name: string; adresse: string; telefon: string; email: string; oeffnungszeiten: string; termin_url: string; webseite: string; quelle: string }
export interface PlacesResult { orte: Place[]; hinweis: string; gesuchtAm: string }

/** JSON aus der KI-Antwort holen (auch wenn noch Text drumherum steht) */
export function parsePlaces(text: string): Omit<PlacesResult, 'gesuchtAm'> {
  const block = text.match(/```json\s*([\s\S]*?)```/)?.[1] ?? text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)
  const raw = JSON.parse(block) as { orte?: Partial<Place>[]; hinweis?: string }
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  const url = (v: unknown) => (/^https?:\/\//i.test(str(v)) ? str(v) : '')
  return {
    hinweis: str(raw.hinweis),
    orte: (raw.orte ?? []).slice(0, 3).map((o) => ({
      name: str(o.name), adresse: str(o.adresse), telefon: str(o.telefon), email: str(o.email),
      oeffnungszeiten: str(o.oeffnungszeiten), termin_url: url(o.termin_url), webseite: url(o.webseite), quelle: url(o.quelle),
    })).filter((o) => o.name),
  }
}

// Ergebnisse 30 Tage auf dem Gerät merken (spart Zeit und KI-Kosten)
const CACHE_KEY = 'livo-places-v1'
const MAX_AGE = 30 * 86400000
const cacheKey = (city: string, office: string) => `${city.trim().toLowerCase()}|${office}`
export function cachedPlaces(city: string, office: string): PlacesResult | null {
  try {
    const all = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, PlacesResult>
    const hit = all[cacheKey(city, office)]
    return hit && Date.now() - Date.parse(hit.gesuchtAm) < MAX_AGE ? hit : null
  } catch { return null }
}
export function storePlaces(city: string, office: string, r: PlacesResult) {
  try {
    const all = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, PlacesResult>
    all[cacheKey(city, office)] = r
    localStorage.setItem(CACHE_KEY, JSON.stringify(all))
  } catch { /* egal */ }
}

/** Ohne KI: Kartensuche und Behördennummer als Ausweg */
export const mapsUrl = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
export const telUrl = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`
