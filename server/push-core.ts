/**
 * Livoja Erinnerungen (Web Push).
 *
 * - Die App meldet ihr Gerät an und schickt bei jeder Änderung die anstehenden Fristen.
 * - Ein Job alle 15 Minuten (netlify/functions/push-digest.mts) prüft je Gerät, ob dort gerade
 *   die gewünschte Uhrzeit ist, und schickt dann eine Zusammenfassung des Tages.
 *
 * Speicher und Versand sind austauschbar, damit sich das auch lokal testen lässt.
 */
import { generateVAPIDKeys, sendNotification, WebPushError, type PushSubscription } from 'web-push'
import { verifyUser, type SupabaseEnv } from './auth'

// ---------- Typen ----------

export interface Reminder {
  title: string; due: string; project?: string
  /** Seite in der App, die beim Antippen geöffnet wird (z. B. /ausweise) */
  url?: string
  /** Ausweis läuft ab / Vertrag kündigen: das eigentliche Datum und ein Name mit Artikel („dein Personalausweis“) */
  art?: 'ausweis' | 'vertrag'; am?: string; name?: string
  /** Eigene Notiz mit Uhrzeit („14:30“): zu dieser Zeit am Fälligkeitstag kommt eine eigene Mitteilung */
  uhr?: string
}

export interface Device {
  subscription: PushSubscription
  hour?: number // alt: eine feste Uhrzeit (nur noch für ältere Geräte)
  times?: Frequency // wie oft am Tag erinnert wird
  tz: string // z. B. Europe/Berlin
  reminders: Reminder[]
  lastDigest?: string // lokales Datum (yyyy-mm-dd) der letzten Zusammenfassung
  lastSlot?: string // „yyyy-mm-dd@hh“ der zuletzt verschickten Erinnerung
  weekly?: boolean // Wochenüberblick am Sonntag (Standard: an)
  lastWeekly?: string // lokales Datum des letzten Wochenüberblicks
  erledigtAm?: string[] // Tage (yyyy-mm-dd), an denen zuletzt etwas erledigt wurde – für „geschafft“ im Wochenüberblick
  uhrGesendet?: string[] // schon verschickte Uhrzeit-Erinnerungen („2026-12-16@14:30@Titel“)
  userId?: string | null // Konto, zu dem das Gerät gehört
  updatedAt: string
}

/** Erinnert wird einmal am Tag: jeden Morgen um 9 Uhr (lokale Zeit des Geräts) */
export const MORGEN = 9
/** Früher ließ sich 2×, 5× oder 7× am Tag wählen – ältere Apps schicken das noch mit, es zählt aber nicht mehr */
export type Frequency = 1 | 2 | 5 | 7
const FREQ = new Set([1, 2, 5, 7])
export const slotsOf = (_d?: Pick<Device, 'times' | 'hour'>) => [MORGEN]

export interface KV {
  get<T>(key: string): Promise<T | null>
  set(key: string, value: unknown): Promise<void>
  delete(key: string): Promise<void>
  keys(): Promise<string[]>
}

export interface Payload { title: string; body: string; badge: number; tag: string; url?: string }
export type Sender = (sub: PushSubscription, payload: Payload) => Promise<'ok' | 'gone'>

interface Vapid { publicKey: string; privateKey: string }

const DEVICE_PREFIX = 'device:'
const VAPID_KEY = 'config:vapid'

// ---------- VAPID-Schlüssel (werden beim ersten Aufruf erzeugt und gespeichert) ----------

export async function getVapid(kv: KV): Promise<Vapid> {
  const existing = await kv.get<Vapid>(VAPID_KEY)
  if (existing) return existing
  const keys = generateVAPIDKeys()
  await kv.set(VAPID_KEY, keys)
  return keys
}

export function webPushSender(vapid: Vapid, subject: string): Sender {
  return async (subscription, payload) => {
    try {
      await sendNotification(subscription, JSON.stringify(payload), {
        vapidDetails: { subject, publicKey: vapid.publicKey, privateKey: vapid.privateKey },
        TTL: 60 * 60 * 12,
        urgency: 'normal',
      })
      return 'ok'
    } catch (err) {
      // 404/410: Gerät hat Benachrichtigungen abbestellt oder die App gelöscht
      if (err instanceof WebPushError && (err.statusCode === 404 || err.statusCode === 410)) return 'gone'
      throw err
    }
  }
}

// ---------- Datum in der Zeitzone des Geräts ----------

export function localNow(tz: string, now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
      .formatToParts(now).map((p) => [p.type, p.value]),
  )
  const date = `${parts.year}-${parts.month}-${parts.day}`
  const minute = new Intl.DateTimeFormat('en-CA', { timeZone: tz, minute: '2-digit' }).format(now).padStart(2, '0')
  return { date, hour: Number(parts.hour), zeit: `${parts.hour}:${minute}`, weekday: new Date(`${date}T12:00:00Z`).getUTCDay() /* 0 = Sonntag */ }
}

/** Wochenüberblick: sonntags um 9 Uhr – statt der normalen Morgen-Erinnerung, also trotzdem nur eine am Tag */
export const WEEKLY_HOUR = MORGEN

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// ---------- Inhalt der Zusammenfassung ----------

const list = (items: Reminder[]) => {
  const names = items.slice(0, 3).map((r) => r.title)
  return names.join(', ') + (items.length > 3 ? ` und ${items.length - 3} weitere` : '')
}

const tageBis = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000)
const gross = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
/** An diesen Tagen vor dem Termin wird an Ausweise und Verträge erinnert – nicht jeden Tag */
const MEILENSTEINE = [0, 1, 3, 7, 14, 30, 60]

/** Ein ganzer Satz für Ausweise und Verträge, z. B. „Morgen läuft dein Personalausweis ab“ */
export function terminSatz(r: Reminder, today: string): { title: string; body: string } | null {
  if (!r.art || !r.am) return null
  const t = tageBis(today, r.am)
  const name = r.name || r.title
  if (r.art === 'ausweis') {
    const title = t < 0 ? `${gross(name)} ist abgelaufen` : t === 0 ? `Heute läuft ${name} ab` : t === 1 ? `Morgen läuft ${name} ab` : `${gross(name)} läuft in ${t} Tagen ab`
    return { title, body: t <= 30 ? 'Tippe hier – Livoja zeigt dir, was du für die Verlängerung brauchst.' : 'Noch genug Zeit, aber jetzt ist ein guter Moment für einen Termin. Tippe für die Checkliste.' }
  }
  if (t < 0) return null
  const title = t === 0 ? `Heute letzter Tag: ${name} kündigen` : t === 1 ? `Morgen letzter Tag, um ${name} zu kündigen` : `Noch ${t} Tage, um ${name} zu kündigen`
  return { title, body: 'Tippe hier – der Kündigungsbrief ist schon vorbereitet.' }
}

/** Ausweise und Verträge nur am ersten Tag der Vorlaufzeit und an den Meilensteinen melden */
function terminHeute(r: Reminder, today: string) {
  const t = tageBis(today, r.am!)
  if (r.due === today || MEILENSTEINE.includes(t)) return true
  return r.art === 'ausweis' && t < 0 && -t % 7 === 0 && -t <= 28
}

/** first: erste Erinnerung des Tages (mit „morgen fällig“). Spätere nur, wenn heute noch etwas offen ist. */
export function buildDigest(reminders: Reminder[], today: string, first = true): Payload | null {
  const tomorrow = addDays(today, 1)
  const termine = first ? reminders.filter((r) => r.art && r.am && terminHeute(r, today) && terminSatz(r, today)) : []
  const plain = reminders.filter((r) => !(r.art && r.am))
  const overdue = plain.filter((r) => r.due < today)
  const dueToday = plain.filter((r) => r.due === today)
  const dueTomorrow = first ? plain.filter((r) => r.due === tomorrow) : []
  const total = overdue.length + dueToday.length + dueTomorrow.length + termine.length
  if (!total) return null
  const dringend = termine.filter((r) => tageBis(today, r.am!) <= 1).length
  const badge = overdue.length + dueToday.length + dringend
  const alle = [...overdue, ...dueToday, ...termine, ...dueTomorrow]
  const urls = new Set(alle.map((r) => r.url || '/'))
  const url = urls.size === 1 ? [...urls][0] : '/'
  const tag = `digest-${today}`

  if (total === 1) {
    const r = alle[0]
    const satz = terminSatz(r, today)
    if (satz) return { ...satz, badge, tag, url }
    const title = overdue.length ? `Überfällig: ${r.title}` : dueToday.length ? `Heute fällig: ${r.title}` : `Morgen fällig: ${r.title}`
    return { title, body: r.project ? `Aus „${r.project}“. Tippe, um sie zu erledigen.` : 'Tippe, um sie zu erledigen.', badge, tag, url }
  }

  let title: string
  const n = overdue.length + dueToday.length
  if (n) title = `${n} Aufgabe${n === 1 ? '' : 'n'} brauch${n === 1 ? 't' : 'en'} heute deine Aufmerksamkeit`
  else if (termine.length) title = terminSatz(termine[0], today)!.title + (termine.length + dueTomorrow.length > 1 ? ` – und ${termine.length + dueTomorrow.length - 1} weitere${termine.length + dueTomorrow.length - 1 === 1 ? 's' : ''}` : '')
  else title = `Morgen ${dueTomorrow.length === 1 ? 'ist 1 Aufgabe' : `sind ${dueTomorrow.length} Aufgaben`} fällig`

  const lines: string[] = []
  if (overdue.length) lines.push(`Überfällig: ${list(overdue)}`)
  if (dueToday.length) lines.push(`Heute: ${list(dueToday)}`)
  for (const r of termine.slice(0, n ? 3 : 4).slice(n ? 0 : 1)) lines.push(terminSatz(r, today)!.title)
  if (dueTomorrow.length) lines.push(`Morgen: ${list(dueTomorrow)}`)
  return { title, body: lines.join('\n'), badge, tag, url }
}

const TAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
const wochentag = (iso: string) => TAG[new Date(`${iso}T12:00:00Z`).getUTCDay()]

/** Wochenüberblick am Sonntag: was in den nächsten 7 Tagen ansteht. */
export function buildWeekly(reminders: Reminder[], today: string, erledigtAm: string[] = []): Payload {
  const end = addDays(today, 7)
  const start = addDays(today, -6)
  const geschafft = erledigtAm.filter((d) => d >= start && d <= today).length
  const geschafftText = geschafft ? `Diese Woche geschafft: ${geschafft === 1 ? '1 Sache' : `${geschafft} Sachen`} ✓` : ''
  const tag = `woche-${today}`
  const plain = reminders.filter((r) => !(r.art && r.am))
  const offen = plain.filter((r) => r.due <= today)
  const woche = [
    ...plain.filter((r) => r.due > today && r.due <= end).map((r) => ({ datum: r.due, text: r.title, url: r.url })),
    ...reminders.filter((r) => r.art && r.am && r.am >= today && r.am <= end)
      .map((r) => ({ datum: r.am!, text: r.art === 'ausweis' ? `${gross(r.name || r.title)} läuft ab` : `${gross(r.name || r.title)} kündigen (letzter Tag)`, url: r.url })),
  ].sort((a, b) => a.datum.localeCompare(b.datum))
  const n = woche.length + offen.length

  if (!n && geschafft) return { title: 'Alles erledigt 👍', body: `Du hast diese Woche ${geschafft === 1 ? '1 Sache' : `${geschafft} Sachen`} geschafft. Nächste Woche steht nichts Dringendes an. Schönen Sonntag!`, badge: 0, tag, url: '/' }
  if (!n) return { title: 'Ruhige Woche 🌿', body: 'In den nächsten 7 Tagen steht nichts Dringendes an. Schönen Sonntag!', badge: 0, tag, url: '/' }

  const lines: string[] = []
  if (offen.length) lines.push(`Noch offen: ${list(offen)}`)
  const tage = new Map<string, string[]>()
  for (const w of woche) tage.set(w.datum, [...(tage.get(w.datum) ?? []), w.text])
  const tagZeilen = [...tage.entries()].map(([d, t]) => `${wochentag(d)}: ${t.slice(0, 2).join(', ')}${t.length > 2 ? ` +${t.length - 2}` : ''}`)
  const platz = offen.length ? 3 : 4
  lines.push(...tagZeilen.slice(0, platz))
  if (tagZeilen.length > platz) lines.push(`… und an ${tagZeilen.length - platz} weiteren Tagen`)
  if (geschafftText) lines.push(geschafftText)

  const title = `Deine Woche: ${n === 1 ? '1 Sache steht' : `${n} Dinge stehen`} an`
  const urls = new Set([...offen, ...woche].map((r) => r.url || '/'))
  return { title, body: lines.join('\n'), badge: offen.length, tag, url: urls.size === 1 ? [...urls][0] : '/plan' }
}

// ---------- Eingaben prüfen ----------

const ID_RE = /^[a-z0-9]{16,64}$/

class BadRequest extends Error {}

function cleanReminders(input: unknown): Reminder[] {
  if (!Array.isArray(input)) return []
  return input.slice(0, 200).flatMap((r) => {
    if (!r || typeof r.title !== 'string' || typeof r.due !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.due)) return []
    const datum = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined)
    const text = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : undefined)
    const url = typeof r.url === 'string' && /^\/[\w\-/?=&%.]{0,199}$/.test(r.url) ? r.url : undefined
    const art = r.art === 'ausweis' || r.art === 'vertrag' ? r.art : undefined
    const uhr = typeof r.uhr === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.uhr) ? r.uhr : undefined
    return [{ title: r.title.slice(0, 140), due: r.due, project: text(r.project, 80), url, ...(uhr ? { uhr } : {}), ...(art && datum(r.am) ? { art, am: datum(r.am), name: text(r.name, 100) } : {}) }]
  })
}

function cleanSettings(body: Record<string, unknown>) {
  const times = Number(body.times)
  const tz = typeof body.tz === 'string' ? body.tz : 'Europe/Berlin'
  try { new Intl.DateTimeFormat('de-DE', { timeZone: tz }) } catch { throw new BadRequest('Unbekannte Zeitzone.') }
  if (!FREQ.has(times)) throw new BadRequest('Ungültige Häufigkeit.')
  const erledigtAm = Array.isArray(body.erledigtAm)
    ? body.erledigtAm.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 200)
    : undefined
  return { times: 1 as Frequency, tz, hour: undefined, weekly: true, ...(erledigtAm ? { erledigtAm } : {}) }
}

function deviceKey(body: Record<string, unknown>) {
  if (typeof body.deviceId !== 'string' || !ID_RE.test(body.deviceId)) throw new BadRequest('Ungültige Geräte-ID.')
  return DEVICE_PREFIX + body.deviceId
}

// ---------- HTTP-Schnittstelle: /api/push/{key|subscribe|sync|unsubscribe|test} ----------

export async function handlePush(request: Request, kv: KV, makeSender: (v: Vapid) => Sender, supabase: SupabaseEnv = {}): Promise<Response> {
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
  const action = new URL(request.url).pathname.split('/').filter(Boolean).pop()

  try {
    if (action === 'key' && request.method === 'GET') return json(200, { publicKey: (await getVapid(kv)).publicKey })
    if (request.method !== 'POST') return json(405, { error: 'Nur POST erlaubt.' })
    const auth = await verifyUser(request, supabase)
    if (!auth.ok) return auth.response

    const text = await request.text()
    if (text.length > 100_000) throw new BadRequest('Anfrage zu groß.')
    const body = JSON.parse(text || '{}') as Record<string, unknown>
    const key = deviceKey(body)

    if (action === 'subscribe') {
      const sub = body.subscription as PushSubscription | undefined
      if (!sub?.endpoint?.startsWith('https://') || !sub.keys?.p256dh || !sub.keys?.auth) throw new BadRequest('Ungültiges Abo.')
      const prev = await kv.get<Device>(key)
      const device: Device = {
        subscription: { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
        ...cleanSettings(body), reminders: cleanReminders(body.reminders),
        lastDigest: prev?.lastDigest, userId: auth.userId, updatedAt: new Date().toISOString(),
      }
      await kv.set(key, device)
      return json(200, { ok: true })
    }

    if (action === 'sync') {
      const device = await kv.get<Device>(key)
      if (!device) return json(404, { error: 'Gerät nicht angemeldet.' })
      if (device.userId && device.userId !== auth.userId) return json(403, { error: 'Dieses Gerät gehört zu einem anderen Konto.' })
      await kv.set(key, { ...device, ...cleanSettings(body), reminders: cleanReminders(body.reminders), updatedAt: new Date().toISOString() })
      return json(200, { ok: true })
    }

    if (action === 'unsubscribe') {
      const device = await kv.get<Device>(key)
      if (device?.userId && device.userId !== auth.userId) return json(403, { error: 'Dieses Gerät gehört zu einem anderen Konto.' })
      await kv.delete(key)
      return json(200, { ok: true })
    }

    if (action === 'test') {
      const device = await kv.get<Device>(key)
      if (!device) return json(404, { error: 'Gerät nicht angemeldet.' })
      if (device.userId && device.userId !== auth.userId) return json(403, { error: 'Dieses Gerät gehört zu einem anderen Konto.' })
      const send = makeSender(await getVapid(kv))
      const result = await send(device.subscription, {
        title: 'Livoja-Erinnerungen sind aktiv ✅',
        body: `So sieht es aus, wenn Livoja dich erinnert. Jeden Morgen um ${MORGEN} Uhr kommt eine Mitteilung, wenn etwas zu erledigen ist.`,
        badge: 0, tag: 'test',
      })
      if (result === 'gone') { await kv.delete(key); return json(410, { error: 'Benachrichtigungen sind auf diesem Gerät abgeschaltet.' }) }
      return json(200, { ok: true })
    }

    return json(404, { error: 'Unbekannte Aktion.' })
  } catch (err) {
    if (err instanceof BadRequest || err instanceof SyntaxError) return json(400, { error: err.message })
    console.error('Livoja Push-Fehler:', err)
    return json(500, { error: 'Interner Fehler beim Erinnerungsdienst.' })
  }
}

// ---------- Uhrzeit-Erinnerungen ----------

const minuten = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

/** Minuten von jetzt bis zur Uhrzeit der Notiz (auch über Mitternacht: Termin morgen um 0:30) */
export function minutenBis(r: Pick<Reminder, 'due' | 'uhr'>, date: string, zeit: string) {
  if (!r.uhr) return NaN
  const tage = r.due === date ? 0 : r.due === addDays(date, 1) ? 1 : NaN
  return tage * 1440 + minuten(r.uhr) - minuten(zeit)
}

/** Notizen mit Uhrzeit, deren Termin in der nächsten Stunde ist und die noch nicht verschickt wurden.
 *  Die Mitteilung kommt also eine Stunde vorher – wer kurzfristig notiert, bekommt sie sofort. */
export function uhrzeitFaellig(device: Pick<Device, 'reminders' | 'uhrGesendet'>, date: string, zeit: string) {
  return device.reminders.filter((r) => {
    const bis = minutenBis(r, date, zeit)
    return bis > 0 && bis <= 60 && !(device.uhrGesendet ?? []).includes(`${r.due}@${r.uhr}@${r.title}`)
  })
}

/** „In einer Stunde“ / „In 20 Minuten“ */
export function vorlaufText(bis: number) {
  return bis >= 50 ? 'In einer Stunde' : `In ${Math.max(1, Math.round(bis))} Minuten`
}

// ---------- Job (alle 15 Minuten) ----------

export async function runDigest(kv: KV, makeSender: (v: Vapid) => Sender, now = new Date()) {
  const send = makeSender(await getVapid(kv))
  const stats = { devices: 0, sent: 0, skipped: 0, removed: 0, failed: 0 }
  for (const key of await kv.keys()) {
    if (!key.startsWith(DEVICE_PREFIX)) continue
    stats.devices++
    const device = await kv.get<Device>(key)
    if (!device) continue
    const { date, hour, zeit, weekday } = localNow(device.tz, now)
    const slot = `${date}@${hour}`
    // Notizen mit Uhrzeit: eigene Mitteilung eine Stunde vorher (jede nur einmal)
    const faellig = uhrzeitFaellig(device, date, zeit)
    if (faellig.length) {
      const gesendet = [...(device.uhrGesendet ?? [])]
      let weg = false
      for (const r of faellig) {
        try {
          const bis = minutenBis(r, date, zeit)
          const result = await send(device.subscription, { title: r.title, body: `${vorlaufText(bis)}, um ${r.uhr} Uhr – tippe hier, um es abzuhaken.`, badge: 1, tag: `uhr-${r.due}-${r.uhr}-${r.title.slice(0, 40)}`, url: '/' })
          if (result === 'gone') { weg = true; break }
          stats.sent++
        } catch (err) { stats.failed++; console.error('Livoja: Uhrzeit-Erinnerung fehlgeschlagen', err) }
        gesendet.push(`${r.due}@${r.uhr}@${r.title}`)
      }
      if (weg) { await kv.delete(key); stats.removed++; continue }
      device.uhrGesendet = gesendet.filter((g) => g.slice(0, 10) >= addDays(date, -2)).slice(-100)
      await kv.set(key, device)
    }
    // Sonntags um 9 Uhr: Wochenüberblick statt der normalen Erinnerung
    if (weekday === 0 && hour === WEEKLY_HOUR && device.lastWeekly !== date) {
      try {
        const result = await send(device.subscription, buildWeekly(device.reminders, date, device.erledigtAm))
        if (result === 'gone') { await kv.delete(key); stats.removed++; continue }
        stats.sent++
        await kv.set(key, { ...device, lastWeekly: date, lastSlot: slot })
      } catch (err) {
        stats.failed++
        console.error('Livoja: Wochenüberblick fehlgeschlagen', err)
      }
      continue
    }
    // Nur zu den geplanten Uhrzeiten senden, jede höchstens einmal.
    if (!slotsOf(device).includes(hour) || device.lastSlot === slot) { stats.skipped++; continue }
    const payload = buildDigest(device.reminders, date, device.lastDigest !== date)
    try {
      if (payload) {
        const result = await send(device.subscription, payload)
        if (result === 'gone') { await kv.delete(key); stats.removed++; continue }
        stats.sent++
      } else stats.skipped++
      await kv.set(key, { ...device, lastSlot: slot, ...(payload ? { lastDigest: date } : {}) })
    } catch (err) {
      stats.failed++
      console.error('Livoja: Zusammenfassung fehlgeschlagen', err)
    }
  }
  return stats
}
