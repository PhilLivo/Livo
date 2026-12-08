import { defineConfig, loadEnv, type Plugin, type Connect } from 'vite'
import react from '@vitejs/plugin-react'
import { Readable } from 'node:stream'
import { handleAi } from './server/ai-core'
import { handlePush, webPushSender, type KV } from './server/push-core'

/** Lokaler Ersatz für Netlify Blobs (nur im Arbeitsspeicher). */
const memory = new Map<string, unknown>()
const memoryKV: KV = {
  get: async <T,>(k: string) => (memory.get(k) as T) ?? null,
  set: async (k, v) => { memory.set(k, v) },
  delete: async (k) => { memory.delete(k) },
  keys: async () => [...memory.keys()],
}

// Eindeutige Kennung pro Build. Die App vergleicht sie mit version.json auf dem Server.
const BUILD_ID = new Date().toISOString()

function versionFile(): Plugin {
  return {
    name: 'livo-version-file',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) })
    },
  }
}

/** Lokal (npm run dev / preview) dieselbe KI-Schnittstelle wie bei Netlify anbieten. */
function localAiApi(env: Record<string, string>): Plugin {
  const supabaseEnv = { url: env.VITE_SUPABASE_URL, anonKey: env.VITE_SUPABASE_ANON_KEY }
  const middleware: Connect.NextHandleFunction = async (req, res, next) => {
    if (!req.url?.startsWith('/api/ai') && !req.url?.startsWith('/api/push')) return next()
    const chunks: Buffer[] = []
    for await (const c of req) chunks.push(c as Buffer)
    const request = new Request(`http://localhost${req.url}`, {
      method: req.method, headers: req.headers as Record<string, string>,
      body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
    })
    const response = req.url.startsWith('/api/push')
      ? await handlePush(request, memoryKV, (v) => webPushSender(v, 'https://localhost'), supabaseEnv)
      : await handleAi(request, { apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL, supabase: supabaseEnv })
    res.statusCode = response.status
    response.headers.forEach((v, k) => res.setHeader(k, v))
    if (response.body) Readable.fromWeb(response.body as import('node:stream/web').ReadableStream).pipe(res)
    else res.end()
  }
  return {
    name: 'livo-local-ai',
    configureServer: (server) => { server.middlewares.use(middleware) },
    configurePreviewServer: (server) => { server.middlewares.use(middleware) },
  }
}

export default defineConfig(({ mode }) => {
  const env = { ...process.env, ...loadEnv(mode, process.cwd(), '') } as Record<string, string>
  return {
    plugins: [react(), versionFile(), localAiApi(env)],
    base: './',
    define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
    build: {
      rollupOptions: {
        output: {
          // React in ein eigenes Paket: ändert sich selten, bleibt nach Updates im Handy-Speicher
          manualChunks(id) {
            if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run)\//.test(id)) return 'react'
            if (/node_modules\/lucide-react\//.test(id)) return 'icons'
          },
        },
      },
    },
  }
})
