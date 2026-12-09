/**
 * /api/ics: gibt eine Kalenderdatei zurück, die komplett in der Adresse steckt.
 * Es wird nichts gespeichert. So öffnet das iPhone den Dialog „Alle hinzufügen“.
 */
import { inflateRawSync } from 'node:zlib'

const MAX = 60_000

export function handleIcs(request: Request): Response {
  const url = new URL(request.url)
  const d = url.searchParams.get('d') ?? ''
  if (!d || d.length > MAX) return new Response('Ungültiger Kalender-Link.', { status: 400 })
  let text: string
  try {
    const bytes = Buffer.from(d.replace(/-/g, '+').replace(/_/g, '/'), 'base64')
    text = (url.searchParams.get('z') === '1' ? inflateRawSync(bytes, { maxOutputLength: 500_000 }) : bytes).toString('utf8')
  } catch {
    return new Response('Ungültiger Kalender-Link.', { status: 400 })
  }
  if (!text.startsWith('BEGIN:VCALENDAR') || !text.trimEnd().endsWith('END:VCALENDAR')) return new Response('Ungültiger Kalender-Link.', { status: 400 })
  const name = (url.searchParams.get('n') ?? 'Fristo-Fristen').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 60) || 'Fristo-Fristen'
  return new Response(text, {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': `inline; filename="fristo-fristen.ics"; filename*=UTF-8''${encodeURIComponent(name)}.ics`,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}
