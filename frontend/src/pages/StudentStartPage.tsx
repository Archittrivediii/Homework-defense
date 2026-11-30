import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, ApiError } from '../api'
import { btnPrimary, Layout } from '../components/Layout'
import type { AssignmentPublic } from '../types'
import { WaveIcon } from '../components/WaveIcon'
import { getMicStream } from '../lib/recorder'

const MAX_NAME = 80
const MAX_SUBMISSION = 8000

export default function StudentStartPage() {
  const { code = '' } = useParams()
  const [assignment, setAssignment] = useState<AssignmentPublic | null>(null)
  const [badLink, setBadLink] = useState(false)
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  const [engine, setEngine] = useState<'wispr' | 'gemini' | 'none' | null>(null)
  useEffect(() => {
    api.getPublicAssignment(code).then(setAssignment, () => setBadLink(true))
    api.getConfig().then((c) => setEngine(c.transcriber), () => setEngine(null))
  }, [code])

  const canStart = !!assignment && name.trim().length > 0 && text.trim().length >= 20 && !loading

  async function start(e: FormEvent) {
    e.preventDefault()
    if (!canStart) return
    setLoading(true)
    setError(null)
    // Ask for the mic now, on this click, so the first answer can start instantly.
    // Still start the defense if it is refused: the defense screen explains how to fix it.
    getMicStream().catch(() => {})
    try {
      const res = await api.createSession(code, name.trim(), text)
      navigate(`/defense/${res.session_id}`, { state: { questions: res.questions } })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please retry.')
      setLoading(false)
    }
  }

  return (
    <Layout hideSignIn>
      {badLink ? (
        <section role="alert" className="rounded-xl bg-amber-50 p-6">
          <h1 className="display text-2xl sm:text-3xl">This link doesn't work</h1>
          <p className="mt-2 text-ink-800">
            Check the link or the 6-letter code with your teacher. Codes look like <strong>K7P2QX</strong>.
          </p>
        </section>
      ) : loading ? (
        <div role="status" className="flex flex-col items-center gap-4 py-24 text-ink-600">
          <span className="h-10 w-10 animate-spin rounded-full border-4 border-sky-200 border-t-ink-950" />
          Reading your assignment...
        </div>
      ) : (
        <form onSubmit={start} className="flex flex-col gap-5">
          <div>
            {assignment && (
              <p className="eyebrow mb-3 w-fit normal-case tracking-normal">
                {assignment.teacher_name ? `${assignment.teacher_name} · ` : ''}
                {assignment.title}
              </p>
            )}
            <h1 className="display text-2xl sm:text-3xl">Defend your assignment, out loud</h1>
            <p className="mt-1 text-ink-600">
              Paste your work, then explain it in your own voice.
            </p>
          </div>

          <ol className="grid gap-3 rounded-2xl bg-sky-50 p-4 sm:grid-cols-3" aria-label="How it works">
            {[
              ['1', 'Paste your work', 'Code, a solution or an essay.'],
              ['2', 'Get 4 questions', 'About your own submission, 30 seconds each.'],
              ['3', 'Answer by voice', 'Hold the mic and speak, in any language. Wispr Flow turns your voice into text.'],
            ].map(([n, title, body]) => (
              <li key={n} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink-950 font-bold text-white">
                  {n === '3' ? <WaveIcon /> : n}
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="text-sm text-ink-600">{body}</span>
                </span>
              </li>
            ))}
          </ol>

          {assignment?.question && (
            <section className="card flex flex-col gap-2 p-5" aria-label="Your teacher's question">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-600">
                Your teacher's question
              </h2>
              <p className="whitespace-pre-wrap text-ink-950">{assignment.question}</p>
            </section>
          )}

          <label className="flex flex-col gap-2">
            <span className="font-semibold">Your name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={MAX_NAME}
              autoComplete="name"
              className="field"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="flex items-baseline justify-between font-semibold">
              Your assignment
              <span className="text-sm font-normal text-ink-600">
                {text.length.toLocaleString()} / {MAX_SUBMISSION.toLocaleString()}
              </span>
            </span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={MAX_SUBMISSION}
              rows={12}
              spellCheck={false}
              placeholder="Paste your code, solution or essay here"
              className="field py-3 font-mono text-base"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
              {error}
            </p>
          )}

          <button type="submit" className={`${btnPrimary} w-full`} disabled={!canStart}>
            Start defense
          </button>

          <div className="card-soft flex flex-col gap-1 p-4 text-sm text-ink-600">
            <p className="font-semibold text-ink-950">Privacy</p>
            <p>
              Your voice is turned into text by{' '}
              {engine === 'gemini' ? 'Google Gemini' : 'Wispr Flow'}, then the recording is discarded.
              Your work and answers are checked, and translated to English if needed, by Google
              Gemini.
            </p>
            <p>
              We store your name, your assignment and the text of your answers (plus the English
              translation) so your teacher can read the report. No audio is stored. Your browser will
              ask to use your microphone.
            </p>
          </div>
        </form>
      )}
    </Layout>
  )
}
