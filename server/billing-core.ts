/**
 * Fristo Bezahlung (Stripe) für Fristo Plus.
 *
 * - /api/billing/config    → ist die Bezahlung eingerichtet?
 * - /api/billing/checkout  → Bezahlseite von Stripe öffnen (angemeldet)
 * - /api/billing/portal    → Abo verwalten oder kündigen (angemeldet)
 * - /api/billing/webhook   → Stripe meldet Zahlungen; Fristo trägt das Abo im Konto ein
 *
 * Geheime Werte stehen nur in Netlify (Environment variables), nie im Code:
 *   STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, LIVO_BILLING_SECRET
 * Fristo nutzt keinen Supabase-Admin-Schlüssel: Das Abo wird über die Funktion
 * billing_apply eingetragen, die nur mit LIVO_BILLING_SECRET funktioniert (Update 7).
 */
import { normalizeSupabaseUrl, verifyUser, type SupabaseEnv } from './auth'

export interface BillingEnv extends SupabaseEnv {
  stripeKey?: string
  webhookSecret?: string
  billingSecret?: string
}

/** Preise in Cent – gleich wie in der App (src/data/plan.tsx) */
export const PRICES_CENT = { month: 499, year: 3999 } as const

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

const enabled = (env: BillingEnv) => !!(env.stripeKey && env.webhookSecret && env.billingSecret && env.url && env.anonKey)

/** Stripe-API mit Formular-Daten (so erwartet Stripe es) */
async function stripe<T>(env: BillingEnv, method: 'GET' | 'POST', path: string, params?: Record<string, string>): Promise<T> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { authorization: `Bearer ${env.stripeKey}`, 'content-type': 'application/x-www-form-urlencoded', 'stripe-version': '2024-06-20' },
    body: params ? new URLSearchParams(params).toString() : undefined,
  })
  const data = (await res.json()) as T & { error?: { message?: string } }
  if (!res.ok) throw new Error(`Stripe ${res.status}: ${data.error?.message ?? 'Fehler'}`)
  return data
}

async function supabaseRpc<T>(env: BillingEnv, fn: string, args: object, token?: string): Promise<T> {
  const url = normalizeSupabaseUrl(env.url)
  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: env.anonKey!.trim(), authorization: `Bearer ${token ?? env.anonKey!.trim()}`, 'content-type': 'application/json' },
    body: JSON.stringify(args),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`Supabase ${fn} ${res.status}: ${text.slice(0, 200)}`)
  return (text ? JSON.parse(text) : null) as T
}

// ---------- Stripe-Signatur prüfen ----------

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

export async function verifyStripeSignature(payload: string, header: string | null, secret: string, nowSec = Math.floor(Date.now() / 1000)) {
  if (!header) return false
  const parts = header.split(',').map((p) => p.split('=') as [string, string])
  const t = parts.find(([k]) => k === 't')?.[1]
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v)
  if (!t || !sigs.length || Math.abs(nowSec - Number(t)) > 300) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const expected = hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${payload}`)))
  // Vergleich ohne Zeitverrat
  return sigs.some((s) => s.length === expected.length && [...s].reduce((d, c, i) => d | (c.charCodeAt(0) ^ expected.charCodeAt(i)), 0) === 0)
}

// ---------- Abo aus Stripe ins Konto übernehmen ----------

interface StripeSub {
  id: string; status: string; customer: string
  metadata?: Record<string, string>
  current_period_end?: number
  items?: { data?: { current_period_end?: number }[] }
}

/** Was im Konto stehen soll: Plus bis Ende des bezahlten Zeitraums (+3 Tage Puffer) oder Free */
export function tierFromSub(sub: StripeSub): { tier: 'free' | 'plus' | 'familie'; until: string | null } {
  const end = sub.items?.data?.[0]?.current_period_end ?? sub.current_period_end
  const tier = sub.metadata?.tier === 'familie' ? 'familie' : 'plus'
  if (['active', 'trialing', 'past_due'].includes(sub.status) && end) return { tier, until: new Date((end + 3 * 86400) * 1000).toISOString() }
  return { tier: 'free', until: null }
}

async function applySub(env: BillingEnv, subId: string) {
  const sub = await stripe<StripeSub>(env, 'GET', `subscriptions/${encodeURIComponent(subId)}`)
  const userId = sub.metadata?.user_id
  if (!userId) { console.warn('Fristo: Stripe-Abo ohne Fristo-Konto', sub.id); return }
  if (sub.status === 'incomplete') return // Zahlung läuft noch
  const { tier, until } = tierFromSub(sub)
  try {
    await supabaseRpc(env, 'billing_apply', {
      p_secret: env.billingSecret, p_user: userId, p_tier: tier, p_until: until, p_customer: sub.customer, p_subscription: sub.id,
    })
  } catch (err) {
    // Konto wurde inzwischen gelöscht: nichts mehr einzutragen (sonst wiederholt Stripe die Meldung tagelang)
    if (String(err).includes('unknown_user')) { console.warn('Fristo: Stripe-Abo für gelöschtes Konto', sub.id); return }
    throw err
  }
}

// ---------- HTTP-Schnittstelle ----------

export async function handleBilling(request: Request, env: BillingEnv): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/^.*\/api\/billing\/?/, '')
  try {
    if (path === 'config') return json(200, { enabled: enabled(env), prices: PRICES_CENT })
    if (request.method !== 'POST') return json(405, { error: 'Nur POST.' })
    if (!enabled(env)) return json(503, { error: 'Die Bezahlung ist noch nicht eingerichtet.' })

    if (path === 'webhook') {
      const body = await request.text()
      if (!(await verifyStripeSignature(body, request.headers.get('stripe-signature'), env.webhookSecret!))) return json(400, { error: 'Ungültige Signatur.' })
      const event = JSON.parse(body) as { type: string; data: { object: { id: string; subscription?: string; object: string } } }
      const o = event.data.object
      if (event.type === 'checkout.session.completed' && o.subscription) await applySub(env, o.subscription)
      else if (event.type.startsWith('customer.subscription.')) await applySub(env, o.id)
      else if (event.type === 'invoice.paid' && o.subscription) await applySub(env, o.subscription)
      return json(200, { received: true })
    }

    const auth = await verifyUser(request, env)
    if (!auth.ok) return auth.response
    if (!auth.userId || !auth.token) return json(401, { error: 'Bitte melde dich an.' })
    const origin = new URL(request.url).origin
    const mine = await supabaseRpc<{ customer: string | null; stripe: boolean } | null>(env, 'my_billing', {}, auth.token)

    if (path === 'checkout') {
      const input = (await request.json().catch(() => ({}))) as { interval?: string }
      const interval = input.interval === 'month' ? 'month' : 'year'
      if (mine?.stripe) return json(409, { error: 'Du hast Fristo Plus schon gebucht. Unter „Abo verwalten“ kannst du es ändern.' })
      const back = (q: string) => `${origin}/?ziel=${encodeURIComponent(`/einstellungen/abo?${q}`)}`
      const params: Record<string, string> = {
        mode: 'subscription',
        locale: 'de',
        client_reference_id: auth.userId,
        'line_items[0][quantity]': '1',
        'line_items[0][price_data][currency]': 'eur',
        'line_items[0][price_data][unit_amount]': String(PRICES_CENT[interval]),
        'line_items[0][price_data][tax_behavior]': 'inclusive',
        'line_items[0][price_data][recurring][interval]': interval,
        'line_items[0][price_data][product_data][name]': 'Fristo Plus',
        'metadata[user_id]': auth.userId,
        'metadata[tier]': 'plus',
        'subscription_data[metadata][user_id]': auth.userId,
        'subscription_data[metadata][tier]': 'plus',
        allow_promotion_codes: 'true',
        success_url: back('bezahlt=1'),
        cancel_url: back('abgebrochen=1'),
      }
      if (mine?.customer) params.customer = mine.customer
      else if (auth.email) params.customer_email = auth.email
      const session = await stripe<{ url: string }>(env, 'POST', 'checkout/sessions', params)
      return json(200, { url: session.url })
    }

    if (path === 'portal') {
      if (!mine?.customer) return json(404, { error: 'Zu deinem Konto gibt es noch keine Zahlung.' })
      const session = await stripe<{ url: string }>(env, 'POST', 'billing_portal/sessions', {
        customer: mine.customer, locale: 'de', return_url: `${origin}/?ziel=${encodeURIComponent('/einstellungen/abo')}`,
      })
      return json(200, { url: session.url })
    }
    return json(404, { error: 'Unbekannt.' })
  } catch (err) {
    console.error('Fristo Bezahlung:', err)
    return json(500, { error: 'Die Bezahlung ist gerade nicht erreichbar. Bitte versuche es später noch einmal.' })
  }
}
