import type { Profile, Project, Task } from './store'
import { todayISO } from './templates'
import { authHeaders } from './cloud'

/** Was die KI über deine Daten erfährt (nur das Nötigste, keine Fotos). */
export function buildContext(profile: Profile | null, projects: Project[], tasks: Task[]) {
  return {
    today: todayISO(),
    profile: profile ? { name: profile.name, city: profile.city } : undefined,
    projects: projects.map(({ id, title, type, date }) => ({ id, title, type, date })),
    tasks: tasks.map(({ title, due, status, projectId, note }) => ({ title, due, status, projectId, note })),
  }
}

export class AiError extends Error {
  notConfigured: boolean
  constructor(message: string, notConfigured = false) { super(message); this.notConfigured = notConfigured }
}

/**
 * Schickt eine Anfrage an den Livoja-KI-Server und liefert den Text Stück für Stück.
 * Gibt am Ende den vollständigen Text zurück.
 */
export async function askAi(body: object, onText?: (fullText: string) => void, signal?: AbortSignal): Promise<string> {
  let res: Response
  try {
    res = await fetch('./api/ai', {
      method: 'POST', headers: { 'content-type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify(body), signal,
    })
  } catch {
    throw new AiError('Keine Internetverbindung. Bitte versuche es erneut, wenn du online bist.')
  }

  if (res.status === 404) throw new AiError('Der KI-Server ist noch nicht eingerichtet.', true)
  if (res.status === 401) throw new AiError('Bitte melde dich erneut an (Profil → Abmelden → wieder anmelden).')
  if (!res.ok || !res.body) {
    let msg = 'Die KI ist gerade nicht erreichbar.'
    let grund: string | undefined
    try { const j = (await res.json()) as { error?: string; grund?: string }; msg = j.error ?? msg; grund = j.grund } catch { /* kein JSON */ }
    // Abo nötig: die App öffnet die Abo-Seite
    if (res.status === 402) window.dispatchEvent(new CustomEvent('livo-plan-required', { detail: grund }))
    throw new AiError(msg, res.status === 503)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let text = ''
  let done = false
  while (true) {
    const { value, done: end } = await reader.read()
    if (end) break
    buffer += decoder.decode(value, { stream: true })
    let nl: number
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim()
      buffer = buffer.slice(nl + 1)
      if (!line) continue
      const ev = JSON.parse(line) as { t: string; text?: string; message?: string }
      if (ev.t === 'delta' && ev.text) { text += ev.text; onText?.(text) }
      else if (ev.t === 'error') throw new AiError(ev.message ?? 'Unbekannter Fehler.')
      else if (ev.t === 'done') done = true
    }
  }
  if (!done) throw new AiError('Die Verbindung wurde unterbrochen. Bitte versuche es noch einmal.')
  return text
}

// ---------- Antworttypen ----------

export interface PlanResult {
  hinweis: string
  tasks: { title: string; note: string; kind: Task['kind']; due: string | null }[]
}

export interface DocumentResult {
  titel: string
  absender: string
  zusammenfassung: string
  wichtigePunkte: string[]
  fristen: { titel: string; datum: string | null; beschreibung: string }[]
  naechsteSchritte: string[]
  dringlichkeit: 'hoch' | 'mittel' | 'niedrig'
  // ab Dezember 2026 (ältere Dokumente haben diese Felder nicht)
  art?: 'bescheid' | 'rechnung' | 'mahnung' | 'vertrag' | 'kuendigung' | 'termin' | 'information' | 'sonstiges'
  aktenzeichen?: string
  briefdatum?: string | null
  widerspruch?: boolean
  amt?: string
  lebensbereich?: string
}

// ---------- Dateien für Uploads vorbereiten ----------

function readAsBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '')
    r.onerror = reject
    r.readAsDataURL(blob)
  })
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new AiError('Das Bild konnte nicht gelesen werden. Ist es ein JPG oder PNG?'))
    img.src = URL.createObjectURL(file)
  })
}

/** Fotos auf max. 1800 px verkleinern (spart Datenvolumen), PDFs unverändert. Dazu ein kleines Vorschaubild. */
export async function prepareFile(file: File): Promise<{ mediaType: string; data: string; thumb?: string; name: string }> {
  if (file.type === 'application/pdf') {
    if (file.size > 8 * 1024 * 1024) throw new AiError('Die PDF ist zu groß (max. 8 MB).')
    return { mediaType: 'application/pdf', data: await readAsBase64(file), name: file.name }
  }
  const img = await loadImage(file)
  const draw = (max: number, quality: number) => {
    const scale = Math.min(1, max / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * scale)
    c.height = Math.round(img.height * scale)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', quality)
  }
  const data = draw(1800, 0.85).split(',')[1]
  const thumb = draw(240, 0.7)
  URL.revokeObjectURL(img.src)
  return { mediaType: 'image/jpeg', data, thumb, name: file.name }
}

export interface CostsResult {
  hinweis: string
  items: { title: string; category: import('./store').ExpenseCategory; amount_eur: number; note: string }[]
}

// ---------- Ausweis oder Vertrag per Foto auslesen ----------

export interface AusweisScan { art: import('./alltag').AusweisArt; titel: string; ablauf: string | null; hinweis: string }
export interface VertragScan {
  art: import('./alltag').VertragArt; name: string; anbieter: string; kosten_eur: number | null
  turnus: 'monat' | 'jahr'; ende: string | null; frist_monate: number | null; nummer: string; hinweis: string
}

export interface AutoScan { art: 'ausweis' | 'vertrag' | 'brief'; ausweis: AusweisScan | null; vertrag: VertragScan | null; brief: DocumentResult | null }

/** Schickt ein Foto an die KI und liefert die erkannten Felder. Das Foto selbst wird nicht gespeichert. */
export async function scanFoto(what: 'ausweis', file: File): Promise<AusweisScan>
export async function scanFoto(what: 'vertrag', file: File): Promise<VertragScan>
export async function scanFoto(what: 'auto', file: File | File[], context?: ReturnType<typeof buildContext>): Promise<AutoScan & { thumb?: string; name: string }>
export async function scanFoto(what: 'ausweis' | 'vertrag' | 'auto', file: File | File[], context?: ReturnType<typeof buildContext>): Promise<AusweisScan | VertragScan | (AutoScan & { thumb?: string; name: string })> {
  // Mehrere Seiten (z. B. ein Brief mit 3 Blättern) gehen zusammen an die KI – das Vorschaubild kommt von Seite 1
  const seiten = await Promise.all((Array.isArray(file) ? file : [file]).slice(0, 4).map(prepareFile))
  const f = seiten[0]
  const text = await askAi({ action: 'scan', what, context: context ?? { today: todayISO() }, files: seiten.map((x) => ({ mediaType: x.mediaType, data: x.data })) })
  if (what === 'auto') {
    try { return { ...(JSON.parse(text) as AutoScan), thumb: f.thumb, name: f.name } } catch { throw new AiError('Das Foto konnte nicht ausgelesen werden. Bitte versuch es noch einmal.') }
  }
  try { return JSON.parse(text) } catch { throw new AiError('Das Foto konnte nicht ausgelesen werden. Bitte versuch es noch einmal.') }
}
