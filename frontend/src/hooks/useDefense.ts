import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react'
import { api, ApiError } from '../api'
import { speak } from '../lib/speech'
import type { AnswerRequest, Question } from '../types'

export const ANSWER_MS = 30_000
/** After time is up, wait briefly: Wispr Flow inserts text when the student stops speaking,
 *  so the last sentence can land just after zero. */
export const GRACE_MS = 1500
export const MIN_WORDS = 3
const RETRY_MIN_REMAINING_MS = 3000

export const SHORT_ANSWER_NOTICE = "I didn't catch that, please say it again."

/** reading: question is being read aloud, timer not running.
 *  listening: timer running. grace: time is up, collecting late dictation. finished: all sent. */
export type Phase = 'reading' | 'listening' | 'grace' | 'finished'

export interface SendState {
  status: 'sending' | 'done' | 'error'
  error?: string
  body: AnswerRequest
}

const now = () => performance.now()
export const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length

/** Max wait for a recording in progress to be transcribed before the answer is sent anyway. */
export const SETTLE_TIMEOUT_MS = 15_000

/** Returns a promise while a recording or transcription is in flight, else null. */
export type SettleFn = () => Promise<void> | null

export function useDefense(
  sessionId: string,
  questions: Question[],
  startIndex = 0,
  settleRef?: MutableRefObject<SettleFn>,
) {
  const [index, setIndex] = useState(startIndex)
  const [phase, setPhase] = useState<Phase>(questions.length > startIndex ? 'reading' : 'finished')
  const [text, setTextState] = useState('')
  const [remainingMs, setRemainingMs] = useState(ANSWER_MS)
  const [notice, setNotice] = useState<string | null>(null)
  const [sends, setSends] = useState<Record<string, SendState>>({})
  /** True while waiting for the voice transcript before sending. */
  const [settling, setSettling] = useState(false)

  // Refs hold values the timers read, so callbacks never see stale state.
  const textRef = useRef('')
  const startRef = useRef<number | null>(null)
  const firstTextRef = useRef<number | null>(null)
  const retryUsedRef = useRef(false)
  const finishedRef = useRef(false)
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const cancelSpeechRef = useRef<() => void>(() => {})
  const sendsRef = useRef(sends)
  sendsRef.current = sends
  const indexRef = useRef(index)
  indexRef.current = index

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
    if (intervalRef.current) clearInterval(intervalRef.current)
    intervalRef.current = null
  }

  const send = useCallback(
    (body: AnswerRequest) => {
      const qid = body.question_id
      setSends((s) => ({ ...s, [qid]: { status: 'sending', body } }))
      api.submitAnswer(sessionId, body).then(
        () => setSends((s) => ({ ...s, [qid]: { status: 'done', body } })),
        (err: unknown) =>
          setSends((s) => ({
            ...s,
            [qid]: {
              status: 'error',
              body,
              error: err instanceof ApiError ? err.message : 'Could not send this answer.',
            },
          })),
      )
    },
    [sessionId],
  )

  const retry = useCallback(
    (questionId: string) => {
      const st = sendsRef.current[questionId]
      if (st && st.status === 'error') send(st.body)
    },
    [send],
  )

  /** Wait for any recording/transcription, then run `then`. Synchronous when nothing is pending. */
  const afterSettle = useCallback(
    (then: () => void) => {
      const pending = settleRef?.current() ?? null
      if (!pending) return then()
      setSettling(true)
      const cap = new Promise<void>((r) => setTimeout(r, SETTLE_TIMEOUT_MS))
      Promise.race([pending, cap])
        .catch(() => {})
        .then(() => {
          setSettling(false)
          then()
        })
    },
    [settleRef],
  )

  const complete = useCallback(
    (reason: 'next' | 'timeout') => {
      const i = indexRef.current
      const q = questions[i]
      const answer = textRef.current.trim()
      const started = startRef.current
      send({
        question_id: q.id,
        answer_text: answer,
        first_word_ms: answer && firstTextRef.current !== null ? Math.round(firstTextRef.current) : null,
        total_ms: reason === 'timeout' ? ANSWER_MS : started === null ? 0 : Math.round(now() - started),
      })
      if (i + 1 < questions.length) setIndex(i + 1)
      else setPhase('finished')
    },
    [questions, send],
  )

  const finish = useCallback(
    (reason: 'next' | 'timeout') => {
      if (finishedRef.current) return
      finishedRef.current = true
      clearTimers()
      cancelSpeechRef.current()
      afterSettle(() => complete(reason))
    },
    [afterSettle, complete],
  )

  const startTimer = useCallback(() => {
    if (startRef.current !== null || finishedRef.current) return
    cancelSpeechRef.current()
    startRef.current = now()
    setPhase('listening')
    intervalRef.current = setInterval(() => {
      const rem = Math.max(0, ANSWER_MS - (now() - (startRef.current ?? now())))
      setRemainingMs(rem)
      if (rem <= 0) {
        if (intervalRef.current) clearInterval(intervalRef.current)
        intervalRef.current = null
        setPhase('grace')
        setNotice("Time's up")
        cancelSpeechRef.current = speak("Time's up")
        timersRef.current.push(setTimeout(() => finish('timeout'), GRACE_MS))
      }
    }, 200)
  }, [finish])

  // New question: reset, read it aloud, then start the timer.
  useEffect(() => {
    if (index >= questions.length) return
    textRef.current = ''
    startRef.current = null
    firstTextRef.current = null
    retryUsedRef.current = false
    finishedRef.current = false
    setTextState('')
    setRemainingMs(ANSWER_MS)
    setNotice(null)
    setPhase('reading')
    cancelSpeechRef.current = speak(questions[index].text, startTimer)
    return () => {
      clearTimers()
      cancelSpeechRef.current()
    }
  }, [index, questions, startTimer])

  /** The student started speaking (pressed the record button). This is the true
   *  "first word" time, unlike dictation, where text only appears after they stop. */
  const markSpeaking = useCallback(() => {
    if (finishedRef.current) return
    if (startRef.current === null) startTimer()
    if (firstTextRef.current === null)
      firstTextRef.current = startRef.current === null ? 0 : now() - startRef.current
  }, [startTimer])

  const setText = useCallback(
    (v: string) => {
      textRef.current = v
      setTextState(v)
      if (v.trim() && firstTextRef.current === null) {
        // Text arrived (Wispr Flow, mic or typing). If the timer had not started yet,
        // the student began answering during the read-aloud: start it now.
        if (startRef.current === null) {
          startTimer()
          firstTextRef.current = 0
        } else {
          firstTextRef.current = now() - startRef.current
        }
      }
      if (wordCount(v) >= MIN_WORDS) setNotice((n) => (n === SHORT_ANSWER_NOTICE ? null : n))
    },
    [startTimer],
  )

  const appendText = useCallback(
    (t: string) => {
      const cur = textRef.current.trim()
      setText(cur ? `${cur} ${t}` : t)
    },
    [setText],
  )

  const nextNow = useCallback(() => {
    if (finishedRef.current) return
    const remaining = startRef.current === null ? ANSWER_MS : ANSWER_MS - (now() - startRef.current)
    if (
      wordCount(textRef.current) < MIN_WORDS &&
      !retryUsedRef.current &&
      remaining > RETRY_MIN_REMAINING_MS
    ) {
      retryUsedRef.current = true
      setNotice(SHORT_ANSWER_NOTICE)
      startTimer()
      return
    }
    finish('next')
  }, [finish, startTimer])

  // Next while recording: stop, wait for the transcript, then check it like any answer.
  const next = useCallback(() => {
    if (finishedRef.current || settling) return
    afterSettle(nextNow)
  }, [afterSettle, nextNow, settling])

  const pending = questions.slice(startIndex)
  const allSent = phase === 'finished' && pending.every((q) => sends[q.id]?.status === 'done')

  return {
    index,
    question: questions[index] as Question | undefined,
    phase,
    text,
    setText,
    appendText,
    markSpeaking,
    settling,
    remainingMs,
    notice,
    next,
    startNow: startTimer,
    sends,
    retry,
    allSent,
    pending,
  }
}
