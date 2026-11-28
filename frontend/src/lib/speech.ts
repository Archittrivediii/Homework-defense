// Browser speech helpers. Everything degrades gracefully: no TTS means the timer just
// starts; no SpeechRecognition means the student uses Wispr Flow or types.

/** Read text aloud. Calls onEnd exactly once (also on error, or if TTS is missing or stuck).
 *  Returns a cancel function that does NOT call onEnd. */
export function speak(text: string, onEnd?: () => void): () => void {
  let finished = false
  let cancelled = false
  const done = () => {
    if (finished || cancelled) return
    finished = true
    clearTimeout(safety)
    onEnd?.()
  }

  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
  // Chrome sometimes never fires onend; never leave the student waiting on it.
  const words = text.split(/\s+/).length
  const safety = setTimeout(done, synth ? 1500 + words * 450 : 0)

  if (synth) {
    try {
      synth.cancel()
      const u = new SpeechSynthesisUtterance(text)
      const voices = synth.getVoices()
      u.voice =
        voices.find((v) => v.lang === 'en-IN') ?? voices.find((v) => v.lang.startsWith('en')) ?? null
      u.lang = u.voice?.lang ?? 'en-IN'
      u.rate = 0.95
      u.onend = done
      u.onerror = done
      synth.speak(u)
    } catch {
      done()
    }
  }

  return () => {
    cancelled = true
    clearTimeout(safety)
    try {
      synth?.cancel()
    } catch {
      /* ignore */
    }
  }
}

// ---- Web Speech API recognition (fallback to Wispr Flow) ----

interface RecognitionResultList {
  length: number
  [i: number]: { 0: { transcript: string }; isFinal: boolean }
}
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: { results: RecognitionResultList }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognitionCtor = new () => Recognition

function getCtor(): RecognitionCtor | undefined {
  if (typeof window === 'undefined') return undefined
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor
    webkitSpeechRecognition?: RecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

export const recognitionSupported = () => getCtor() !== undefined

export type MicError = 'blocked' | 'no-speech' | 'failed'

export interface MicHandlers {
  onTranscript: (transcript: string) => void
  onError: (err: MicError) => void
  onEnd: () => void
}

/** Start listening. Returns a stop function. */
export function listen(lang: string, h: MicHandlers): () => void {
  const Ctor = getCtor()
  if (!Ctor) {
    h.onError('failed')
    return () => {}
  }
  const r = new Ctor()
  r.lang = lang
  r.continuous = true
  r.interimResults = true
  r.onresult = (e) => {
    let t = ''
    for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript
    h.onTranscript(t.trim())
  }
  r.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') h.onError('blocked')
    else if (e.error === 'no-speech') h.onError('no-speech')
    else if (e.error !== 'aborted') h.onError('failed')
  }
  r.onend = () => h.onEnd()
  try {
    r.start()
  } catch {
    h.onError('failed')
  }
  return () => {
    try {
      r.stop()
    } catch {
      /* ignore */
    }
  }
}
