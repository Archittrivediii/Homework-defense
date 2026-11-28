import { useEffect, useRef, useState } from 'react'
import { listen, recognitionSupported, type MicError } from '../lib/speech'

const MAX_ANSWER = 1500

const MIC_MESSAGES: Record<MicError, string> = {
  blocked:
    'Microphone access is blocked in this browser. Use Wispr Flow, or allow the mic in the address bar and try again.',
  'no-speech': "The mic didn't hear anything. Try again, or use Wispr Flow.",
  failed: 'The browser mic stopped working. Use Wispr Flow or type your answer.',
}

/**
 * Editable answer box. Primary input is Wispr Flow, which types into whatever field has focus,
 * so this box keeps focus and accepts text inserted by another app. The mic button
 * (Web Speech API) is a fallback.
 */
export function AnswerBox({
  value,
  onChange,
  disabled,
  focusKey,
}: {
  value: string
  onChange: (v: string) => void
  disabled?: boolean
  /** Change this to pull focus back into the box (new question, retry prompt, after TTS). */
  focusKey?: unknown
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [listening, setListening] = useState(false)
  const [lang, setLang] = useState<'en-IN' | 'hi-IN'>('en-IN')
  const [micError, setMicError] = useState<string | null>(null)
  const stopRef = useRef<() => void>(() => {})
  const supported = recognitionSupported()

  useEffect(() => {
    if (!disabled) ref.current?.focus()
  }, [focusKey, disabled])

  // Safety net: some dictation tools set the value without firing an input event.
  const valueRef = useRef(value)
  valueRef.current = value
  useEffect(() => {
    const id = setInterval(() => {
      const el = ref.current
      if (el && el.value !== valueRef.current) onChange(el.value.slice(0, MAX_ANSWER))
    }, 300)
    return () => clearInterval(id)
  }, [onChange])

  // Stop the mic when the question changes, the box is disabled, or it unmounts.
  useEffect(() => {
    if (disabled) {
      stopRef.current()
      setListening(false)
    }
  }, [disabled])
  useEffect(() => () => stopRef.current(), [])

  function toggleMic() {
    if (listening) {
      stopRef.current()
      setListening(false)
      return
    }
    setMicError(null)
    const base = value.trim()
    setListening(true)
    stopRef.current = listen(lang, {
      onTranscript: (t) => onChange(((base ? base + ' ' : '') + t).slice(0, MAX_ANSWER)),
      onError: (e) => {
        setMicError(MIC_MESSAGES[e])
        setListening(false)
      },
      onEnd: () => setListening(false),
    })
    ref.current?.focus()
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="answer" className="font-semibold">
        Your answer
      </label>
      <textarea
        id="answer"
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={MAX_ANSWER}
        rows={5}
        disabled={disabled}
        aria-describedby="answer-hint"
        placeholder="Hold your Wispr Flow key and speak. Your words appear here."
        className="rounded-xl border border-slate-300 p-4 text-lg focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:bg-slate-50"
      />
      <p id="answer-hint" className="text-sm text-slate-600">
        You can fix a misheard word before pressing Next.
      </p>

      <div className="flex flex-wrap items-center gap-3">
        {supported ? (
          <>
            <button
              type="button"
              onClick={toggleMic}
              disabled={disabled}
              aria-pressed={listening}
              className={`min-h-12 rounded-xl border px-4 font-semibold disabled:opacity-50 ${
                listening
                  ? 'border-red-600 bg-red-50 text-red-700'
                  : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
              }`}
            >
              {listening ? 'Stop browser mic' : 'Use browser mic instead'}
            </button>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              Mic language
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as 'en-IN' | 'hi-IN')}
                disabled={listening || disabled}
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-3 text-slate-900"
              >
                <option value="en-IN">English (India)</option>
                <option value="hi-IN">Hindi</option>
              </select>
            </label>
          </>
        ) : (
          <p className="text-sm text-slate-600">
            This browser has no built-in speech recognition. Use Wispr Flow or type your answer.
          </p>
        )}
      </div>
      {micError && (
        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-slate-900">
          {micError}
        </p>
      )}
    </div>
  )
}
