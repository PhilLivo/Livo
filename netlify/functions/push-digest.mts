// Geplante Netlify Function: läuft stündlich und verschickt fällige Tageszusammenfassungen.
import { runDigest, webPushSender } from '../../server/push-core'
import { netlifyKV, pushSubject } from '../../server/netlify-kv'

export default async () => {
  const stats = await runDigest(netlifyKV(), (v) => webPushSender(v, pushSubject()))
  console.log('Fristo Erinnerungen:', JSON.stringify(stats))
}

export const config = { schedule: '@hourly' }
