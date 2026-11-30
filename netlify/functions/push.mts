// Netlify Function: /api/push/* (Anmelden, Abgleichen, Abmelden, Test)
import { handlePush, webPushSender } from '../../server/push-core'
import { netlifyKV, pushSubject } from '../../server/netlify-kv'

export default (request: Request) =>
  handlePush(request, netlifyKV(), (v) => webPushSender(v, pushSubject()), {
    url: process.env.VITE_SUPABASE_URL,
    anonKey: process.env.VITE_SUPABASE_ANON_KEY,
  })

export const config = { path: '/api/push/*' }
