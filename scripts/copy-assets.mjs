/**
 * Copies the browser runtimes that ship inside npm packages into public/.
 *
 * Models, motion clips and the typeface are committed under public/ and
 * src/assets/, so the only things copied at build time are the two WebAssembly
 * runtimes: MediaPipe Tasks (hand + pose landmarks) and LiteRT.js (the BIM sign
 * classifier). Both are fetched by URL at runtime, so they live in public/.
 */

import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const modules = resolve(here, '../node_modules')

const jobs = [
  {
    label: 'mediapipe wasm',
    from: resolve(modules, '@mediapipe/tasks-vision/wasm'),
    to: resolve(here, '../public/wasm'),
  },
  {
    // Only the single-threaded builds: the threaded one needs cross-origin
    // isolation headers and the JSPI one is only for WebNN / mixed WebGPU.
    label: 'litert.js wasm',
    from: resolve(modules, '@litertjs/core/wasm'),
    to: resolve(here, '../public/litert'),
    filter: (src) =>
      !/litert_wasm_(threaded|jspi)_internal/.test(src),
  },
]

for (const job of jobs) {
  if (!existsSync(job.from)) {
    console.error(`[copy-assets] MISSING ${job.label}: ${job.from} — run "npm install" first`)
    process.exit(1)
  }
  rmSync(job.to, { recursive: true, force: true })
  mkdirSync(job.to, { recursive: true })
  cpSync(job.from, job.to, { recursive: true, filter: job.filter })
  console.log(`[copy-assets] ${job.label}`)
}
