/**
 * POST /api/avatar/restructure — a hearing person's sentence (BM, English,
 * 中文 or தமிழ்) -> the BIM sign sequence the 3D avatar should perform.
 *
 * Gemini applies BIM grammar (Topic-Comment, WH-question last, particles
 * dropped) and may only answer with signs the avatar actually has.
 */

import { generateJson, GRAMMAR_MODELS, isConfigured, parseObject, shortName } from '../_lib/gemini.js'
import { AVATAR_VOCABULARY, GRAMMAR_SYSTEM, grammarTurn } from '../_lib/prompts.js'

const KNOWN = new Set(AVATAR_VOCABULARY)

export async function POST(request: Request): Promise<Response> {
  let sentence = ''
  try {
    const body = (await request.json()) as { sentence?: unknown }
    sentence = typeof body.sentence === 'string' ? body.sentence.trim().slice(0, 200) : ''
  } catch {
    return Response.json({ error: 'invalid JSON' }, { status: 400 })
  }
  if (!sentence) return Response.json({ error: 'empty sentence' }, { status: 400 })
  if (!isConfigured()) {
    return Response.json({ error: 'Gemini is not configured on this deployment' }, { status: 503 })
  }

  let lastError = ''
  for (const model of GRAMMAR_MODELS) {
    try {
      const reply = await generateJson(model, GRAMMAR_SYSTEM, grammarTurn(sentence), 20_000)
      const raw = parseObject<{ reasoning?: string; tokens?: unknown[]; display?: unknown[] }>(reply)
      const pairs = (raw.tokens ?? [])
        .map((t, i) => ({
          token: String(t).toLowerCase().trim().replace(/[\s-]+/g, '_'),
          label: String(raw.display?.[i] ?? t),
        }))
        .filter((p) => KNOWN.has(p.token))
      if (pairs.length === 0) throw new Error('no known signs in reply')

      return Response.json({
        sentence,
        reasoning: String(raw.reasoning ?? '').trim(),
        tokens: pairs.map((p) => p.token),
        displayTokens: pairs.map((p) => p.label),
        model: shortName(model),
        candidates: [],
      })
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e)
      console.warn(`[restructure] ${model} failed:`, lastError)
    }
  }
  return Response.json({ error: lastError || 'Gemini failed' }, { status: 502 })
}
