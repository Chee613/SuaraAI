/**
 * Scripted Malaysian scenarios for judges and live demos (ported from the
 * kotoSay demo flows and localised for Malaysia).
 *
 * Each one drops real BIM glosses into the sentence buffer, exactly as if the
 * camera had recognised them, with the facial expression the signer would
 * show. The sentence then goes through the real Gemini interpreters and the
 * Gemini voice. `fallback` is only used when Gemini is unreachable, so the
 * demo still makes sense offline.
 */

import type { Translation } from './language'
import type { EmotionReading } from './translateClient'

export interface DemoScenario {
  id: string
  title: string
  subtitle: string
  words: string[]
  emotion: EmotionReading
  fallback: Translation
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'police',
    title: 'Balai polis',
    subtitle: 'POLIS · ANAK · HILANG, with a distressed face',
    words: ['Polis', 'Anak', 'Hilang'],
    emotion: { descriptor: 'sadness', confidence: 0.95, isHighArousal: true },
    fallback: {
      ms: 'Polis! Anak saya hilang!',
      en: 'Police! My child is missing!',
      zh: '警察！我的孩子不见了！',
      ta: 'போலீஸ்! என் குழந்தை காணாமல் போய்விட்டது!',
      emotion: 'sadness',
      style: 'Say this urgently with distress and sadness, crying out for help.',
    },
  },
  {
    id: 'clinic',
    title: 'Klinik',
    subtitle: 'DOKTOR · SAKIT PERUT · TOLONG, in pain',
    words: ['Doktor', 'Sakit perut', 'Tolong'],
    emotion: { descriptor: 'fear', confidence: 0.8, isHighArousal: true },
    fallback: {
      ms: 'Doktor, tolong! Perut saya sakit sangat.',
      en: 'Doctor, please help! My stomach hurts badly.',
      zh: '医生，请帮帮我！我肚子很痛。',
      ta: 'டாக்டர், உதவுங்கள்! என் வயிறு மிகவும் வலிக்கிறது.',
      emotion: 'fear',
      style: 'Say this in a strained, pained voice, asking for help.',
    },
  },
]
