/**
 * Erinnerungen per Push-Benachrichtigung.
 * Auf dem iPhone geht das nur, wenn Livoja über „Zum Home-Bildschirm“ installiert ist (ab iOS 16.4).
 */
import type { Project, Task } from './data/store'
import { addDays, todayISO } from './data/templates'
import { alltagReminders } from './data/alltag'
import { authHeaders } from './data/cloud'

const KEY = 'livo-push-v1'

export type Frequency = 2 | 5 | 7
export const FREQUENCIES: { times: Frequency; label: string; hours: string }[] = [
  { times: 2, label: '2× am Tag', hours: '8 und 18 Uhr' },
  { times: 5, label: '5× am Tag', hours: '8, 11, 14, 17 und 20 Uhr' },
  { times: 7, label: '7× am Tag', hours: 'alle 2 Stunden von 8 bis 20 Uhr' },
]
export interface PushSettings { enabled: boolean; times: Frequency; deviceId: string; weekly?: boolean }

export function loadPushSettings(): PushSettings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as PushSettings | null
    if (s?.deviceId) return { ...s, times: ([2, 5, 7] as number[]).includes(s.times) ? s.times : 2 }
  } catch { /* nicht verfügbar */ }
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  return { enabled: false, times: 2, deviceId: id }
}

export function savePushSettings(s: PushSettings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* egal */ }
}

export type PushSupport = 'ok' | 'install' | 'unsupported' | 'denied'

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export function pushSupport(): PushSupport {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  if (ios && !isStandalone()) return 'install' // iOS erlaubt Push nur für installierte Web-Apps
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  return 'ok'
}

/** Nur offene Aufgaben mit Frist bis in 7 Tagen (inkl. überfälliger) gehen an den Erinnerungsdienst. */
/** myId: nur Aufgaben ohne Zuständigkeit oder mit mir als zuständiger Person */
export function remindersFrom(tasks: Task[], projects: Project[], myId?: string) {
  const limit = addDays(todayISO(), 7)
  return tasks
    .filter((t) => t.status !== 'erledigt' && t.due && t.due <= limit && (!t.assignee || !myId || t.assignee === myId))
    .sort((a, b) => a.due!.localeCompare(b.due!))
    .slice(0, 100)
    .map((t) => ({ title: t.title, due: t.due!, project: projects.find((p) => p.id === t.projectId)?.title as string | undefined, url: t.projectId ? `/projekt/${t.projectId}` : '/plan' } as ReturnType<typeof alltagReminders>[number]))
    .concat(alltagReminders(limit))
    .sort((a, b) => a.due.localeCompare(b.due))
}

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin'

async function post(path: string, body: object) {
  let res: Response
  try {
    res = await fetch(`./api/push/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify(body) })
  } catch { throw new Error('Keine Internetverbindung.') }
  if (res.status === 404 && path !== 'sync' && path !== 'test') throw new Error('Der Erinnerungsdienst ist noch nicht eingerichtet.')
  return res
}

function base64ToBytes(b64: string) {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

/** Muss direkt nach einem Tipp aufgerufen werden (iOS verlangt das für die Erlaubnis-Abfrage). */
export async function enablePush(settings: PushSettings, reminders: ReturnType<typeof remindersFrom>): Promise<PushSettings> {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error(permission === 'denied'
    ? 'Du hast Mitteilungen abgelehnt. Du kannst sie in den iPhone-Einstellungen unter „Mitteilungen → Livoja“ wieder erlauben.'
    : 'Ohne deine Erlaubnis kann Livoja keine Erinnerungen schicken.')

  const keyRes = await fetch('./api/push/key').catch(() => null)
  if (!keyRes?.ok) throw new Error('Der Erinnerungsdienst ist gerade nicht erreichbar.')
  const { publicKey } = (await keyRes.json()) as { publicKey: string }

  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(publicKey) })

  const res = await post('subscribe', { deviceId: settings.deviceId, subscription: sub.toJSON(), times: settings.times, weekly: settings.weekly !== false, tz: tz(), reminders, erledigtAm })
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'Anmeldung fehlgeschlagen.')
  const next = { ...settings, enabled: true }
  savePushSettings(next)
  return next
}

export async function disablePush(settings: PushSettings): Promise<PushSettings> {
  try {
    const reg = await navigator.serviceWorker.ready
    await (await reg.pushManager.getSubscription())?.unsubscribe()
  } catch { /* egal */ }
  await post('unsubscribe', { deviceId: settings.deviceId }).catch(() => null)
  const next = { ...settings, enabled: false }
  savePushSettings(next)
  return next
}

/** Fristen und Uhrzeit an den Dienst schicken. Meldet false, wenn das Gerät neu angemeldet werden muss. */
/** Tage, an denen zuletzt etwas erledigt wurde (für „Diese Woche geschafft“ im Wochenüberblick) */
let erledigtAm: string[] = []
export function setErledigtAm(tage: string[]) { erledigtAm = tage.slice(0, 200) }

export async function syncPush(settings: PushSettings, reminders: ReturnType<typeof remindersFrom>) {
  const res = await post('sync', { deviceId: settings.deviceId, times: settings.times, weekly: settings.weekly !== false, tz: tz(), reminders, erledigtAm })
  return res.status !== 404
}

export async function sendTestPush(settings: PushSettings) {
  const res = await post('test', { deviceId: settings.deviceId })
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'Test fehlgeschlagen.')
}

/** Zahl am App-Symbol (überfällig + heute fällig). */
export function updateAppBadge(tasks: Task[]) {
  const today = todayISO()
  const n = tasks.filter((t) => t.status !== 'erledigt' && t.due && t.due <= today).length
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
  if (!nav.setAppBadge || ('Notification' in window && Notification.permission !== 'granted')) return
  ;(n ? nav.setAppBadge(n) : nav.clearAppBadge?.())?.catch(() => {})
}
