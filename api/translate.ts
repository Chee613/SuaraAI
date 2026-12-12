/**
 * POST /api/translate — sign glosses -> one sentence in BM, English, 中文, தமிழ்.
 *
 * Three Gemini models interpret the same glosses in parallel, then a Gemini
 * judge picks the most faithful candidate. Progress streams back as
 * newline-delimited JSON so the UI can show each interpreter as it answers.
 */

import {
  generateJson,
  isConfigured,
  JUDGE_MODEL,
  parseObject,
  shortName,
  TEXT_MODELS,
} from './_lib/gemini.js'
import {
  JUDGE_SYSTEM,
  judgeTurn,
  TRANSLATE_SYSTEM,
  translateTurn,
  type EmotionReading,
} from './_lib/prompts.js'

interface Translation {
  ms: string
  en: string
  zh: string
  ta: string
  emotion?: string | null
  style?: string | null
}

function normalise(raw: Partial<Translation>): Translation {
  const ms = String(raw.ms ?? '').trim()
  if (!ms) throw new Error('no Malay sentence in reply')
  return {
    ms,
    en: String(raw.en ?? ms).trim(),
    zh: String(raw.zh ?? ms).trim(),
    ta: String(raw.ta ?? ms).trim(),
    emotion: raw.emotion ? String(raw.emotion) : null,
    style: raw.style ? String(raw.style) : null,
  }
}

export async function POST(request: Request): Promise<Response> {
  let body: { words?: unknown; emotion?: EmotionReading | null }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'invalid JSON' }, { status: 400 })
  }

  const words = (Array.isArray(body.words) ? body.words : [])
    .filter((w): w is string => typeof w === 'string' && w.trim() !== '')
    .map((w) => w.trim().slice(0, 40))
    .slice(0, 16)
  if (words.length === 0) return Response.json({ error: 'no glosses' }, { status: 400 })
  const emotion = body.emotion && typeof body.emotion.descriptor === 'string' ? body.emotion : null

  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
      try {
        if (!isConfigured()) {
          send({ error: 'Gemini is not configured on this deployment (GEMINI_API_KEY)' })
          return
        }

        send({
          stage: 'CONSULTING',
          candidates: TEXT_MODELS.map((m, index) => ({
            index,
            model: shortName(m),
            sentence: null,
            failed: false,
          })),
        })

        const results = await Promise.all(
          TEXT_MODELS.map(async (model, index): Promise<Translation | null> => {
            try {
              const reply = await generateJson(model, TRANSLATE_SYSTEM, translateTurn(words, emotion))
              const t = normalise(parseObject<Partial<Translation>>(reply))
              send({ candidate: { index, model: shortName(model), sentence: t.ms, failed: false } })
              return t
            } catch (e) {
              console.warn(`[translate] ${model} failed:`, e instanceof Error ? e.message : e)
              send({ candidate: { index, model: shortName(model), sentence: null, failed: true } })
              return null
            }
          }),
        )
        send({ stage: 'COLLECTED' })

        const survivors = results
          .map((t, index) => ({ t, index }))
          .filter((x): x is { t: Translation; index: number } => x.t !== null)
        if (survivors.length === 0) {
          send({ error: 'every Gemini interpreter failed' })
          return
        }

        let choice = survivors[0].index
        let reason = 'Only one interpreter answered.'
        if (survivors.length > 1) {
          send({ stage: 'JUDGING' })
          try {
            const reply = await generateJson(
              JUDGE_MODEL,
              JUDGE_SYSTEM,
              judgeTurn(words, survivors.map((s) => s.t.ms), emotion),
            )
            const verdict = parseObject<{ choice?: number; reason?: string }>(reply)
            const picked = Number(verdict.choice)
            if (Number.isInteger(picked) && picked >= 0 && picked < survivors.length) {
              choice = survivors[picked].index
            }
            reason = String(verdict.reason ?? '').trim() || 'Most faithful to the signs.'
          } catch (e) {
            console.warn('[translate] judge failed:', e instanceof Error ? e.message : e)
            reason = 'Judge unavailable, so the first answer was kept.'
          }
        }

        send({ verdict: { choice, reason, model: shortName(JUDGE_MODEL) } })
        send({ stage: 'DECIDING' })
        send({ translation: results[choice] })
      } catch (e) {
        send({ error: e instanceof Error ? e.message : String(e) })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no',
    },
  })
}
