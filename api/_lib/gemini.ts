/**
 * Minimal Gemini API client for the Vercel functions.
 *
 * Keys come from GEMINI_API_KEY (and optionally GEMINI_API_KEY_2/_3). They are
 * read on the server only and never reach the browser. When a key hits a 429
 * the next key is tried, which is what kept the Android build usable on the
 * free tier.
 */

export const TEXT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.6-flash']
export const JUDGE_MODEL = 'gemini-3.6-flash'
export const GRAMMAR_MODELS = ['gemini-3.6-flash', 'gemini-3.5-flash-lite']
export const TTS_MODELS = ['gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts']

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'

export function apiKeys(): string[] {
  return [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_2, process.env.GEMINI_API_KEY_3]
    .map((k) => k?.trim())
    .filter((k): k is string => Boolean(k))
}

export function isConfigured(): boolean {
  return apiKeys().length > 0
}

interface GeminiPart {
  text?: string
  inlineData?: { mimeType: string; data: string }
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: GeminiPart[] }; finishReason?: string }>
}

/** Spreads load: each request starts on a different key. */
let keyCursor = 0

export async function callGemini(
  model: string,
  body: Record<string, unknown>,
  timeoutMs = 25_000,
): Promise<GeminiResponse> {
  const keys = apiKeys()
  if (keys.length === 0) throw new Error('GEMINI_API_KEY is not set on the server')

  let lastError: unknown = null
  const start = keyCursor++ % keys.length
  for (let i = 0; i < keys.length; i++) {
    const key = keys[(start + i) % keys.length]
    try {
      const res = await fetch(`${ENDPOINT}/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`${model}: HTTP ${res.status}`)
        continue
      }
      if (!res.ok) {
        const detail = (await res.text()).slice(0, 200)
        throw new Error(`${model}: HTTP ${res.status} ${detail}`)
      }
      return (await res.json()) as GeminiResponse
    } catch (e) {
      lastError = e
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError))
}

/** One system + user turn, JSON out. Returns the raw text of the reply. */
export async function generateJson(
  model: string,
  system: string,
  user: string,
  timeoutMs?: number,
): Promise<string> {
  const reply = await callGemini(
    model,
    {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
    },
    timeoutMs,
  )
  const text = reply.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
  if (!text.trim()) throw new Error(`${model}: empty reply`)
  return text
}

/** Pulls the first {...} object out of a reply, tolerating stray prose or fences. */
export function parseObject<T>(text: string): T {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('reply had no JSON object')
  return JSON.parse(text.slice(start, end + 1)) as T
}

export function shortName(model: string): string {
  return model
    .replace(/^gemini-/, 'Gemini ')
    .replace(/-flash-lite/, ' Flash-Lite')
    .replace(/-flash/, ' Flash')
    .replace(/-preview.*$/, '')
}
