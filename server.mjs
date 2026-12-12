/**
 * Production server for Google Cloud Run.
 *
 * Serves the built site from dist/ and the four Gemini API routes from
 * server-dist/api/ (the same handlers Vercel runs, bundled by esbuild).
 * No dependencies: only Node's own http, fs and Web Fetch classes.
 */

import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { dirname, extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = dirname(fileURLToPath(import.meta.url))
const DIST = join(ROOT, 'dist')
const PORT = Number(process.env.PORT) || 8080

const ROUTES = {
  '/api/health': 'health.js',
  '/api/translate': 'translate.js',
  '/api/tts': 'tts.js',
  '/api/avatar/restructure': 'avatar/restructure.js',
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.task': 'application/octet-stream',
  '.tflite': 'application/octet-stream',
  '.onnx': 'application/octet-stream',
}

const handlers = new Map()
function loadRoute(file) {
  if (!handlers.has(file)) {
    handlers.set(file, import(pathToFileURL(join(ROOT, 'server-dist', 'api', file)).href))
  }
  return handlers.get(file)
}

async function readBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return chunks.length ? Buffer.concat(chunks) : undefined
}

function toHeaders(raw) {
  const headers = new Headers()
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined) continue
    headers.set(key, Array.isArray(value) ? value.join(', ') : value)
  }
  return headers
}

async function handleApi(req, res, file) {
  const mod = await loadRoute(file)
  const handler = mod[req.method ?? 'GET']
  if (!handler) {
    res.writeHead(405).end()
    return
  }
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD'
  const request = new Request(`http://${req.headers.host ?? 'localhost'}${req.url}`, {
    method: req.method,
    headers: toHeaders(req.headers),
    body: hasBody ? await readBody(req) : undefined,
  })
  const response = await handler(request)
  res.writeHead(response.status, Object.fromEntries(response.headers))
  if (response.body) {
    // Written chunk by chunk so the translation stages stream to the browser.
    for await (const chunk of response.body) res.write(chunk)
  }
  res.end()
}

function cacheControl(path) {
  if (path.endsWith('index.html')) return 'no-cache'
  if (path.includes(`${sep}assets${sep}`)) return 'public, max-age=31536000, immutable'
  return 'public, max-age=604800'
}

async function handleStatic(req, res, pathname) {
  const relative = normalize(decodeURIComponent(pathname)).replace(/^[/\\]+/, '')
  let file = resolve(DIST, relative)
  if (file !== DIST && !file.startsWith(DIST + sep)) {
    res.writeHead(403).end()
    return
  }
  let info = await stat(file).catch(() => null)
  if (!info || info.isDirectory()) {
    // Single-page app: unknown paths get the app shell.
    file = join(DIST, 'index.html')
    info = await stat(file)
  }
  res.writeHead(200, {
    'Content-Type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': cacheControl(file),
  })
  if (req.method === 'HEAD') {
    res.end()
    return
  }
  createReadStream(file).pipe(res)
}

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost')
    const route = ROUTES[pathname]
    if (route) return await handleApi(req, res, route)
    if (pathname.startsWith('/api/')) return void res.writeHead(404).end()
    await handleStatic(req, res, pathname)
  } catch (e) {
    console.error('[server]', e)
    if (!res.headersSent) res.writeHead(500)
    res.end()
  }
}).listen(PORT, () => console.log(`SuaraAI listening on :${PORT}`))
