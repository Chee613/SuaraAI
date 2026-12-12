/** GET /api/health — tells the browser whether Gemini is configured here. */

import { apiKeys, JUDGE_MODEL, TEXT_MODELS } from './_lib/gemini.js'

export function GET(): Response {
  const keySlots = apiKeys().length
  return Response.json(
    {
      status: 'ok',
      model: 'bim_lstm_v312_fp16 (LiteRT.js, runs in the browser)',
      modelError: '',
      classes: 98,
      translationEnabled: keySlots > 0,
      keySlots,
      provider: 'gemini',
      models: [...TEXT_MODELS, `${JUDGE_MODEL} (judge)`],
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
