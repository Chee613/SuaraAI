/**
 * Turns a hearing person's sentence into the BIM sign sequence the avatar plays.
 *
 * Gemini does the real work server-side (/api/avatar/restructure): it reads
 * BM, English, 中文 or தமிழ், applies BIM grammar and answers only with signs
 * the avatar knows. When Gemini is unreachable, a small offline phrasebook and
 * a rule-based fallback keep the avatar usable, and say so in the UI.
 */

import { apiUrl } from '../apiBase'

export interface GrammarCandidate {
  model: string
  tokens: string[]
  displayTokens: string[]
  reasoning: string
  requestId?: string
  isWinner?: boolean
}

export interface GrammarVerdict {
  judgeModel: string
  reason: string
  choice: number
  requestId?: string
}

export interface SignGrammarResult {
  sentence?: string
  reasoning: string
  tokens: string[]
  displayTokens: string[]
  model: string
  candidates: GrammarCandidate[]
  verdict?: GrammarVerdict
}

/** Malaysian phrases the hackathon demo uses, so the avatar never stalls on stage. */
export const DEMO_PHRASES: Array<{ label: string; sentence: string }> = [
  { label: 'Hospital', sentence: 'Kenapa awak datang ke hospital hari ini?' },
  { label: 'Kaunter', sentence: 'Encik, saya boleh tolong apa?' },
  { label: 'Klinik (EN)', sentence: 'Is your child sick?' },
  { label: '警察 (中文)', sentence: '你的孩子不见了吗？' },
]

const PHRASEBOOK: Array<{ match: (s: string) => boolean; tokens: string[]; display: string[]; reasoning: string }> = [
  {
    match: (s) => s.includes('hospital') || s.includes('医院') || s.includes('மருத்துவமனை'),
    tokens: ['apa_khabar', 'hari_ini', 'awak', 'datang', 'hospital', 'kenapa'],
    display: ['Apa khabar', 'Hari ini', 'Awak', 'Datang', 'Hospital', 'Kenapa'],
    reasoning: 'Greeting first, then time [hari ini] and topic (Topic-Comment); the question word [kenapa] moves to the end.',
  },
  {
    match: (s) => s.includes('tolong') || s.includes('help') || s.includes('帮'),
    tokens: ['encik', 'saya', 'tolong', 'apa'],
    display: ['Encik', 'Saya', 'Tolong', 'Apa'],
    reasoning: 'Addressee [encik] leads, the particle "boleh" is dropped and the question word [apa] moves to the end.',
  },
  {
    match: (s) => (s.includes('child') || s.includes('anak') || s.includes('孩子')) && (s.includes('sick') || s.includes('sakit') || s.includes('病')),
    tokens: ['anak', 'awak', 'sakit'],
    display: ['Anak', 'Awak', 'Sakit'],
    reasoning: 'Topic [anak awak] first, then the condition [sakit]; a yes/no question is shown with raised brows.',
  },
  {
    match: (s) => (s.includes('child') || s.includes('anak') || s.includes('孩子')) && (s.includes('lost') || s.includes('hilang') || s.includes('不见')),
    tokens: ['anak', 'awak', 'hilang'],
    display: ['Anak', 'Awak', 'Hilang'],
    reasoning: 'Topic [anak awak] first, then the state [hilang] (Topic-Comment).',
  },
]

const QUESTION_WORDS = new Set(['apa', 'siapa', 'bila', 'mana', 'kenapa', 'bagaimana'])
const DROP_WORDS = new Set(['yang', 'boleh', 'di', 'ke', 'adalah', 'ialah', 'kerana', 'sangat', 'pun', 'akan', 'sedang', 'lah'])

export async function restructureSentence(sentence: string): Promise<SignGrammarResult> {
  const clean = sentence.trim()
  if (!clean) return { reasoning: '', tokens: [], displayTokens: [], model: 'None', candidates: [] }

  try {
    const res = await fetch(apiUrl('/api/avatar/restructure'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sentence: clean }),
      signal: AbortSignal.timeout(25_000),
    })
    if (res.ok) {
      const data = (await res.json()) as SignGrammarResult
      if (data.tokens?.length) return data
    }
  } catch (e) {
    console.warn('[avatar] Gemini grammar unavailable, using offline rules', e)
  }

  return offlineRestructure(clean)
}

function offlineRestructure(sentence: string): SignGrammarResult {
  const lower = sentence.toLowerCase()
  const hit = PHRASEBOOK.find((p) => p.match(lower))
  if (hit) {
    return {
      sentence,
      reasoning: hit.reasoning,
      tokens: hit.tokens,
      displayTokens: hit.display,
      model: 'Offline phrasebook',
      candidates: [],
    }
  }

  const words = lower
    .replace(/[.,?!;:()"]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !DROP_WORDS.has(w))
  const question = words.find((w) => QUESTION_WORDS.has(w))
  const tokens = question ? [...words.filter((w) => w !== question), question] : words

  return {
    sentence,
    reasoning: question
      ? `Question word [${question}] moved to the end and spoken particles dropped.`
      : 'Spoken particles dropped; topic first (Topic-Comment).',
    tokens,
    displayTokens: tokens.map((w) => w.charAt(0).toUpperCase() + w.slice(1)),
    model: 'Offline BIM rules',
    candidates: [],
  }
}
