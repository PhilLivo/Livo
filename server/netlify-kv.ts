// Netlify Blobs als Speicher für die Erinnerungen
import { getStore } from '@netlify/blobs'
import type { KV } from './push-core'

export function netlifyKV(): KV {
  const store = getStore({ name: 'livo-push', consistency: 'strong' })
  return {
    get: async <T,>(key: string) => (await store.get(key, { type: 'json' })) as T | null,
    set: async (key, value) => { await store.setJSON(key, value) },
    delete: async (key) => { await store.delete(key) },
    keys: async () => (await store.list()).blobs.map((b) => b.key),
  }
}

// Absender-Adresse für den Push-Dienst (Pflichtangabe); Netlify setzt URL automatisch.
export const pushSubject = () => process.env.URL ?? 'https://remarkable-llama-0e4920.netlify.app'
