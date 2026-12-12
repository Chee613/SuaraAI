/**
 * Runs the BIM sign classifier in the browser with LiteRT.js.
 *
 * The model is the same Flex-free FP16 export the Android app ships
 * (bim_lstm_v312_fp16.tflite): (1, 30, 780) float32 in, (1, 98) softmax out.
 * Running it here means no video, landmarks or features ever leave the device,
 * and the site needs no inference server, so it can be hosted statically.
 *
 * The class keeps the shape of the old WebSocket client (connect / predict /
 * close) so SignPredictor did not have to change.
 */

import { loadAndCompile, loadLiteRt, Tensor, type CompiledModel } from '@litertjs/core'

import { FINAL_FEATURES, SEQUENCE_LENGTH } from './frameNormalizer'

export interface Prediction {
  label: string
  confidence: number
  isConfident: boolean
}

export type ConnectionState = 'connecting' | 'open' | 'closed' | 'error'

const WINDOW_FLOATS = SEQUENCE_LENGTH * FINAL_FEATURES
/** Matches SignPredictor.kt. */
const CONFIDENCE_THRESHOLD = 0.6

const BASE = import.meta.env.BASE_URL
const MODEL_URL = `${BASE}models/bim_lstm_v312_fp16_b1.tflite`
const WASM_DIR = `${BASE}litert/`

let runtimePromise: Promise<void> | null = null

/** LiteRT.js may only be initialised once per page. */
function ensureRuntime(): Promise<void> {
  runtimePromise ??= loadLiteRt(WASM_DIR).then(() => undefined)
  return runtimePromise
}

export class PredictClient {
  private model: CompiledModel | null = null
  private loading: Promise<void> | null = null
  private labels: string[] = []
  private busy = false
  /** Last load failure, shown in the UI so a broken setup is diagnosable. */
  error = ''
  /** Milliseconds the last inference took. */
  lastLatencyMs = 0

  constructor(private onStateChange: (state: ConnectionState) => void = () => {}) {}

  setLabels(labels: string[]): void {
    this.labels = labels
  }

  connect(): Promise<void> {
    if (this.model) return Promise.resolve()
    this.loading ??= this.load()
    return this.loading
  }

  private async load(): Promise<void> {
    this.onStateChange('connecting')
    try {
      await ensureRuntime()
      this.model = await loadAndCompile(MODEL_URL, { accelerator: 'wasm' })
      this.error = ''
      this.onStateChange('open')
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e)
      console.error('[predict] LiteRT.js failed to load the sign model', e)
      this.loading = null
      this.onStateChange('error')
    }
  }

  get isOpen(): boolean {
    return this.model !== null
  }

  /**
   * Classifies one 30 x 780 window. Resolves to null while the model is still
   * loading, so a caller can treat that as "no prediction this window".
   */
  async predict(features: Float32Array): Promise<Prediction | null> {
    if (!this.model || this.busy || this.labels.length === 0) return null
    if (features.length !== WINDOW_FLOATS) {
      throw new Error(`expected ${WINDOW_FLOATS} floats, got ${features.length}`)
    }

    this.busy = true
    const input = new Tensor(features, [1, SEQUENCE_LENGTH, FINAL_FEATURES])
    try {
      const started = performance.now()
      const outputs = await this.model.run([input])
      const scores = outputs[0].toTypedArray() as Float32Array
      for (const t of outputs) t.delete()
      this.lastLatencyMs = performance.now() - started

      let best = 0
      for (let i = 1; i < scores.length; i++) if (scores[i] > scores[best]) best = i
      const confidence = scores[best]
      return {
        label: this.labels[best] ?? `#${best}`,
        confidence,
        isConfident: confidence >= CONFIDENCE_THRESHOLD,
      }
    } finally {
      input.delete()
      this.busy = false
    }
  }

  close(): void {
    // The compiled model is kept for the life of the tab; re-opening the camera
    // should not pay the compile cost again.
  }
}
