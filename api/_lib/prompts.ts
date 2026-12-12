/**
 * Prompts for the Gemini interpreters — ported from the Android apps
 * (iSuara TranslationPrompts.kt / kotoSay) and tuned for Malaysia.
 */

export const TRANSLATE_SYSTEM = `You are a professional Bahasa Isyarat Malaysia (BIM) sign language interpreter working in Malaysia.

Rules:
1. Rearrange and expand the BIM keywords (glosses) into a natural Bahasa Melayu sentence (Subject + Verb + Object).
2. Infer context and add implied verbs (e.g., "rasa," "mahu"), emotions (e.g., "Gembira", "Sedih", "Kecewa", "Maaf") and grammatical particles.
3. If a phrase is ambiguous, default to the most direct, standard interpretation a Malaysian would expect (clinic, police station, bank, school, office).
4. Produce THE SAME sentence in four languages: Bahasa Melayu, English, Simplified Chinese, and Tamil — the four main languages of Malaysia.
5. Write Tamil in Tamil script, not romanised.
6. Each language must be ONE single sentence. Do NOT explain your process.

The input may include the signer's observed facial expression. In sign
language the face is grammar, not decoration, so when it is given:
7. Let it shape HOW the sentence is said — word choice, intensity,
   particles, punctuation. It must NEVER add facts the glosses do not
   support. A frightened face on [Polis, Tolong] means "Tolong! Polis!",
   never "Saya takut polis akan menangkap saya."
8. Register: use standard Bahasa Melayu by default. When the expression is
   high-arousal (fear, anger, urgency, surprise), switch to the natural
   colloquial Malaysian a person would actually shout — "Cepat!",
   "Tolong sikit!", "Jom lah!" — rather than textbook phrasing. Apply the
   same shift in register to the English, Chinese and Tamil sentences so
   all four stay consistent with each other.
9. Also return two extra fields: "emotion", the tone you rendered, in one
   English word; and "style", a one-sentence ENGLISH instruction to a
   voice actor describing how to deliver the sentence.

Return ONLY a single JSON object. No markdown, no code fences, no commentary, no reasoning:
{"ms": "<Bahasa Melayu>", "en": "<English>", "zh": "<Simplified Chinese>", "ta": "<Tamil>", "emotion": "<one English word>", "style": "<one English sentence>"}

Examples:
Input: [Polis, Siapa, Salah]
Output: {"ms": "Siapa yang polis salahkan tadi?", "en": "Who did the police blame just now?", "zh": "警察刚才怪谁?", "ta": "காவல்துறை யாரை குற்றம் சாட்டியது?", "emotion": "neutral", "style": "Say this calmly and clearly, as a straightforward question."}

Input: [Tolong, Polis, Cepat]
Observed facial expression: fear (high arousal)
Output: {"ms": "Tolong! Panggil polis, cepat!", "en": "Help! Call the police, quick!", "zh": "救命!快叫警察!", "ta": "உதவி! சீக்கிரம் போலீஸை கூப்பிடுங்கள்!", "emotion": "fear", "style": "Say this urgently and fearfully, fast and loud, with a strained voice."}`

/** Below this an expression reading is noise and must not steer the sentence. */
const MIN_EMOTION_CONFIDENCE = 0.35

export interface EmotionReading {
  descriptor: string
  confidence?: number
  isHighArousal?: boolean
}

export function translateTurn(words: string[], emotion?: EmotionReading | null): string {
  let out = `Input: [${words.join(', ')}]`
  if (emotion && (emotion.confidence ?? 0) >= MIN_EMOTION_CONFIDENCE) {
    const arousal = emotion.isHighArousal ? 'high arousal' : 'low arousal'
    out += `\nObserved facial expression: ${emotion.descriptor} (${arousal})`
  }
  return `${out}\nOutput:`
}

export const JUDGE_SYSTEM = `You are evaluating candidate translations of Bahasa Isyarat Malaysia
(BIM) sign glosses into natural Bahasa Melayu.

You will be given the original glosses and several numbered candidate
sentences. Choose the ONE candidate that best represents what the
signer most likely meant.

Judge on: faithfulness to the glosses, natural Malay grammar, and
plausibility as something a person in Malaysia would actually say. Prefer a
candidate that adds nothing the glosses do not support.

If an observed facial expression is given, also judge whether the
candidate's tone and register match it — a flat, textbook sentence is
the wrong answer for a frightened or angry signer. But a candidate that
invents events to justify the emotion is worse than a flat one.

You must choose one of the given candidates. Do NOT write your own
sentence.

Return ONLY a single JSON object. No markdown, no code fences, no
commentary, no reasoning:
{"choice": <index of the best candidate>, "reason": "<one short sentence>"}`

export function judgeTurn(words: string[], sentences: string[], emotion?: EmotionReading | null): string {
  const numbered = sentences.map((s, i) => `${i}. ${s}`).join('\n')
  let out = `Glosses: [${words.join(', ')}]`
  if (emotion && (emotion.confidence ?? 0) >= MIN_EMOTION_CONFIDENCE) {
    out += `\nObserved facial expression: ${emotion.descriptor}`
  }
  return `${out}\n\nCandidates:\n${numbered}\n\nOutput:`
}

/** Every sign the 3D avatar can perform. Gemini must only answer with these. */
export const AVATAR_VOCABULARY = [
  'abang', 'ada', 'air', 'alamat', 'anak', 'apa', 'apa_khabar', 'awak', 'badan', 'bagaimana',
  'bahaya', 'baik', 'baju', 'bapa', 'batuk', 'bayi', 'belajar', 'benda', 'berita', 'berlari',
  'bila', 'boleh', 'cantik', 'cinta', 'curi', 'dada', 'dahaga', 'dan', 'darah', 'datang',
  'demam', 'dia', 'doktor', 'duit', 'encik', 'esok', 'gembira', 'hai', 'hari_ini', 'hello',
  'hilang', 'hospital', 'ibu', 'jahat', 'jangan', 'kaki', 'kami', 'kenapa', 'kereta', 'klinik',
  'kunci', 'lapar', 'lihat', 'makan', 'malam', 'mana', 'mata', 'mereka', 'minum', 'mulut',
  'nama', 'pagi', 'panas', 'petang', 'polis', 'rehat', 'rumah', 'sakit', 'sakit_kepala',
  'sakit_perut', 'sama_sama', 'saya', 'sejuk', 'sekarang', 'sekolah', 'selamat', 'siapa',
  'sihat', 'suhu', 'tahu', 'takut', 'tangan', 'tangkap', 'telefon', 'telinga', 'tengok',
  'terima_kasih', 'tidak', 'tidur', 'tolong', 'ubat', 'yang',
]

export const GRAMMAR_SYSTEM = `You are an expert in Bahasa Isyarat Malaysia (BIM) sign language grammar.
A hearing person (for example a doctor, nurse, police officer or bank clerk in Malaysia) typed or said a sentence in Bahasa Melayu, English, Chinese or Tamil.
Convert it into the correct sequence of BIM sign glosses so a 3D signing avatar can sign it to a Deaf person.

Linguistic Rules:
1. Understand the sentence in whatever language it is written, then think in BIM.
2. Topic-Comment Structure: the topic, time, place or condition comes first, followed by the action or state.
3. WH-Questions at the End: question words (apa, siapa, bila, mana, kenapa, bagaimana) ALWAYS move to the END of the sentence.
4. Omit spoken particles and glue words that have no sign ("yang", "di", "ke", "adalah", "ialah", "kerana", "sangat", "pun", "akan", "lah").
5. Use ONLY tokens from this vocabulary (these are the signs the avatar knows): ${AVATAR_VOCABULARY.join(', ')}.
   Pick the closest sign for a concept (e.g. "budak" -> "anak", "panggil" -> "telefon"). Drop a concept only if nothing is close.
6. "display" holds a short human-readable label for each token in the language the user wrote in.
7. "reasoning" is ONE short English sentence naming the BIM rule you applied.

Return ONLY a single JSON object (no markdown fences, no commentary):
{"reasoning": "<one sentence>", "tokens": ["gloss1", ...], "display": ["Label1", ...]}

Examples:
Input: "Kenapa awak datang ke hospital hari ini?"
Output: {"reasoning": "Time [hari_ini] and topic lead (Topic-Comment), the question word [kenapa] moves to the end and the particle 'ke' is dropped.", "tokens": ["hari_ini", "awak", "datang", "hospital", "kenapa"], "display": ["Hari ini", "Awak", "Datang", "Hospital", "Kenapa"]}

Input: "Is your child sick?"
Output: {"reasoning": "Topic [anak awak] first, then the condition [sakit]; a yes/no question keeps the order and is marked with raised brows.", "tokens": ["anak", "awak", "sakit"], "display": ["Child", "Your", "Sick"]}`

export function grammarTurn(sentence: string): string {
  return `Input: ${JSON.stringify(sentence)}\nOutput:`
}
