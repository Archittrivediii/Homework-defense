// Text-to-speech for reading questions aloud. Without TTS the timer simply starts.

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
