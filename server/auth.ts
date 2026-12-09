/**
 * Prüft auf dem Server, ob eine Anfrage von einer angemeldeten Person kommt (Supabase).
 * Ist Supabase nicht eingerichtet, ist die Prüfung aus (Fristo läuft dann ohne Konten).
 */
export interface SupabaseEnv { url?: string; anonKey?: string }

/** Entfernt versehentlich mitkopierte Pfade wie /rest/v1/ und Leerzeichen. */
export function normalizeSupabaseUrl(url?: string) {
  return url?.trim().replace(/\/(rest|auth|storage|functions)\/v1\/?.*$/i, '').replace(/\/+$/, '') || undefined
}

export type AuthResult = { ok: true; userId: string | null; token: string | null; email?: string } | { ok: false; response: Response }

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

export async function verifyUser(request: Request, rawEnv: SupabaseEnv): Promise<AuthResult> {
  const env = { url: normalizeSupabaseUrl(rawEnv.url), anonKey: rawEnv.anonKey?.trim() }
  if (!env.url || !env.anonKey) return { ok: true, userId: null, token: null }
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) return { ok: false, response: json(401, { error: 'Bitte melde dich an.' }) }
  try {
    const res = await fetch(`${env.url}/auth/v1/user`, { headers: { apikey: env.anonKey, authorization: `Bearer ${token}` } })
    if (!res.ok) return { ok: false, response: json(401, { error: 'Deine Anmeldung ist abgelaufen. Bitte melde dich erneut an.' }) }
    const user = (await res.json()) as { id?: string; email?: string }
    if (!user.id) return { ok: false, response: json(401, { error: 'Bitte melde dich an.' }) }
    return { ok: true, userId: user.id, token, email: user.email }
  } catch (err) {
    console.error('Fristo: Anmeldeprüfung fehlgeschlagen', err)
    return { ok: false, response: json(503, { error: 'Die Anmeldung kann gerade nicht geprüft werden. Bitte versuche es gleich noch einmal.' }) }
  }
}

/** Zählt eine KI-Anfrage für heute. Gibt den neuen Stand zurück oder null, wenn das Zählen nicht klappt. */
export async function bumpAiUsage(rawEnv: SupabaseEnv, token: string): Promise<number | null> {
  const env = { url: normalizeSupabaseUrl(rawEnv.url), anonKey: rawEnv.anonKey?.trim() }
  try {
    const res = await fetch(`${env.url}/rest/v1/rpc/bump_ai_usage`, {
      method: 'POST',
      headers: { apikey: env.anonKey!, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: '{}',
    })
    if (!res.ok) { console.error('Fristo: KI-Zähler', res.status, await res.text()); return null }
    return Number(await res.json())
  } catch (err) {
    console.error('Fristo: KI-Zähler nicht erreichbar', err)
    return null
  }
}

export interface AiUse { allowed: boolean; reason?: 'daily' | 'plus' | 'limit'; tier?: string }

/** Prüft und zählt eine KI-Anfrage nach Abo (Update 5). null = Funktion fehlt noch → alter Zähler. */
export async function aiUse(rawEnv: SupabaseEnv, token: string, kind: string): Promise<AiUse | null> {
  const env = { url: normalizeSupabaseUrl(rawEnv.url), anonKey: rawEnv.anonKey?.trim() }
  try {
    const res = await fetch(`${env.url}/rest/v1/rpc/ai_use`, {
      method: 'POST',
      headers: { apikey: env.anonKey!, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_kind: kind }),
    })
    if (res.status === 404) return null
    if (!res.ok) { console.error('Fristo: ai_use', res.status, await res.text()); return null }
    return (await res.json()) as AiUse
  } catch (err) {
    console.error('Fristo: ai_use nicht erreichbar', err)
    return null
  }
}
