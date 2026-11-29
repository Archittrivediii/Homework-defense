import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError } from '../api'
import { AnswerBox } from '../components/AnswerBox'
import { btnPrimary, btnSecondary, Layout } from '../components/Layout'
import { Timer } from '../components/Timer'
import { ANSWER_MS, useDefense, type SendState, type SettleFn } from '../hooks/useDefense'
import { useVoice } from '../hooks/useVoice'
import { useAuth } from '../auth/AuthProvider'
import { releaseMic } from '../lib/recorder'
import type { Question, VoiceLang } from '../types'

interface Loaded {
  questions: Question[]
  startIndex: number
}

/** Loads questions from navigation state, or from the backend after a page reload. */
export default function DefensePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const stateQs = (useLocation().state as { questions?: Question[] } | null)?.questions
  const [loaded, setLoaded] = useState<Loaded | null>(
    stateQs?.length ? { questions: stateQs, startIndex: 0 } : null,
  )
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (loaded) return
    api.getProgress(id).then(
      (p) => {
        const start = p.questions.findIndex((q) => !p.answered_question_ids.includes(q.id))
        if (start === -1) navigate('/done', { replace: true })
        else setLoaded({ questions: p.questions, startIndex: start })
      },
      (e: unknown) => setError(e instanceof ApiError ? e.message : 'Could not load this defense.'),
    )
  }, [id, loaded, navigate])

  if (error)
    return (
      <Layout hideSignIn>
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
          {error}
        </p>
      </Layout>
    )
  if (!loaded)
    return (
      <Layout hideSignIn>
        <Spinner label="Loading your questions..." />
      </Layout>
    )
  return <Defense sessionId={id} {...loaded} />
}

function Defense({ sessionId, questions, startIndex }: { sessionId: string } & Loaded) {
  const settleRef = useRef<SettleFn>(() => null)
  const d = useDefense(sessionId, questions, startIndex, settleRef)
  const [lang, setLang] = useState<VoiceLang>('auto')
  const [engine, setEngine] = useState<'wispr' | 'gemini' | 'none' | null>(null)
  const voice = useVoice({
    sessionId,
    questionId: d.question?.id,
    lang,
    onText: d.appendText,
    onStart: d.markSpeaking,
  })
  settleRef.current = voice.settle
  const navigate = useNavigate()

  useEffect(() => {
    api.getConfig().then((c) => setEngine(c.transcriber), () => setEngine(null))
    return () => releaseMic() // turn the mic light off when the defense ends
  }, [])

  const { user } = useAuth()
  useEffect(() => {
    // Students finish on a thank-you page; a signed-in teacher trying their own link sees the report.
    if (d.allSent) navigate(user ? `/report/${sessionId}` : '/done', { replace: true })
  }, [d.allSent, navigate, sessionId, user])

  if (d.phase === 'finished') return <Finishing d={d} questions={questions} />

  const q = d.question!
  const running = d.phase === 'listening'
  const isLast = d.index === questions.length - 1
  const prevFailed = Object.entries(d.sends).filter(([, s]) => s.status === 'error')

  return (
    <Layout hideSignIn>
      <div className="flex flex-col gap-6">
        <p className="font-semibold text-slate-600" aria-live="polite">
          Question {q.position} of {questions.length}
        </p>

        {/* Phones: question first, then timer and status in a row. Wider: timer beside it. */}
        <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-start sm:gap-5">
          <Timer remainingMs={d.remainingMs} totalMs={ANSWER_MS} running={running} />
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold leading-snug sm:text-[28px]">{q.text}</h1>
            <StatusLine phase={d.phase} />
          </div>
        </div>

        {d.phase === 'reading' && (
          <button type="button" onClick={d.startNow} className={`${btnSecondary} self-start`}>
            Skip reading, start timer
          </button>
        )}

        {d.notice && (
          <p
            role="alert"
            className={`rounded-xl p-4 text-lg font-semibold ${
              d.phase === 'grace' ? 'bg-slate-100 text-slate-900' : 'bg-amber-50 text-slate-900'
            }`}
          >
            {d.notice}
          </p>
        )}

        <AnswerBox
          key={q.id}
          value={d.text}
          onChange={d.setText}
          voice={voice}
          lang={lang}
          onLang={setLang}
          engine={engine}
          focusKey={`${q.id}-${d.notice ?? ''}-${d.phase}`}
        />

        {/* Sticky on phones so Next stays under the thumb while the keyboard or text grows. */}
        <div className="sticky bottom-0 -mx-4 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:flex sm:justify-end sm:bg-transparent sm:p-0">
          <button
            type="button"
            onClick={d.next}
            disabled={d.phase === 'grace' || d.settling}
            className={`${btnPrimary} w-full sm:w-auto`}
          >
            {d.settling ? 'Getting your words...' : isLast ? 'Finish' : 'Next question'}
          </button>
        </div>

        {prevFailed.length > 0 && (
          <div className="rounded-xl bg-red-50 p-4 text-red-700">
            {prevFailed.length === 1 ? 'An earlier answer' : 'Some earlier answers'} could not be
            sent yet. They are kept safely here and you can retry at the end.
          </div>
        )}
      </div>
    </Layout>
  )
}

function StatusLine({ phase }: { phase: string }) {
  if (phase === 'reading') return <p className="text-slate-600">Reading the question aloud...</p>
  if (phase === 'listening')
    return (
      <p className="flex items-center gap-2 font-semibold text-blue-700">
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-400 opacity-75" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-blue-700" />
        </span>
        Your turn: hold the mic button and answer out loud
      </p>
    )
  if (phase === 'grace') return <p className="font-semibold text-slate-900">Time's up</p>
  return null
}

function Finishing({
  d,
  questions,
}: {
  d: ReturnType<typeof useDefense>
  questions: Question[]
}) {
  const anyError = d.pending.some((q) => d.sends[q.id]?.status === 'error')
  return (
    <Layout hideSignIn>
      <div className="flex flex-col gap-5">
        <h1 className="text-2xl font-bold">
          {anyError ? 'Some answers need another try' : 'Scoring your answers...'}
        </h1>
        <ul className="flex flex-col gap-3">
          {d.pending.map((q) => (
            <FinishRow
              key={q.id}
              n={q.position}
              total={questions.length}
              state={d.sends[q.id]}
              onRetry={() => d.retry(q.id)}
            />
          ))}
        </ul>
        {!anyError && (
          <p className="text-slate-600">Your answers go to your teacher when this is done.</p>
        )}
      </div>
    </Layout>
  )
}

function FinishRow({
  n,
  total,
  state,
  onRetry,
}: {
  n: number
  total: number
  state?: SendState
  onRetry: () => void
}) {
  return (
    <li className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
      <span>
        Answer {n} of {total}
        {state?.status === 'error' && (
          <span className="block text-sm text-red-700">{state.error}</span>
        )}
      </span>
      {state?.status === 'done' && <span className="font-semibold text-green-700">Saved</span>}
      {(!state || state.status === 'sending') && (
        <span className="h-6 w-6 animate-spin rounded-full border-4 border-blue-200 border-t-blue-700" aria-label="Sending" />
      )}
      {state?.status === 'error' && (
        <button type="button" onClick={onRetry} className={btnPrimary}>
          Retry
        </button>
      )}
    </li>
  )
}

function Spinner({ label }: { label: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-4 py-24 text-slate-600">
      <span className="h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-700" />
      {label}
    </div>
  )
}
