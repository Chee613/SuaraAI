/**
 * POST /api/tts — speaks a sentence with Gemini TTS, in the emotion the signer
 * showed (urgent and frightened, calm, sad...). Returns audio/wav.
 *
 * Gemini returns raw 16-bit PCM at 24 kHz; a 44-byte WAV header is added so a
 * browser <audio> element can play it. Any failure returns an error status and
 * the browser falls back to its own speech engine.
 */

import { callGemini, isConfigured, TTS_MODELS } from './_lib/gemini.js'

const LANGUAGE_NAMES: Record<string, string> = {
  ms: 'Malay (Bahasa Melayu, Malaysian accent)',
  en: 'English (Malaysian English accent)',
  zh: 'Mandarin Chinese',
  ta: 'Tamil',
}

const DEFAULT_STYLE = 'Say this in a calm, clear, matter-of-fact voice.'

function wavFromPcm(pcm: Uint8Array, sampleRate = 24_000): Uint8Array {
  const header = new DataView(new ArrayBuffer(44))
  const write = (offset: number, text: string) =>
    [...text].forEach((c, i) => header.setUint8(offset + i, c.charCodeAt(0)))
  write(0, 'RIFF')
  header.setUint32(4, 36 + pcm.length, true)
  write(8, 'WAVE')
  write(12, 'fmt ')
  header.setUint32(16, 16, true)
  header.setUint16(20, 1, true) // PCM
  header.setUint16(22, 1, true) // mono
  header.setUint32(24, sampleRate, true)
  header.setUint32(28, sampleRate * 2, true)
  header.setUint16(32, 2, true)
  header.setUint16(34, 16, true)
  write(36, 'data')
  header.setUint32(40, pcm.length, true)

  const out = new Uint8Array(44 + pcm.length)
  out.set(new Uint8Array(header.buffer), 0)
  out.set(pcm, 44)
  return out
}

export async function POST(request: Request): Promise<Response> {
  let text = ''
  let language = 'ms'
  let style = DEFAULT_STYLE
  try {
    const body = (await request.json()) as { text?: unknown; language?: unknown; style?: unknown }
    text = typeof body.text === 'string' ? body.text.trim().slice(0, 300) : ''
    if (typeof body.language === 'string' && body.language in LANGUAGE_NAMES) language = body.language
    if (typeof body.style === 'string' && body.style.trim()) style = body.style.trim().slice(0, 200)
  } catch {
    return Response.json({ error: 'invalid JSON' }, { status: 400 })
  }
  if (!text) return Response.json({ error: 'empty text' }, { status: 400 })
  if (!isConfigured()) return Response.json({ error: 'Gemini is not configured' }, { status: 503 })

  // The instruction is obeyed, not read aloud; a bare word without one makes
  // the TTS model refuse (see kotoSay tools/GEMINI_TTS_FINDINGS.md).
  const prompt = `Speak the following in ${LANGUAGE_NAMES[language]}. ${style.replace(/[.:]+$/, '')}: ${text}`

  let lastError = ''
  for (const model of TTS_MODELS) {
    try {
      const reply = await callGemini(
        model,
        {
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          },
        },
        15_000,
      )
      const data = reply.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data
      if (!data) throw new Error(`${model}: no audio in reply`)
      const wav = wavFromPcm(Uint8Array.from(Buffer.from(data, 'base64')))
      return new Response(new Blob([wav.buffer as ArrayBuffer]), {
        headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store', 'X-Model': model },
      })
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e)
      console.warn('[tts]', lastError)
    }
  }
  return Response.json({ error: lastError || 'Gemini TTS failed' }, { status: 502 })
}
