import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../api'
import { MicError, Recorder, type MicProblem } from '../lib/recorder'
import type { Transcriber, VoiceLang } from '../types'

export type VoiceState = 'idle' | 'starting' | 'recording' | 'transcribing' | 'error'

/** Recordings shorter than this are treated as an accidental tap. */
export const MIN_RECORDING_MS = 400
/** Safety stop, under the backend's 45 s limit. */
export const MAX_RECORDING_MS = 40_000

export const MIC_MESSAGES: Record<MicProblem, string> = {
  blocked:
    'Microphone access is blocked. Click the mic icon in the address bar, allow it, and try again. You can also type.',
  'no-device': 'No microphone was found. Plug one in, or type your answer.',
  unsupported: 'This browser cannot record audio. Try Chrome or Edge, or type your answer.',
  failed: 'The microphone could not start. Try again, or type your answer.',
}

export interface LastTranscript {
  engine: Transcriber
  ms: number
  language: string | null
}

export function useVoice(opts: {
  sessionId: string
  questionId: string | undefined
  lang: VoiceLang
  /** Called with each new transcript, to append to the answer. */
  onText: (text: string) => void
  /** Called when recording starts (the student began speaking). */
  onStart: () => void
}) {
  const [state, setState] = useState<VoiceState>('idle')
  const [level, setLevel] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [last, setLast] = useState<LastTranscript | null>(null)
  const [canRetry, setCanRetry] = useState(false)

  const optsRef = useRef(opts)
  optsRef.current = opts
  const recRef = useRef<Recorder | null>(null)
  const stateRef = useRef<VoiceState>('idle')
  const pendingRef = useRef<Promise<void> | null>(null)
  const startingRef = useRef<Promise<void> | null>(null)
  const failedRef = useRef<Blob | null>(null)
  const startedAtRef = useRef(0)
  const capRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const set = (s: VoiceState) => {
    stateRef.current = s
    setState(s)
  }

  const recorder = () => {
    if (!recRef.current) {
      recRef.current = new Recorder()
      recRef.current.onLevel = setLevel
    }
    return recRef.current
  }

  const send = useCallback(async (wav: Blob) => {
    const { sessionId, questionId, lang } = optsRef.current
    if (!questionId) return
    set('transcribing')
    try {
      const res = await api.transcribe(sessionId, questionId, wav, lang)
      failedRef.current = null
      setCanRetry(false)
      setLast({ engine: res.engine, ms: res.transcribe_ms, language: res.detected_language })
      if (res.text.trim()) optsRef.current.onText(res.text.trim())
      else setError("Wispr Flow didn't hear any words. Hold the button and speak again.")
      set('idle')
    } catch (e) {
      failedRef.current = wav
      setCanRetry(e instanceof ApiError ? e.retryable : true)
      setError(e instanceof ApiError ? e.message : 'Could not transcribe that. Please try again.')
      set('error')
    }
  }, [])

  const stop = useCallback((): Promise<void> | null => {
    if (capRef.current) clearTimeout(capRef.current)
    if (startingRef.current) {
      // Released before the mic finished starting: stop as soon as it has.
      const p = startingRef.current.then(() => stop() ?? undefined)
      pendingRef.current = p
      return p
    }
    if (stateRef.current !== 'recording') return pendingRef.current
    const p = (async () => {
      const { wav, ms } = await recorder().stop()
      if (ms < MIN_RECORDING_MS || Date.now() - startedAtRef.current < MIN_RECORDING_MS) {
        setError('Hold the button down while you speak, then let go.')
        set('idle')
        return
      }
      await send(wav)
    })().finally(() => {
      if (pendingRef.current === p) pendingRef.current = null
    })
    pendingRef.current = p
    return p
  }, [send])

  const start = useCallback(async () => {
    if (stateRef.current === 'recording' || stateRef.current === 'transcribing' || startingRef.current)
      return
    setError(null)
    set('starting')
    const p = (async () => {
      try {
        await recorder().start()
        startedAtRef.current = Date.now()
        set('recording')
        optsRef.current.onStart()
        capRef.current = setTimeout(() => void stop(), MAX_RECORDING_MS)
      } catch (e) {
        setError(MIC_MESSAGES[e instanceof MicError ? e.problem : 'failed'])
        set('error')
        setCanRetry(false)
      }
    })()
    startingRef.current = p
    await p
    startingRef.current = null
  }, [stop])

  const retry = useCallback(() => {
    const wav = failedRef.current
    if (!wav) return
    setError(null)
    const p = send(wav).finally(() => {
      if (pendingRef.current === p) pendingRef.current = null
    })
    pendingRef.current = p
  }, [send])

  /** For the defense flow: finish any recording/transcription before the answer is sent. */
  const settle = useCallback((): Promise<void> | null => {
    if (startingRef.current || stateRef.current === 'recording') return stop()
    return pendingRef.current
  }, [stop])

  // New question: reset the per-question status.
  useEffect(() => {
    setError(null)
    setLast(null)
    setCanRetry(false)
    failedRef.current = null
    if (stateRef.current === 'error') set('idle')
  }, [opts.questionId])

  useEffect(
    () => () => {
      if (capRef.current) clearTimeout(capRef.current)
      recRef.current?.cancel()
    },
    [],
  )

  return { state, level, error, last, canRetry, start, stop, retry, settle }
}

export type Voice = ReturnType<typeof useVoice>
