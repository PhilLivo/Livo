// Netlify Function: /api/billing/* (Fristo Plus bezahlen über Stripe)
import { handleBilling } from '../../server/billing-core'

export default (request: Request) =>
  handleBilling(request, {
    url: process.env.VITE_SUPABASE_URL,
    anonKey: process.env.VITE_SUPABASE_ANON_KEY,
    stripeKey: process.env.STRIPE_SECRET_KEY,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
    billingSecret: process.env.LIVO_BILLING_SECRET,
  })

export const config = { path: '/api/billing/*' }
