/**
 * Livoja KI-Server: läuft bei Netlify als Edge Function (siehe netlify/edge-functions/ai.ts)
 * und lokal über das Vite-Plugin in vite.config.ts.
 *
 * Der API-Schlüssel bleibt immer auf dem Server, nie in der App.
 *
 * Antwortformat: NDJSON-Stream, eine JSON-Zeile pro Ereignis:
 *   {"t":"delta","text":"..."}   Textstück
 *   {"t":"ping"}                 Lebenszeichen, während die KI nachdenkt
 *   {"t":"done"}                 fertig
 *   {"t":"error","message":"..."} Fehler (deutscher Text für die App)
 */
import Anthropic from '@anthropic-ai/sdk'
import { aiUse, bumpAiUsage, verifyUser, type SupabaseEnv } from './auth.ts'

const MODEL = 'claude-opus-5-5'
const MAX_BODY_BYTES = 12 * 1024 * 1024
/** Höchstzahl KI-Anfragen pro Person und Tag (Kostenschutz) */
const DAILY_AI_LIMIT = 40
/** Welche Abo-Funktion eine KI-Aktion braucht (für die Abo-Seite in der App) */
const PLAN_FEATURE: Record<string, string> = { chat: 'ki', document: 'brief', plan: 'ki-plan', costs: 'kosten', places: 'aemter' }
const LIMIT_TEXT: Record<string, string> = {
  chat: 'Deine 5 kostenlosen KI-Anfragen für diesen Monat sind aufgebraucht.',
  document: 'Dein kostenloser Brief für diesen Monat ist aufgebraucht.',
}

// ---------- Eingaben aus der App ----------

interface AppContext {
  today: string
  profile?: { name?: string; city?: string }
  projects?: { id: string; title: string; type: string; date?: string }[]
  tasks?: { title: string; due?: string; status: string; projectId: string; note?: string }[]
}

type AiRequest =
  | { action: 'chat'; context: AppContext; messages: { role: 'user' | 'assistant'; text: string }[] }
  | { action: 'plan'; context: AppContext; projectId: string; situation: string }
  | { action: 'document'; context: AppContext; files: { mediaType: string; data: string }[]; hint?: string }
  | { action: 'costs'; context: AppContext; projectId: string; situation: string; existing?: string[] }
  | { action: 'places'; context: AppContext; city: string; office: string }
  | { action: 'scan'; context: AppContext; what: 'ausweis' | 'vertrag' | 'auto'; files: { mediaType: string; data: string }[] }
  | { action: 'translate'; lang: string; doc: TranslateDoc }

interface TranslateDoc { titel: string; zusammenfassung: string; wichtigePunkte: string[]; fristen: { titel: string; beschreibung: string }[]; naechsteSchritte: string[] }

/** Sprachen, in die Livoja einen erklärten Brief übersetzen kann */
const SPRACHEN: Record<string, string> = { en: 'Englisch', tr: 'Türkisch', ar: 'Arabisch', uk: 'Ukrainisch', ru: 'Russisch', pl: 'Polnisch' }

const TRANSLATE = `Du übersetzt die Erklärung eines deutschen Briefs (Behörde, Versicherung, Vermieter …) für eine Person, die Deutsch nicht gut versteht.
- Übersetze in einfache, freundliche Alltagssprache, keine Fachsprache.
- Behalte Beträge, Daten, Aktenzeichen und Namen von Ämtern genau bei. Deutsche Amtsbegriffe (z. B. „Widerspruch“, „Bürgeramt“) setzt du einmal in Klammern dahinter, damit die Person sie wiedererkennt.
- Gleiche Anzahl und Reihenfolge der Listeneinträge wie im Original.`

const TRANSLATE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['titel', 'zusammenfassung', 'wichtigePunkte', 'fristen', 'naechsteSchritte'],
  properties: {
    titel: { type: 'string' },
    zusammenfassung: { type: 'string' },
    wichtigePunkte: { type: 'array', items: { type: 'string' } },
    fristen: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['titel', 'beschreibung'], properties: { titel: { type: 'string' }, beschreibung: { type: 'string' } } } },
    naechsteSchritte: { type: 'array', items: { type: 'string' } },
  },
}

// ---------- Prompts ----------

const BASE = `Du bist der persönliche Assistent der App „Livoja – Dein Leben. Unser Plan.“. Livoja hilft Menschen in Deutschland bei Lebensereignissen wie Umzug, Geburt, Hochzeit, Jobwechsel und Trennung.

So arbeitest du:
- Antworte immer auf Deutsch, duze die Person, freundlich und klar. Einfache Sprache, keine Behörden-Floskeln.
- Beziehe dich auf deutsche Regeln, Behörden und Fristen (z. B. Bürgeramt, Familienkasse, Agentur für Arbeit). Nenne Fristen konkret, wenn sie gesetzlich feststehen, und sag dazu, wenn sie je nach Stadt oder Einzelfall abweichen können.
- Du ersetzt keine Rechts-, Steuer- oder Medizinberatung. Wenn es um viel Geld, Streit, Gesundheit oder rechtliche Folgen geht, empfiehl eine passende Stelle (z. B. Anwalt, Beratungsstelle, Krankenkasse).
- Erfinde nichts. Wenn du etwas nicht sicher weißt, sag das.`

const CHAT = `${BASE}

Im Chat:
- Halte Antworten kurz und gut lesbar fürs Handy: wenige kurze Absätze oder eine kurze Liste. Keine Tabellen, keine Überschriften, kein Markdown außer „- “ für Listen und **fett** für das Wichtigste.
- Nutze den Kontext (Profil, Projekte, Aufgaben), um persönlich zu antworten. Verweise auf vorhandene Aufgaben mit ihrem Namen.
- Wenn eine wichtige Aufgabe fehlt, schlage sie vor und sag, dass man sie über das grüne ＋ oder „KI-Aufgaben erstellen“ im Projekt anlegen kann.`

const PLAN = `${BASE}

Deine Aufgabe jetzt: Erstelle eine persönliche, vollständige Aufgabenliste für ein Lebensprojekt.
- Berücksichtige die Situation, die die Person beschreibt, genau (Wohnort, Kinder, Auto, Haustiere, Arbeitgeber, Staatsangehörigkeit usw.). Lass weg, was nicht passt.
- Übernimm keine Aufgaben, die schon in der Liste der vorhandenen Aufgaben stehen (auch nicht sinngemäß).
- 6 bis 15 Aufgaben, sortiert nach Fälligkeit. Titel kurz und als Handlung („Wohnsitz beim Bürgeramt ummelden“).
- note: 1–2 Sätze mit dem Wichtigsten (was mitbringen, wo, gesetzliche Frist). Leer lassen, wenn nichts Wichtiges zu sagen ist.
- due: Datum im Format JJJJ-MM-TT, berechnet aus dem Stichtag und dem heutigen Datum. Liegt eine Frist schon in der Vergangenheit, setze sie auf heute. Ohne Stichtag nur Fristen setzen, die sich sicher ableiten lassen, sonst null.
- kind: termin, dokument, vertrag oder behoerde.
- hinweis: ein kurzer Satz an die Person, z. B. worauf sie besonders achten sollte.`

const DOCUMENT = `${BASE}

Deine Aufgabe jetzt: Die Person hat ein Schreiben fotografiert oder hochgeladen (z. B. Behördenbrief, Bescheid, Vertrag, Rechnung, Mahnung). Erkläre es so, dass man es ohne Vorwissen versteht.
- titel: kurzer Name des Schreibens („Bescheid über Kindergeld“).
- absender: wer hat es geschickt. Leer, wenn nicht erkennbar.
- zusammenfassung: 2–4 Sätze in einfacher Sprache: Worum geht es, was bedeutet das für die Person?
- wichtigePunkte: die wichtigsten Inhalte als kurze Stichpunkte (Beträge, Aktenzeichen, Bedingungen).
- fristen: jede Frist oder jeden Termin aus dem Schreiben. datum im Format JJJJ-MM-TT. Bei relativen Fristen („innerhalb eines Monats nach Zugang“) rechne ab dem Briefdatum bzw. ab heute, wenn kein Datum erkennbar ist, und erkläre das in beschreibung. titel als Handlung formulieren („Widerspruch einlegen“).
- naechsteSchritte: was die Person konkret tun sollte, in sinnvoller Reihenfolge.
- dringlichkeit: hoch (Frist unter 14 Tagen, Geld- oder Rechtsfolgen), mittel oder niedrig.
- art: bescheid, rechnung, mahnung, vertrag, kuendigung, termin, information oder sonstiges.
- aktenzeichen: Aktenzeichen, Geschäftszeichen, Kunden- oder Vertragsnummer aus dem Schreiben. Leer, wenn keines.
- briefdatum: Datum des Schreibens im Format JJJJ-MM-TT, sonst null.
- widerspruch: true nur, wenn es ein Bescheid einer Behörde ist, gegen den man Widerspruch einlegen kann (z. B. Rechtsbehelfsbelehrung vorhanden). Sonst false.
- amt: welche Stelle für Rückfragen oder nächste Schritte zuständig ist, als eine dieser Kennungen: buergeramt, standesamt, zulassung, jugendamt, elterngeld, kita, wohngeld, finanzamt, jobcenter, nachlass, pflege, rente, bafoeg. Sonst keins.
- lebensbereich: zu welchem Lebensereignis das Schreiben am besten passt: umzug, geburt, hochzeit, jobwechsel, trennung, hauskauf, ausbildung, rente, pflege, todesfall. Passt keines, dann keiner. Nutze dafür auch die Lebensprojekte aus dem Kontext.
- Wenn das Bild unlesbar ist oder kein Schreiben zeigt, sag das in zusammenfassung und lass die Listen leer.`

const COSTS = `${BASE}

Deine Aufgabe jetzt: Schätze die typischen Kosten für ein Lebensprojekt in Deutschland, passend zur beschriebenen Situation.
- 5 bis 12 Kostenpunkte, die wirklich anfallen (keine Kleinigkeiten unter 20 €). Lass weg, was zur Situation nicht passt.
- Übernimm keine Kostenpunkte, die die Person schon erfasst hat (Liste „Bereits erfasst“), auch nicht sinngemäß.
- amount_eur: realistischer mittlerer Betrag in Euro (ganze Zahl), bezogen auf Region und Umfang. Lieber ehrlich als zu niedrig.
- category: wohnen, umzug, einrichtung, gebuehren, versicherung, feier, kind, beratung oder sonstiges.
- note: kurz, wovon der Preis abhängt oder eine typische Spanne („meist 600–1.500 € je nach Etage und Entfernung“).
- hinweis: ein Satz mit dem wichtigsten Spartipp für diese Situation.`

const PLACES = `${BASE}

Deine Aufgabe jetzt: Finde mit der Websuche die zuständige Stelle für einen Wohnort in Deutschland.
- Suche gezielt auf offiziellen Seiten (Stadt, Gemeinde, Landkreis, Land, Bund). Achte auf die Zuständigkeit: Kleine Gemeinden haben oft kein eigenes Amt, dann ist z. B. die Verwaltungsgemeinschaft, die Nachbarstadt oder das Landratsamt zuständig. Sag das in hinweis.
- Gib nur Angaben wieder, die du auf den gefundenen Seiten gesehen hast. Erfinde keine Telefonnummern, Adressen oder Öffnungszeiten. Was du nicht findest, lässt du als leeren Text.
- Antworte am Ende AUSSCHLIESSLICH mit einem JSON-Objekt in einem \`\`\`json-Block, ohne Text davor oder danach, in diesem Format:
{"orte":[{"name":"","adresse":"","telefon":"","email":"","oeffnungszeiten":"","termin_url":"","webseite":"","quelle":""}],"hinweis":""}
- orte: 1 bis 3 Einträge, der wahrscheinlich zuständigste zuerst. oeffnungszeiten kurz („Mo–Fr 8–12 Uhr, Do 14–18 Uhr“). termin_url nur, wenn es eine Online-Terminbuchung gibt. quelle: die URL, auf der du die Angaben gefunden hast.
- hinweis: ein Satz, z. B. was man mitbringen sollte oder dass ein Termin nötig ist.`

const SCAN_AUSWEIS = `${BASE}

Deine Aufgabe jetzt: Die Person hat einen Ausweis fotografiert (Vorder- oder Rückseite), damit Livoja sie vor dem Ablauf erinnert. Lies nur heraus, was dafür nötig ist.
- art: personalausweis, reisepass, fuehrerschein (Kartenführerschein: Feld 4b), gesundheitskarte (Krankenversichertenkarte), aufenthalt (Aufenthaltstitel) oder sonstiges.
- titel: nur bei sonstiges eine kurze Bezeichnung („Schwerbehindertenausweis“), sonst leer.
- ablauf: das Ablaufdatum („Gültig bis“, „Date of expiry“) im Format JJJJ-MM-TT. Steht nur Monat und Jahr da (z. B. „12/28“), nimm den letzten Tag des Monats. Nicht erkennbar: null.
- hinweis: ein kurzer Satz an die Person, nur wenn etwas unklar ist (z. B. „Das Ablaufdatum steht auf der Rückseite – bitte die Rückseite fotografieren.“). Sonst leer.
- Gib KEINE Namen, Ausweisnummern, Adressen oder anderen persönlichen Daten wieder.`

const SCAN_VERTRAG = `${BASE}

Deine Aufgabe jetzt: Die Person hat einen Vertrag, eine Vertragsbestätigung oder eine Rechnung fotografiert, damit Livoja die Kündigungsfrist im Blick behält. Lies die Eckdaten heraus.
- art: strom, gas, internet, handy, versicherung, fitness, streaming oder sonstiges.
- name: kurzer Name des Vertrags („Handyvertrag“, „Hausratversicherung“).
- anbieter: Firma („Telekom“). Leer, wenn nicht erkennbar.
- kosten_eur: regelmäßiger Betrag in Euro (Dezimalzahl). null, wenn nicht erkennbar.
- turnus: monat oder jahr – wie oft dieser Betrag fällig ist.
- ende: Ende der aktuellen (Mindest-)Vertragslaufzeit im Format JJJJ-MM-TT. Steht nur Beginn und Laufzeit da, rechne das Ende aus. Ist die Mindestlaufzeit schon vorbei und der Vertrag monatlich kündbar, oder nicht erkennbar: null.
- frist_monate: Kündigungsfrist in ganzen Monaten (4 Wochen = 1, 3 Monate = 3). Nicht erkennbar: null.
- nummer: Kunden- oder Vertragsnummer (für den Kündigungsbrief). Leer, wenn keine.
- hinweis: ein kurzer Satz, nur wenn etwas unklar ist oder Wichtiges auffällt (z. B. Sonderkündigungsrecht). Sonst leer.
- Erfinde nichts: Was nicht auf dem Bild steht, bleibt leer bzw. null.`

const SCAN_AUTO = `${BASE}

Deine Aufgabe jetzt: Die Person hat etwas fotografiert oder hochgeladen. Erkenne zuerst, was es ist, und fülle dann NUR den passenden Teil aus (die anderen beiden sind null).
- art: ausweis (Personalausweis, Reisepass, Führerschein, Gesundheitskarte, Aufenthaltstitel o. Ä.), vertrag (Vertrag, Vertragsbestätigung, Tarifübersicht oder regelmäßige Rechnung eines Anbieters wie Strom, Handy, Versicherung, Fitnessstudio) oder brief (alles andere: Behördenbrief, Bescheid, Mahnung, einmalige Rechnung, Termin, Information).

Bei art = ausweis, Teil „ausweis“:
${SCAN_AUSWEIS.slice(SCAN_AUSWEIS.indexOf('- art:'))}

Bei art = vertrag, Teil „vertrag“:
${SCAN_VERTRAG.slice(SCAN_VERTRAG.indexOf('- art:'))}

Bei art = brief, Teil „brief“:
${DOCUMENT.slice(DOCUMENT.indexOf('- titel:'))}`

const SCAN_AUSWEIS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['art', 'titel', 'ablauf', 'hinweis'],
  properties: {
    art: { type: 'string', enum: ['personalausweis', 'reisepass', 'fuehrerschein', 'gesundheitskarte', 'aufenthalt', 'sonstiges'] },
    titel: { type: 'string' },
    ablauf: { anyOf: [{ type: 'string', format: 'date' }, { type: 'null' }] },
    hinweis: { type: 'string' },
  },
}

const SCAN_VERTRAG_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['art', 'name', 'anbieter', 'kosten_eur', 'turnus', 'ende', 'frist_monate', 'nummer', 'hinweis'],
  properties: {
    art: { type: 'string', enum: ['strom', 'gas', 'internet', 'handy', 'versicherung', 'fitness', 'streaming', 'sonstiges'] },
    name: { type: 'string' },
    anbieter: { type: 'string' },
    kosten_eur: { anyOf: [{ type: 'number' }, { type: 'null' }] },
    turnus: { type: 'string', enum: ['monat', 'jahr'] },
    ende: { anyOf: [{ type: 'string', format: 'date' }, { type: 'null' }] },
    frist_monate: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
    nummer: { type: 'string' },
    hinweis: { type: 'string' },
  },
}

const SCAN_AUTO_SCHEMA = () => ({
  type: 'object',
  additionalProperties: false,
  required: ['art', 'ausweis', 'vertrag', 'brief'],
  properties: {
    art: { type: 'string', enum: ['ausweis', 'vertrag', 'brief'] },
    ausweis: { anyOf: [SCAN_AUSWEIS_SCHEMA, { type: 'null' }] },
    vertrag: { anyOf: [SCAN_VERTRAG_SCHEMA, { type: 'null' }] },
    brief: { anyOf: [DOCUMENT_SCHEMA, { type: 'null' }] },
  },
})

const COSTS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['items', 'hinweis'],
  properties: {
    hinweis: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'category', 'amount_eur', 'note'],
        properties: {
          title: { type: 'string' },
          category: { type: 'string', enum: ['wohnen', 'umzug', 'einrichtung', 'gebuehren', 'versicherung', 'feier', 'kind', 'beratung', 'sonstiges'] },
          amount_eur: { type: 'integer' },
          note: { type: 'string' },
        },
      },
    },
  },
}

const PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['tasks', 'hinweis'],
  properties: {
    hinweis: { type: 'string' },
    tasks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'note', 'kind', 'due'],
        properties: {
          title: { type: 'string' },
          note: { type: 'string' },
          kind: { type: 'string', enum: ['termin', 'dokument', 'vertrag', 'behoerde'] },
          due: { anyOf: [{ type: 'string', format: 'date' }, { type: 'null' }] },
        },
      },
    },
  },
}

const DOCUMENT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['titel', 'absender', 'zusammenfassung', 'wichtigePunkte', 'fristen', 'naechsteSchritte', 'dringlichkeit', 'art', 'aktenzeichen', 'briefdatum', 'widerspruch', 'amt', 'lebensbereich'],
  properties: {
    titel: { type: 'string' },
    absender: { type: 'string' },
    zusammenfassung: { type: 'string' },
    wichtigePunkte: { type: 'array', items: { type: 'string' } },
    fristen: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['titel', 'datum', 'beschreibung'],
        properties: {
          titel: { type: 'string' },
          datum: { anyOf: [{ type: 'string', format: 'date' }, { type: 'null' }] },
          beschreibung: { type: 'string' },
        },
      },
    },
    naechsteSchritte: { type: 'array', items: { type: 'string' } },
    dringlichkeit: { type: 'string', enum: ['hoch', 'mittel', 'niedrig'] },
    art: { type: 'string', enum: ['bescheid', 'rechnung', 'mahnung', 'vertrag', 'kuendigung', 'termin', 'information', 'sonstiges'] },
    aktenzeichen: { type: 'string' },
    briefdatum: { anyOf: [{ type: 'string', format: 'date' }, { type: 'null' }] },
    widerspruch: { type: 'boolean' },
    amt: { type: 'string', enum: ['buergeramt', 'standesamt', 'zulassung', 'jugendamt', 'elterngeld', 'kita', 'wohngeld', 'finanzamt', 'jobcenter', 'nachlass', 'pflege', 'rente', 'bafoeg', 'keins'] },
    lebensbereich: { type: 'string', enum: ['umzug', 'geburt', 'hochzeit', 'jobwechsel', 'trennung', 'hauskauf', 'ausbildung', 'rente', 'pflege', 'todesfall', 'keiner'] },
  },
}

// ---------- Hilfen ----------

function contextText(c: AppContext, withTasks = true) {
  const lines = [`Heutiges Datum: ${c.today}`]
  if (c.profile?.name) lines.push(`Name: ${c.profile.name}`)
  if (c.profile?.city) lines.push(`Wohnort: ${c.profile.city}`)
  const projects = (c.projects ?? []).slice(0, 20)
  if (projects.length) {
    lines.push('Lebensprojekte:')
    for (const p of projects) lines.push(`- ${p.title} (${p.type}${p.date ? `, Stichtag ${p.date}` : ''})`)
  }
  if (withTasks) {
    const tasks = (c.tasks ?? []).slice(0, 150)
    const title = (id: string) => projects.find((p) => p.id === id)?.title ?? 'Allgemein'
    if (tasks.length) {
      lines.push('Aufgaben:')
      for (const t of tasks) lines.push(`- [${t.status}] ${t.title}${t.due ? ` (fällig ${t.due})` : ''} – ${title(t.projectId)}`)
    } else lines.push('Noch keine Aufgaben angelegt.')
  }
  return lines.join('\n')
}

const SUPPORTED_IMAGES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const

function buildRequest(req: AiRequest) {
  // Fester Teil zuerst (zwischenspeicherbar), wechselnder Kontext danach.
  const system = (prompt: string, ctx: string): Anthropic.Beta.BetaTextBlockParam[] => [
    { type: 'text', text: prompt, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: `Kontext aus der App:\n${ctx}` },
  ]

  if (req.action === 'chat') {
    const history = req.messages.filter((m) => m.text?.trim()).slice(-20)
    while (history.length && history[0].role !== 'user') history.shift()
    if (!history.length) throw new UserError('Die Nachricht ist leer.')
    return {
      system: system(CHAT, contextText(req.context)),
      messages: history.map((m) => ({ role: m.role, content: m.text.slice(0, 8000) })) as Anthropic.Beta.BetaMessageParam[],
      output_config: { effort: 'low' as const },
    }
  }

  if (req.action === 'plan') {
    const project = req.context.projects?.find((p) => p.id === req.projectId)
    if (!project) throw new UserError('Projekt nicht gefunden.')
    const existing = (req.context.tasks ?? []).filter((t) => t.projectId === project.id).map((t) => `- ${t.title}`).join('\n')
    const text = `Lebensprojekt: ${project.title} (${project.type})
Stichtag: ${project.date ?? 'noch keiner'}
Situation in eigenen Worten: ${req.situation.trim().slice(0, 4000) || '(keine Angaben)'}

Vorhandene Aufgaben in diesem Projekt:
${existing || '(noch keine)'}`
    return {
      system: system(PLAN, contextText(req.context, false)),
      messages: [{ role: 'user', content: text }] as Anthropic.Beta.BetaMessageParam[],
      output_config: { effort: 'medium' as const, format: { type: 'json_schema' as const, schema: PLAN_SCHEMA } },
    }
  }

  if (req.action === 'costs') {
    const project = req.context.projects?.find((p) => p.id === req.projectId)
    if (!project) throw new UserError('Projekt nicht gefunden.')
    const existing = (req.existing ?? []).slice(0, 100).map((t) => `- ${String(t).slice(0, 120)}`).join('\n')
    const text = `Lebensprojekt: ${project.title} (${project.type})
Stichtag: ${project.date ?? 'noch keiner'}
Situation in eigenen Worten: ${req.situation.trim().slice(0, 4000) || '(keine Angaben)'}

Bereits erfasst:
${existing || '(noch nichts)'}`
    return {
      system: system(COSTS, contextText(req.context, false)),
      messages: [{ role: 'user', content: text }] as Anthropic.Beta.BetaMessageParam[],
      output_config: { effort: 'medium' as const, format: { type: 'json_schema' as const, schema: COSTS_SCHEMA } },
    }
  }

  if (req.action === 'places') {
    const city = String(req.city ?? '').trim().slice(0, 80)
    const office = String(req.office ?? '').trim().slice(0, 80)
    if (!city || !office) throw new UserError('Bitte gib einen Ort an.')
    return {
      system: system(PLACES, `Heutiges Datum: ${req.context.today}`),
      messages: [{ role: 'user', content: `Wohnort: ${city}\nGesucht: ${office}` }] as Anthropic.Beta.BetaMessageParam[],
      tools: [{ type: 'web_search_20260209' as const, name: 'web_search' as const, max_uses: 6,
        user_location: { type: 'approximate' as const, country: 'DE', city, timezone: 'Europe/Berlin' } }],
      output_config: { effort: 'medium' as const },
    }
  }

  if (req.action === 'scan') {
    const files = (req.files ?? []).slice(0, req.what === 'auto' ? 4 : 2) // Briefe dürfen bis zu 4 Seiten haben
    if (!files.length) throw new UserError('Bitte mach ein Foto.')
    const ausweis = req.what === 'ausweis'
    const auto = req.what === 'auto'
    const content: Anthropic.Beta.BetaContentBlockParam[] = files.map((f) => {
      if (f.mediaType === 'application/pdf') return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: f.data } }
      if (!(SUPPORTED_IMAGES as readonly string[]).includes(f.mediaType)) throw new UserError('Bitte nutze ein Foto (JPG/PNG) oder eine PDF.')
      return { type: 'image', source: { type: 'base64', media_type: f.mediaType as (typeof SUPPORTED_IMAGES)[number], data: f.data } }
    })
    if (auto) {
      content.push({ type: 'text', text: files.length > 1 ? `Das sind ${files.length} Seiten desselben Schriftstücks. Was ist das? Bitte erkennen und auslesen.` : 'Was ist das? Bitte erkennen und auslesen.' })
      return {
        system: system(SCAN_AUTO, contextText(req.context, false)),
        messages: [{ role: 'user', content }] as Anthropic.Beta.BetaMessageParam[],
        output_config: { effort: 'medium' as const, format: { type: 'json_schema' as const, schema: SCAN_AUTO_SCHEMA() } },
      }
    }
    content.push({ type: 'text', text: ausweis ? 'Bitte lies diesen Ausweis aus.' : 'Bitte lies diesen Vertrag aus.' })
    return {
      system: system(ausweis ? SCAN_AUSWEIS : SCAN_VERTRAG, `Heutiges Datum: ${req.context.today}`),
      messages: [{ role: 'user', content }] as Anthropic.Beta.BetaMessageParam[],
      output_config: { effort: 'low' as const, format: { type: 'json_schema' as const, schema: ausweis ? SCAN_AUSWEIS_SCHEMA : SCAN_VERTRAG_SCHEMA } },
    }
  }

  if (req.action === 'translate') {
    const sprache = SPRACHEN[req.lang]
    if (!sprache || !req.doc?.zusammenfassung) throw new UserError('Diese Sprache gibt es leider noch nicht.')
    const d = req.doc
    const kurz = (t: unknown, n = 2000) => String(t ?? '').slice(0, n)
    const doc = {
      titel: kurz(d.titel, 200), zusammenfassung: kurz(d.zusammenfassung),
      wichtigePunkte: (d.wichtigePunkte ?? []).slice(0, 20).map((x) => kurz(x, 500)),
      fristen: (d.fristen ?? []).slice(0, 15).map((f) => ({ titel: kurz(f.titel, 200), beschreibung: kurz(f.beschreibung, 500) })),
      naechsteSchritte: (d.naechsteSchritte ?? []).slice(0, 15).map((x) => kurz(x, 500)),
    }
    return {
      system: TRANSLATE,
      messages: [{ role: 'user', content: `Übersetze auf ${sprache}:\n${JSON.stringify(doc)}` }] as Anthropic.Beta.BetaMessageParam[],
      output_config: { effort: 'low' as const, format: { type: 'json_schema' as const, schema: TRANSLATE_SCHEMA } },
    }
  }

  if (req.action === 'document') {
    const files = (req.files ?? []).slice(0, 5)
    if (!files.length) throw new UserError('Bitte wähle ein Foto oder eine PDF-Datei aus.')
    const content: Anthropic.Beta.BetaContentBlockParam[] = files.map((f) => {
      if (f.mediaType === 'application/pdf') {
        return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: f.data } }
      }
      if (!(SUPPORTED_IMAGES as readonly string[]).includes(f.mediaType)) throw new UserError('Dieses Dateiformat wird nicht unterstützt. Bitte nutze ein Foto (JPG/PNG) oder eine PDF.')
      return { type: 'image', source: { type: 'base64', media_type: f.mediaType as (typeof SUPPORTED_IMAGES)[number], data: f.data } }
    })
    content.push({ type: 'text', text: `Bitte erkläre mir dieses Schreiben.${req.hint ? ` Meine Frage dazu: ${req.hint.slice(0, 1000)}` : ''}` })
    return {
      system: system(DOCUMENT, contextText(req.context, false)),
      messages: [{ role: 'user', content }] as Anthropic.Beta.BetaMessageParam[],
      output_config: { effort: 'medium' as const, format: { type: 'json_schema' as const, schema: DOCUMENT_SCHEMA } },
    }
  }

  throw new UserError('Unbekannte Anfrage.')
}

class UserError extends Error {}

function friendlyError(err: unknown): string {
  if (err instanceof UserError) return err.message
  if (err instanceof Anthropic.AuthenticationError) return 'Der KI-Schlüssel auf dem Server ist ungültig. Bitte in Netlify prüfen.'
  if (err instanceof Anthropic.PermissionDeniedError) return 'Der KI-Zugang hat keine Berechtigung (z. B. kein Guthaben). Bitte in der Anthropic Console prüfen.'
  if (err instanceof Anthropic.RateLimitError) return 'Gerade sind zu viele Anfragen unterwegs. Bitte versuche es in einer Minute noch einmal.'
  if (err instanceof Anthropic.BadRequestError) return 'Die Anfrage konnte nicht verarbeitet werden. Ist die Datei vielleicht zu groß?'
  if (err instanceof Anthropic.APIConnectionError) return 'Die KI ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.'
  if (err instanceof Anthropic.APIError) return `Die KI hat einen Fehler gemeldet (${err.status ?? '?'}). Bitte später erneut versuchen.`
  return 'Etwas ist schiefgelaufen. Bitte versuche es noch einmal.'
}

// ---------- Handler ----------

export async function handleAi(request: Request, env: { apiKey?: string; baseURL?: string; supabase?: SupabaseEnv }): Promise<Response> {
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })

  if (request.method !== 'POST') return json(405, { error: 'Nur POST erlaubt.' })
  if (!env.apiKey) return json(503, { error: 'Die KI ist auf dem Server noch nicht eingerichtet (ANTHROPIC_API_KEY fehlt).' })
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return json(413, { error: 'Die Datei ist zu groß (max. ca. 8 MB).' })

  // Nur angemeldete Personen (wenn Konten eingerichtet sind)
  const auth = await verifyUser(request, env.supabase ?? {})
  if (!auth.ok) return auth.response
  let body: AiRequest
  let params: ReturnType<typeof buildRequest>
  try {
    body = (await request.json()) as AiRequest
    params = buildRequest(body)
  } catch (err) {
    return json(400, { error: err instanceof UserError ? err.message : 'Ungültige Anfrage.' })
  }

  // Grenzen je nach Abo (auf dem Server, damit sie sich nicht umgehen lassen)
  if (auth.token && env.supabase) {
    const kind = body.action === 'scan' ? 'chat' : body.action
    // Übersetzen eines schon erklärten Briefs zählt nicht zum Monatskontingent (nur Tagesgrenze)
    const use = kind === 'translate' ? null : await aiUse(env.supabase, auth.token, kind)
    if (use && !use.allowed) {
      if (use.reason === 'daily') return json(429, { error: `Du hast heute schon ${DAILY_AI_LIMIT} KI-Anfragen gestellt. Morgen geht es weiter.` })
      const grund = PLAN_FEATURE[kind] ?? 'ki'
      return json(402, { error: use.reason === 'limit' ? LIMIT_TEXT[kind] ?? 'Dein kostenloses Kontingent ist aufgebraucht.' : 'Diese Funktion gibt es mit Livoja Plus.', grund })
    }
    if (!use) {
      const used = await bumpAiUsage(env.supabase, auth.token)
      if (used !== null && used > DAILY_AI_LIMIT) {
        return json(429, { error: `Du hast heute schon ${DAILY_AI_LIMIT} KI-Anfragen gestellt. Morgen geht es weiter.` })
      }
    }
  }

  const client = new Anthropic({ apiKey: env.apiKey, ...(env.baseURL ? { baseURL: env.baseURL } : {}) })
  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + '\n'))
      const ping = setInterval(() => send({ t: 'ping' }), 5000)
      try {
        if (body.action === 'places') {
          // Websuche: Die KI kann zwischendurch pausieren (pause_turn) – dann einfach weitermachen lassen.
          const messages = [...params.messages]
          let final: Anthropic.Beta.BetaMessage | null = null
          for (let i = 0; i < 4; i++) {
            final = await client.beta.messages.stream({
              model: MODEL, max_tokens: 16000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
              ...params, messages,
            }).finalMessage()
            if (final.stop_reason !== 'pause_turn') break
            messages.push({ role: 'assistant', content: final.content as Anthropic.Beta.BetaContentBlockParam[] })
          }
          if (!final || final.stop_reason === 'refusal') { send({ t: 'error', message: 'Die Suche hat leider nicht geklappt.' }); return }
          const text = final.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
          send({ t: 'delta', text }); send({ t: 'done' })
          return
        }
        const s = client.beta.messages.stream({
          model: MODEL,
          max_tokens: body.action === 'chat' || (body.action === 'scan' && body.what !== 'auto') ? 16000 : 32000,
          // Bei einer Sicherheits-Ablehnung springt automatisch ein passendes Ersatzmodell ein.
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          ...params,
        })
        for await (const event of s) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') send({ t: 'delta', text: event.delta.text })
        }
        const final = await s.finalMessage()
        if (final.stop_reason === 'refusal') send({ t: 'error', message: 'Dazu kann ich leider nichts sagen. Bitte formuliere die Frage anders.' })
        else if (final.stop_reason === 'max_tokens') send({ t: 'error', message: 'Die Antwort wurde zu lang und ist abgebrochen. Bitte versuche es mit weniger Inhalt.' })
        else send({ t: 'done' })
      } catch (err) {
        console.error('Livoja KI-Fehler:', err)
        send({ t: 'error', message: friendlyError(err) })
      } finally {
        clearInterval(ping)
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  })
}
