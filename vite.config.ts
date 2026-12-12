import type { IncomingMessage, ServerResponse } from 'node:http'

import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite'

/**
 * Serves the Vercel functions in api/ from the Vite dev server, so
 * `npm run dev` runs the whole app locally without the Vercel CLI.
 * In production Vercel serves api/ itself and this plugin does nothing.
 */
function vercelApiInDev(): Plugin {
  const routes: Record<string, string> = {
    '/api/health': '/api/health.ts',
    '/api/translate': '/api/translate.ts',
    '/api/tts': '/api/tts.ts',
    '/api/avatar/restructure': '/api/avatar/restructure.ts',
  }

  async function handle(server: ViteDevServer, req: IncomingMessage, res: ServerResponse) {
    const path = (req.url ?? '').split('?')[0]
    const file = routes[path]
    if (!file) return false

    const mod = (await server.ssrLoadModule(file)) as Record<
      string,
      ((r: Request) => Response | Promise<Response>) | undefined
    >
    const handler = mod[req.method ?? 'GET']
    if (!handler) {
      res.statusCode = 405
      res.end()
      return true
    }

    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk as Buffer)
    const body = chunks.length ? Buffer.concat(chunks) : undefined
    const request = new Request(`http://localhost${req.url}`, {
      method: req.method,
      headers: req.headers as Record<string, string>,
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
    })

    const response = await handler(request)
    res.statusCode = response.status
    response.headers.forEach((value, key) => res.setHeader(key, value))
    if (response.body) {
      const reader = response.body.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        res.write(value)
      }
    }
    res.end()
    return true
  }

  return {
    name: 'vercel-api-in-dev',
    configureServer(server) {
      // Vercel injects env vars into functions; locally, read GEMINI_* from .env.
      const env = loadEnv(server.config.mode, process.cwd(), 'GEMINI_')
      for (const [key, value] of Object.entries(env)) process.env[key] ??= value

      server.middlewares.use((req, res, next) => {
        handle(server, req, res)
          .then((handled) => {
            if (!handled) next()
          })
          .catch((e) => {
            console.error('[api]', e)
            res.statusCode = 500
            res.end(String(e))
          })
      })
    },
  }
}

export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), vercelApiInDev()],
  server: { port: 5173 },
  // MediaPipe and LiteRT.js ship prebuilt wasm loaders; excluding them from
  // dep optimisation stops Vite from rewriting their own worker loading.
  optimizeDeps: { exclude: ['@mediapipe/tasks-vision', '@litertjs/core'] },
})
