/**
 * „Dein Papierkram ist zu 70 % im Griff“: ein Prozentwert aus dem, was Livoja schon kennt,
 * dazu eine kleine Aufgabe für heute und eine sanfte Wochen-Serie.
 * Alles wird nur aus den Daten auf dem Gerät berechnet – nichts davon geht an einen Server.
 */
import { ausweisStatus, AUFGABE_KEY, AUSWEIS_KEY, BELEG_KEY, demnaechst, loadList, VERTRAG_KEY, type AlltagAufgabe, type Ausweis, type Beleg, type Vertrag, type VertragArt } from './alltag'
import { LEISTUNG_KEY } from './leistungen'
import { todayISO } from './templates'
import type { Task } from './store'

export type BereichId = 'fristen' | 'ausweise' | 'vertraege' | 'versicherungen' | 'geld' | 'steuer'

export interface Schritt { id: string; bereich: BereichId; titel: string; sub: string; to: string; plus: number }
export interface Bereich { id: BereichId; label: string; text: string; wert: number /* 0–1 */; schritte: Schritt[]; to: string; knopf: string }

const ALLTAG_VERTRAEGE: { art: VertragArt; frage: string }[] = [
  { art: 'handy', frage: 'Wann endet dein Handyvertrag?' },
  { art: 'internet', frage: 'Wann endet dein Internetvertrag?' },
  { art: 'strom', frage: 'Trag deinen Stromvertrag ein' },
]
const ANTEIL = 100 / 6 // jeder Bereich zählt gleich viel

const gerundet = (x: number) => Math.max(1, Math.round(x))

export function bereiche(tasks: Task[]): Bereich[] {
  const today = todayISO()
  const jahr = today.slice(0, 4)

  // Fristen: nichts Überfälliges
  const ueber = tasks.filter((t) => t.status !== 'erledigt' && t.due && t.due < today).length
    + demnaechst().filter((d) => d.date < today).length
  const fristen: Bereich = {
    id: 'fristen', label: 'Fristen', to: '/plan', knopf: 'Ansehen',
    text: ueber ? `${ueber} ${ueber === 1 ? 'Sache ist' : 'Sachen sind'} überfällig` : 'Keine verpasst',
    wert: ueber ? Math.max(0, 1 - ueber / 3) : 1,
    schritte: ueber ? [{ id: 'fristen', bereich: 'fristen', titel: ueber === 1 ? 'Eine Sache ist überfällig' : `${ueber} Sachen sind überfällig`, sub: 'Kurz erledigen oder verschieben', to: '/plan', plus: gerundet(ANTEIL / 3) }] : [],
  }

  // Ausweise: Personalausweis oder Reisepass eingetragen und nicht abgelaufen
  const ausweise = loadList<Ausweis>(AUSWEIS_KEY)
  const haupt = ausweise.filter((a) => a.art === 'personalausweis' || a.art === 'reisepass')
  const abgelaufen = ausweise.filter((a) => ausweisStatus(a).ampel === 'weg').length
  const ausweisWert = haupt.length ? (abgelaufen ? 0.5 : 1) : ausweise.length ? 0.5 : 0
  const ausweis: Bereich = {
    id: 'ausweise', label: 'Ausweise', to: '/ausweise', knopf: haupt.length ? 'Ansehen' : 'Eintragen',
    text: abgelaufen ? `${abgelaufen} abgelaufen` : ausweise.length ? `${ausweise.length} eingetragen` : 'Noch keiner eingetragen',
    wert: ausweisWert,
    schritte: ausweisWert < 1 ? [abgelaufen
      ? { id: 'ausweis-weg', bereich: 'ausweise', titel: 'Ein Ausweis ist abgelaufen', sub: 'Neues Datum eintragen', to: '/ausweise', plus: gerundet(ANTEIL / 2) }
      : { id: 'ausweis', bereich: 'ausweise', titel: 'Bis wann gilt dein Personalausweis?', sub: 'Steht vorne drauf', to: '/ausweise?neu=personalausweis', plus: gerundet(ANTEIL * (1 - ausweisWert)) }] : [],
  }

  // Verträge (ohne Versicherungen): drei sind ein guter Anfang
  const vertraege = loadList<Vertrag>(VERTRAG_KEY).filter((v) => !v.gekuendigt)
  const normal = vertraege.filter((v) => v.art !== 'versicherung')
  const vZiel = 3
  const fehlt = ALLTAG_VERTRAEGE.filter((x) => !normal.some((v) => v.art === x.art))
  const vertrag: Bereich = {
    id: 'vertraege', label: 'Verträge', to: '/vertraege', knopf: fehlt[0] ? `+ ${fehlt[0].art === 'handy' ? 'Handy' : fehlt[0].art === 'internet' ? 'Internet' : 'Strom'}` : 'Ansehen',
    text: normal.length ? `${normal.length} eingetragen${fehlt[0] && normal.length < vZiel ? ` · ${fehlt[0].art === 'handy' ? 'Handy' : fehlt[0].art === 'internet' ? 'Internet' : 'Strom'} fehlt noch` : ''}` : 'Noch keiner eingetragen',
    wert: Math.min(normal.length, vZiel) / vZiel,
    schritte: normal.length >= vZiel ? [] : fehlt.slice(0, vZiel - normal.length).map((x) => ({
      id: `vertrag-${x.art}`, bereich: 'vertraege' as const, titel: x.frage, sub: 'Livoja erinnert dich vor der Verlängerung', to: `/vertraege?neu=${x.art}`, plus: gerundet(ANTEIL / vZiel),
    })),
  }
  if (vertrag.schritte.length < vZiel - Math.min(normal.length, vZiel)) {
    // eigene Verträge (z. B. Fitness) zählen genauso – dann einfach „noch einen“ vorschlagen
    vertrag.schritte.push({ id: 'vertrag-weitere', bereich: 'vertraege', titel: 'Trag einen weiteren Vertrag ein', sub: 'Fitness, Streaming, Gas …', to: '/vertraege?neu=sonstiges', plus: gerundet(ANTEIL / vZiel) })
  }

  // Versicherungen: zwei (z. B. Haftpflicht und Hausrat)
  const vers = vertraege.filter((v) => v.art === 'versicherung').length
  const versicherung: Bereich = {
    id: 'versicherungen', label: 'Versicherungen', to: '/vertraege', knopf: vers >= 2 ? 'Ansehen' : '+ Eintragen',
    text: vers ? `${vers} eingetragen` : 'Noch keine eingetragen',
    wert: Math.min(vers, 2) / 2,
    schritte: vers >= 2 ? [] : [{ id: 'versicherung', bereich: 'versicherungen', titel: vers ? 'Hast du noch eine Hausrat- oder Kfz-Versicherung?' : 'Trag deine Haftpflicht-Versicherung ein', sub: 'Kündigungsfrist im Blick behalten', to: '/vertraege?neu=versicherung', plus: gerundet(ANTEIL / 2) }],
  }

  // Geld-Radar: einmal die Fragen beantwortet
  let radar = false
  try { radar = !!localStorage.getItem(LEISTUNG_KEY) } catch { /* egal */ }
  const geld: Bereich = {
    id: 'geld', label: 'Geld, das dir zusteht', to: '/leistungen', knopf: radar ? 'Ansehen' : 'Prüfen',
    text: radar ? 'Geprüft' : 'Noch nicht geprüft',
    wert: radar ? 1 : 0,
    schritte: radar ? [] : [{ id: 'geld', bereich: 'geld', titel: 'Steht dir Geld zu?', sub: 'Ein paar Ja/Nein-Fragen', to: '/leistungen', plus: gerundet(ANTEIL) }],
  }

  // Steuer-Belege in diesem Jahr: drei sind ein guter Anfang
  const belege = loadList<Beleg>(BELEG_KEY).filter((b) => b.datum.startsWith(jahr)).length
  const steuer: Bereich = {
    id: 'steuer', label: `Steuer-Belege ${jahr}`, to: '/steuer', knopf: belege >= 3 ? 'Ansehen' : '+ Beleg',
    text: belege ? `${belege} gesammelt` : 'Noch keine gesammelt',
    wert: Math.min(belege, 3) / 3,
    schritte: belege >= 3 ? [] : [{ id: 'steuer', bereich: 'steuer', titel: belege ? 'Noch eine Rechnung von diesem Jahr?' : 'Fotografier eine Rechnung für die Steuer', sub: 'Handwerker, Brille, Spende …', to: '/steuer?neu=1', plus: gerundet(ANTEIL / 3) }],
  }

  return [fristen, ausweis, vertrag, versicherung, geld, steuer]
}

export function prozent(b: Bereich[]) {
  return Math.round(b.reduce((n, x) => n + x.wert, 0) / b.length * 100)
}

/* ---------- Heute für dich ---------- */
const SKIP_KEY = 'livo-heute-skip'

function skipHeute(): string[] {
  try {
    const s = JSON.parse(localStorage.getItem(SKIP_KEY) ?? 'null')
    return s?.tag === todayISO() && Array.isArray(s.ids) ? s.ids : []
  } catch { return [] }
}

/** Heute nicht mehr vorschlagen – morgen kommt der Schritt wieder */
export function heuteUeberspringen(id: string) {
  try { localStorage.setItem(SKIP_KEY, JSON.stringify({ tag: todayISO(), ids: [...skipHeute(), id] })) } catch { /* egal */ }
}

/** Eine kleine Sache für heute: Überfälliges zuerst, sonst jeden Tag ein anderer Bereich */
export function heuteFuerDich(b: Bereich[]): Schritt | undefined {
  const skip = skipHeute()
  const alle = b.flatMap((x) => x.schritte).filter((s) => !skip.includes(s.id))
  const dringend = alle.find((s) => s.bereich === 'fristen' || s.id === 'ausweis-weg')
  if (dringend) return dringend
  if (!alle.length) return undefined
  const tag = Math.floor(Date.parse(todayISO()) / 864e5)
  return alle[tag % alle.length]
}

/** „Noch 2 Dinge bis 80 %“ – die nächste Zehner-Marke */
export function bisZiel(b: Bereich[]): { ziel: number; dinge: number } | undefined {
  const jetzt = prozent(b)
  if (jetzt >= 100) return undefined
  const ziel = Math.min(100, Math.ceil((jetzt + 5) / 10) * 10) // nicht „1 Ding bis 70 %“ bei 69 %
  const plus = b.flatMap((x) => x.schritte).map((s) => s.plus).sort((x, y) => y - x)
  let p = jetzt
  for (let i = 0; i < plus.length; i++) { p += plus[i]; if (p >= ziel - 0.5) return { ziel, dinge: i + 1 } }
  return { ziel, dinge: plus.length || 1 }
}

/* ---------- Wochen-Serie ---------- */
const SERIE_KEY = 'livo-serie-wochen'

/** Montag der Woche als ISO-Datum */
export function wochenStart(iso: string) {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

function gemerkteWochen(): string[] {
  try { const v = JSON.parse(localStorage.getItem(SERIE_KEY) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] }
}

/** Diese Woche als „geschafft“ merken (z. B. nach „Heute für dich“) */
export function wocheMerken(iso = todayISO()) {
  const w = wochenStart(iso)
  const alt = gemerkteWochen()
  if (alt.includes(w)) return
  try { localStorage.setItem(SERIE_KEY, JSON.stringify([...alt, w].sort().slice(-60))) } catch { /* egal */ }
}

/**
 * Sanfte Serie: Wochen, in denen du etwas erledigt hast.
 * Eine einzelne Woche Pause bricht sie nicht ab – erst zwei leere Wochen hintereinander.
 */
export function wochenSerie(tasks: Task[]): { n: number; punkte: ('an' | 'aus' | 'jetzt')[]; pausiert: boolean } {
  const erledigt = [
    ...tasks.filter((t) => t.status === 'erledigt' && t.updatedAt).map((t) => t.updatedAt!.slice(0, 10)),
    ...loadList<AlltagAufgabe>(AUFGABE_KEY).flatMap((a) => (a.done ? [a.done.slice(0, 10)] : [])),
  ]
  const neu = erledigt.map(wochenStart)
  const alt = gemerkteWochen()
  const alle = new Set([...alt, ...neu])
  if (alle.size !== alt.length) {
    try { localStorage.setItem(SERIE_KEY, JSON.stringify([...alle].sort().slice(-60))) } catch { /* egal */ }
  }
  const diese = wochenStart(todayISO())
  const zurueck = (w: string, n: number) => { const d = new Date(w + 'T12:00:00'); d.setDate(d.getDate() - 7 * n); return d.toISOString().slice(0, 10) }

  let n = 0
  let leer = 0
  for (let i = 0; i < 60; i++) {
    const w = zurueck(diese, i)
    if (alle.has(w)) { n++; leer = 0 } else if (i === 0) { /* diese Woche läuft noch */ } else if (++leer >= 2) break
  }
  // letzte Woche nichts geschafft, davor schon: die Serie wartet nur
  const pausiert = n > 0 && !alle.has(diese) && !alle.has(zurueck(diese, 1))
  const punkte = Array.from({ length: 7 }, (_, i) => {
    const w = zurueck(diese, 6 - i)
    return alle.has(w) ? 'an' as const : i === 6 ? 'jetzt' as const : 'aus' as const
  })
  return { n, punkte, pausiert }
}

/* ---------- Erfolg merken ---------- */
const GESEHEN_KEY = 'livo-fortschritt-gesehen'

export function gesehen(): { p: number; werte: Record<string, number> } | null {
  try { const v = JSON.parse(localStorage.getItem(GESEHEN_KEY) ?? 'null'); return typeof v?.p === 'number' ? v : null } catch { return null }
}

export function merkeGesehen(b: Bereich[]) {
  try { localStorage.setItem(GESEHEN_KEY, JSON.stringify({ p: prozent(b), werte: Object.fromEntries(b.map((x) => [x.id, x.wert])) })) } catch { /* egal */ }
}

export const ERFOLG_TEXT: Record<BereichId, string> = {
  fristen: 'Nichts mehr überfällig – Livoja behält den Rest für dich im Blick.',
  ausweise: 'Livoja erinnert dich rechtzeitig, bevor dein Ausweis abläuft.',
  vertraege: 'Livoja erinnert dich jetzt, bevor sich der Vertrag verlängert.',
  versicherungen: 'Jetzt verpasst du keine Kündigungsfrist mehr.',
  geld: 'Jetzt weißt du, welches Geld dir zustehen kann.',
  steuer: 'Damit wird deine Steuererklärung leichter.',
}
