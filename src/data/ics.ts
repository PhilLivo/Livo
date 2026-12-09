/**
 * Fristen als Kalenderdatei (.ics) – ganztägige Termine mit Erinnerung am Vortag um 9 Uhr.
 */
import type { Project, Task } from './store'

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const day = (iso: string) => iso.replace(/-/g, '')
const nextDay = (iso: string) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10).replace(/-/g, '') }
/** Zeilen nach 73 Zeichen umbrechen (RFC 5545) */
const fold = (line: string) => line.length <= 73 ? line : line.match(/.{1,73}/g)!.join('\r\n ')

export function buildIcs(project: Project, tasks: Task[]): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const events = tasks.filter((t) => t.due && t.status !== 'erledigt').flatMap((t) => [
    'BEGIN:VEVENT',
    `UID:${t.id}@livo`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day(t.due!)}`,
    `DTEND;VALUE=DATE:${nextDay(t.due!)}`,
    `SUMMARY:${esc(t.title)}`,
    `DESCRIPTION:${esc([t.note, `Livoja – ${project.title}`].filter(Boolean).join('\n\n'))}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(t.title)}`, 'TRIGGER:-PT15H', 'END:VALARM',
    'END:VEVENT',
  ])
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Livoja//Fristen//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(`Livoja – ${project.title}`)}`, ...events, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** Link zur Kalenderdatei über den Livoja-Server (komprimiert in der Adresse, nichts wird gespeichert). */
export async function icsLink(ics: string, name: string): Promise<string> {
  const data = new TextEncoder().encode(ics)
  let packed = data, z = '0'
  if (typeof CompressionStream !== 'undefined') {
    const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    packed = new Uint8Array(await new Response(stream).arrayBuffer()); z = '1'
  }
  return `${location.origin}/api/ics?z=${z}&n=${encodeURIComponent(name)}&d=${b64url(packed)}`
}

/** Datei direkt herunterladen (Fallback, z. B. am Computer) */
export function downloadIcs(ics: string, name: string) {
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${name}.ics` })
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
