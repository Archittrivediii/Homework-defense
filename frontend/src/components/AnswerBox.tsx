import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Voice } from '../hooks/useVoice'
import { LANGUAGES, languageName } from '../lib/languages'
import type { VoiceLang } from '../types'
import { WaveIcon } from './WaveIcon'

const MAX_ANSWER = 1500
/** A press shorter than this is a tap: recording keeps going until the next tap. */
const TAP_MS = 350


/**
 * Voice-first answer input. The student holds the button (or taps to start/stop) and speaks;
 * the recording goes to the backend, which transcribes it with Wispr Flow, and the text lands
 * in the box below, where a misheard word can be fixed. Typing stays possible but the report
 * marks it as typed.
 */
export function AnswerBox({
  value,
  onChange,
  voice,
  lang,
  onLang,
  engine,
  disabled,
  focusKey,
}: {
  value: string
  onChange: (v: string) => void
  voice: Voice
  lang: VoiceLang
  onLang: (l: VoiceLang) => void
  engine: 'wispr' | 'gemini' | 'none' | null
  disabled?: boolean
  focusKey?: unknown
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const downAt = useRef(0)
  const tapMode = useRef(false)
  const [tapping, setTapping] = useState(false) // mirrors tapMode for the label
  const setTap = (v: boolean) => {
    tapMode.current = v
    setTapping(v)
  }

  const recording = voice.state === 'recording' || voice.state === 'starting'
  const busy = voice.state === 'transcribing'

  useEffect(() => {
    if (!disabled && !recording) ref.current?.focus()
  }, [focusKey, disabled, recording])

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

  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (disabled || busy || (e.button ?? 0) !== 0) return
    e.preventDefault()
    if (recording && tapMode.current) {
      setTap(false)
      void voice.stop()
      return
    }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    downAt.current = Date.now()
    setTap(false)
    void voice.start()
  }

  function onPointerUp() {
    if (!downAt.current) return
    const held = Date.now() - downAt.current
    downAt.current = 0
    if (held < TAP_MS) setTap(true) // quick tap: keep recording until the next tap
    else void voice.stop()
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat) return
    e.preventDefault()
    if (disabled || busy) return
    if (recording) {
      setTap(false)
      void voice.stop()
    } else {
      setTap(true)
      void voice.start()
    }
  }

  const label = recording
    ? tapping
      ? 'Tap to stop'
      : 'Recording... let go when done'
    : busy
      ? `Transcribing with ${engine === 'gemini' ? 'Gemini' : 'Wispr Flow'}...`
      : 'Hold to speak'

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label="Answer out loud"
        className={`rounded-2xl border-2 p-4 transition-colors ${
          recording ? 'border-red-500 bg-red-50' : 'border-sky-200 bg-sky-50/70'
        }`}
      >
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:gap-5">
          <button
            type="button"
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
            onContextMenu={(e) => e.preventDefault()}
            disabled={disabled || busy}
            aria-pressed={recording}
            aria-label={label}
            className={`relative flex h-24 w-24 shrink-0 touch-none select-none items-center justify-center rounded-full text-white shadow-lg transition-transform focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink-800 disabled:opacity-60 ${
              recording ? 'scale-110 bg-red-600' : 'bg-ink-950 hover:bg-ink-800'
            }`}
          >
            {recording && (
              <span className="absolute inset-0 animate-ping rounded-full bg-red-500 opacity-40" />
            )}
            {busy ? (
              <span className="h-9 w-9 animate-spin rounded-full border-4 border-white/40 border-t-white" />
            ) : (
              <MicIcon />
            )}
          </button>

          <div className="flex w-full flex-1 flex-col items-center gap-2 sm:items-start">
            <p className="text-lg font-semibold" aria-live="polite">
              {label}
            </p>
            <LevelMeter level={voice.level} active={recording} />
            <p className="flex items-start gap-1.5 text-sm text-ink-600">
              <WaveIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Your voice is turned into text by{' '}
                <strong className="text-ink-950">
                  {engine === 'gemini' ? 'Gemini (stand-in for Wispr Flow)' : 'Wispr Flow'}
                </strong>
              </span>
            </p>
          </div>

          <label className="flex flex-col gap-1 text-sm text-ink-600 sm:self-start">
            Language
            <select
              value={lang}
              onChange={(e) => onLang(e.target.value as VoiceLang)}
              disabled={recording || busy}
              className="min-h-12 rounded-xl border border-slate-200 bg-white px-3 text-ink-950"
            >
              <option value="auto">Any language (auto)</option>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name === l.native ? l.name : `${l.name} · ${l.native}`}
                </option>
              ))}
            </select>
          </label>
        </div>

        {voice.last && !voice.error && (
          <p className="mt-3 text-center text-sm text-ink-600 sm:text-left">
            ✓ Transcribed by {voice.last.engine === 'wispr' ? 'Wispr Flow' : 'Gemini'} in{' '}
            {(voice.last.ms / 1000).toFixed(1)} s
            {voice.last.language && ` · ${languageName(voice.last.language)}`}
          </p>
        )}
        {voice.error && (
          <div
            role="alert"
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-ink-950"
          >
            <span>{voice.error}</span>
            {voice.canRetry && (
              <button
                type="button"
                onClick={voice.retry}
                className="min-h-12 rounded-xl bg-ink-950 px-4 font-semibold text-white"
              >
                Retry
              </button>
            )}
          </div>
        )}
      </section>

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
          rows={4}
          disabled={disabled}
          aria-describedby="answer-hint"
          placeholder="Your spoken words appear here."
          className="field py-3 text-lg disabled:bg-slate-50"
        />
        <p id="answer-hint" className="text-sm text-ink-600">
          Speak in any language you like; your teacher reads it in English. Fix a misheard word if
          you need to. Typed text is marked as typed in the report.
        </p>
      </div>
    </div>
  )
}

function LevelMeter({ level, active }: { level: number; active: boolean }) {
  const bars = [0.25, 0.5, 0.8, 1, 0.8, 0.5, 0.25]
  return (
    <div className="flex h-8 items-center gap-1" aria-hidden="true">
      {bars.map((w, i) => (
        <span
          key={i}
          className={`w-2 rounded-full transition-[height] duration-100 ${active ? 'bg-red-500' : 'bg-sky-300'}`}
          style={{ height: `${active ? Math.max(12, Math.min(100, level * w * 140)) : 12}%` }}
        />
      ))}
    </div>
  )
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" className="relative h-10 w-10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8" />
    </svg>
  )
}
