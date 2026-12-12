/**
 * SuaraAI — two-way Bahasa Isyarat Malaysia (BIM) interpreter on the web.
 * Built from the iSuara and kotoSay apps.
 *
 * Mirrors MainActivity + CameraScreen, structurally as well as visually: a
 * full-height Column on black, holding a portrait 3:4 camera box and then a
 * weight(1f) panel with the recognised word, the confidence bar, the sentence
 * card and the button row. There is deliberately no header, no landing screen
 * and no start button — the phone shows the camera the moment permission is
 * granted, so the web build does too.
 *
 * The auto-translate rule is ported exactly: when the model reports Idle while a
 * sentence is buffered, wait two seconds — long enough to be sure the signer has
 * stopped rather than paused — then translate and speak. Afterwards the sentence
 * is not cleared; the predictor is told to clear it at the moment the next sign
 * arrives, so the result stays readable instead of vanishing.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import { AvatarScreen } from './components/AvatarScreen'
import { BottomNav, type Tab } from './components/BottomNav'
import { CameraView } from './components/CameraView'
import { ControlBar } from './components/ControlBar'
import { SentencePanel } from './components/SentencePanel'
import { useSignPipeline } from './hooks/useSignPipeline'
import type { DemoScenario } from './lib/demo'
import { IDLE } from './lib/labelMap'
import {
  LANGUAGES,
  loadLanguage,
  ofRawGlosses,
  saveLanguage,
  type LanguageCode,
  type Translation,
} from './lib/language'
import { TtsService } from './lib/tts'
import {
  IDLE_PROGRESS,
  translate as runTranslate,
  type DebateProgress,
  type EmotionReading,
} from './lib/translateClient'

/** How long the signer must hold still before the sentence is considered done. */
const AUTO_TRANSLATE_DELAY_MS = 2000

export default function App() {
  const pipeline = useSignPipeline()
  const { state, predictor, labelMap } = pipeline

  const ttsRef = useRef<TtsService | null>(null)
  if (!ttsRef.current) ttsRef.current = new TtsService()
  const tts = ttsRef.current

  const [languageCode, setLanguageCode] = useState<LanguageCode>(loadLanguage)
  const [translation, setTranslation] = useState<Translation | null>(null)
  const [isTranslating, setIsTranslating] = useState(false)
  const [progress, setProgress] = useState<DebateProgress>(IDLE_PROGRESS)
  const [showLandmarks, setShowLandmarks] = useState(false)
  const [tab, setTab] = useState<Tab>('camera')

  // Probed once by the pipeline when the camera starts; null means no backend,
  // which is the normal case for the statically-hosted build.
  const health = pipeline.health
  const language = LANGUAGES[languageCode]
  // Configured is not the same as working (a key can run out of credit), so a
  // failed Gemini call flips the pill until the next success.
  const [geminiFailed, setGeminiFailed] = useState(false)
  const geminiOn = (health?.translationEnabled ?? false) && !geminiFailed
  tts.geminiEnabled = geminiOn

  // Start the camera on mount, as MainActivity does once permission is granted.
  // Guarded by a ref rather than an empty dep array so React 18's StrictMode
  // double-invoke cannot open two streams.
  const startedRef = useRef(false)
  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    void pipeline.start()
  }, [pipeline])

  useEffect(() => () => tts.close(), [tts])

  /**
   * Runs the debate and shows the result.
   *
   * `speak` is false for the manual button, matching the Android build: pressing
   * Translate shows the sentence, pressing Speak says it. The automatic path
   * does both, because nobody is holding the phone to press anything.
   */
  const translateSentence = useCallback(
    async (speak: boolean, demo?: DemoScenario) => {
      const words = demo ? demo.words : predictor.getSentenceWords()
      if (words.length === 0 || isTranslating) return

      setIsTranslating(true)
      setTranslation(null)

      const rawSentence = words.join(' ')
      try {
        // The expression rides along so rule 8 can shift register. Weak
        // readings are dropped server-side rather than hedged, so sending
        // whatever we have is safe.
        const reading = pipeline.emotion
        const emotion: EmotionReading | null = demo
          ? demo.emotion
          : reading
            ? {
                descriptor: reading.descriptor,
                confidence: reading.confidence,
                isHighArousal: reading.isHighArousal,
              }
            : null
        const result = await runTranslate(words, setProgress, emotion)
        setGeminiFailed(false)
        setTranslation(result)
        if (speak) void tts.speakTranslation(result, language)
      } catch (e) {
        if (health?.translationEnabled) setGeminiFailed(true)
        if (demo) {
          // Gemini unreachable: the scripted scene still shows its intended result.
          console.warn('[demo] Gemini unavailable, showing the scripted translation', e)
          setTranslation(demo.fallback)
          if (speak) void tts.speakTranslation(demo.fallback, language)
          return
        }
        // No translator configured, no network, or every interpreter failed —
        // fall back to the raw glosses, which are Malay, and speak them as Malay.
        console.warn('[translate] falling back to raw glosses', e)
        setTranslation(ofRawGlosses(rawSentence))
        if (speak) tts.speak(rawSentence, LANGUAGES.MALAY)
      } finally {
        setIsTranslating(false)
        // The candidates stay on screen after the run so the accordion can still
        // be opened to see who said what; only the stage returns to idle.
        setProgress((p) => ({ ...p, stage: 'IDLE' }))
      }
    },
    [isTranslating, language, predictor, tts, pipeline.emotion, health],
  )

  // ── auto-translate ──
  const isTranslatingRef = useRef(isTranslating)
  isTranslatingRef.current = isTranslating

  useEffect(() => {
    if (
      state.currentWord !== IDLE ||
      state.sentence.length === 0 ||
      isTranslatingRef.current ||
      state.isWaitingForNewSentence
    ) {
      return
    }

    const timer = setTimeout(async () => {
      await translateSentence(true)
      // Hold the text on screen until the next sign, rather than resetting now.
      predictor.prepareForNewSentence()
    }, AUTO_TRANSLATE_DELAY_MS)

    return () => clearTimeout(timer)
    // Deliberately keyed on the recognised word: a new word restarts the wait,
    // which is what makes a pause mid-sentence not trigger a translation.
  }, [
    state.currentWord,
    state.sentence.length,
    state.isWaitingForNewSentence,
    predictor,
    translateSentence,
  ])

  // Clear the previous result once a genuinely new sentence starts.
  useEffect(() => {
    if (state.sentence.length === 1 && !isTranslatingRef.current) setTranslation(null)
  }, [state.sentence.length])

  const handleLanguageChange = (code: LanguageCode) => {
    setLanguageCode(code)
    saveLanguage(code)
  }

  const handleClear = () => {
    predictor.resetAll()
    setTranslation(null)
    setIsTranslating(false)
    setProgress(IDLE_PROGRESS)
    tts.stop()
  }

  const handleDemo = (demo: DemoScenario) => {
    tts.stop()
    setProgress(IDLE_PROGRESS)
    predictor.injectDemoSentence(demo.words)
    void translateSentence(true, demo).then(() => predictor.prepareForNewSentence())
  }

  const handleSpeak = () => {
    if (translation) {
      void tts.speakTranslation(translation, language)
      return
    }
    // Untranslated glosses are Malay, so speak them as Malay.
    const raw = state.sentence.join(' ')
    if (raw) tts.speak(raw, LANGUAGES.MALAY)
  }

  return (
    <div className="app">
      {/*
        Both tabs stay mounted and the inactive one is hidden rather than
        unmounted. Tearing down the camera tab would drop the camera stream and
        the sentence buffer on every tab switch, and tearing down the avatar tab
        would discard the WebGL context and the loaded clips.
      */}
      <div className="screen screen--camera" hidden={tab !== 'camera'}>
        <CameraView
          videoRef={pipeline.videoRef}
          keypoints={state.keypoints}
          bufferProgress={state.bufferProgress}
          fps={pipeline.fps}
          facingMode={pipeline.facingMode}
          showLandmarks={showLandmarks}
          status={pipeline.status}
          emotion={pipeline.emotion}
          onToggleLandmarks={() => setShowLandmarks((v) => !v)}
          onSwitchCamera={pipeline.switchCamera}
        />

        {/*
          Beside the camera on a wide window, beneath it on a narrow one — see
          .screen--camera. The contents and their sizes are the same either way.
        */}
        <div className="panel">
          {/*
            Only reachable when a backend is present but its model failed to
            load. The statically hosted build has no backend at all, so it never
            appears there.
          */}
          <header className="brand">
            <span className="brand__name">
              Suara<em>AI</em>
            </span>
            <span className="brand__pills">
              <span
                className={`pill ${pipeline.connection === 'open' ? 'pill--on' : 'pill--off'}`}
                title="The BIM sign model runs on this device with LiteRT.js"
              >
                {pipeline.connection === 'open' ? 'BIM model on-device' : 'Loading BIM model…'}
              </span>
              <span
                className={`pill ${geminiOn ? 'pill--on' : 'pill--off'}`}
                title={geminiOn ? 'Gemini translation and voice are live' : 'Gemini key not set: raw glosses and browser voice are used'}
              >
                {geminiOn ? 'Gemini live' : geminiFailed ? 'Gemini unavailable' : 'Gemini offline'}
              </span>
            </span>
          </header>

          {pipeline.modelError && (
            <div className="notice">
              <strong>Sign recognition unavailable.</strong> Camera, tracking,
              translation and speech still work.
              <details>
                <summary>Why</summary>
                <pre>{pipeline.modelError}</pre>
              </details>
            </div>
          )}

          <SentencePanel
            state={state}
            labelMap={labelMap}
            language={language}
            translation={translation}
            isTranslating={isTranslating}
            progress={progress}
            onDemo={handleDemo}
          />
          <ControlBar
            language={language}
            onLanguageChange={handleLanguageChange}
            onClear={handleClear}
            onTranslate={() => void translateSentence(false)}
            onSpeak={handleSpeak}
            canTranslate={state.sentence.length > 0 && !isTranslating}
            canSpeak={state.sentence.length > 0 || translation !== null}
            translationEnabled={health?.translationEnabled ?? false}
          />
        </div>
      </div>

      <div className="screen" hidden={tab !== 'avatar'}>
        <AvatarScreen
          language={language}
          onLanguageChange={handleLanguageChange}
        />
      </div>

      <BottomNav tab={tab} onChange={setTab} />
    </div>
  )
}
