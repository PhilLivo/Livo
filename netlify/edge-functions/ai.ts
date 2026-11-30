// Netlify Edge Function: stellt den KI-Server unter /api/ai bereit.
// Den Schlüssel trägst du in Netlify unter „Site configuration → Environment variables“
// als ANTHROPIC_API_KEY ein. Er gelangt nie in die App.
import { handleAi } from '../../server/ai-core.ts'

declare const Netlify: { env: { get(name: string): string | undefined } }

export default (request: Request) =>
  handleAi(request, {
    apiKey: Netlify.env.get('ANTHROPIC_API_KEY'),
    baseURL: Netlify.env.get('ANTHROPIC_BASE_URL'),
  })

export const config = { path: '/api/ai' }
