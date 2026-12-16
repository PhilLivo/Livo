// Geplante Netlify Function: läuft alle 15 Minuten – Morgen-Erinnerung um 9 Uhr und Notizen mit Uhrzeit.
import { runDigest, webPushSender } from '../../server/push-core'
import { netlifyKV, pushSubject } from '../../server/netlify-kv'

export default async () => {
  const stats = await runDigest(netlifyKV(), (v) => webPushSender(v, pushSubject()))
  console.log('Livoja Erinnerungen:', JSON.stringify(stats))
}

export const config = { schedule: '*/15 * * * *' }
