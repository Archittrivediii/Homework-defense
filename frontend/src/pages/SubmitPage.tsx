import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, ApiError } from '../api'
import { btnPrimary, btnSecondary, Layout } from '../components/Layout'
import { WaveIcon } from '../components/WaveIcon'
import { DEMO_ASSIGNMENT } from '../demo'
import { getMicStream } from '../lib/recorder'

const MAX_NAME = 80
const MAX_SUBMISSION = 8000

export default function SubmitPage() {
  const [role, setRole] = useState<'student' | 'teacher'>('student')
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  const canStart = name.trim().length > 0 && text.trim().length >= 20 && !loading

  async function start(e: FormEvent) {
    e.preventDefault()
    if (!canStart) return
    setLoading(true)
    setError(null)
    // Ask for the mic now, on this click, so the first answer can start instantly.
    // Still start the defense if it is refused: the defense screen explains how to fix it.
    getMicStream().catch(() => {})
    try {
      const res = await api.createSession(name.trim(), text)
      navigate(`/defense/${res.session_id}`, { state: { questions: res.questions } })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please retry.')
      setLoading(false)
    }
  }

  return (
    <Layout>
      <div role="tablist" aria-label="I am a" className="mb-6 inline-flex rounded-xl bg-slate-100 p-1">
        {(['student', 'teacher'] as const).map((r) => (
          <button
            key={r}
            role="tab"
            aria-selected={role === r}
            onClick={() => setRole(r)}
            className={`min-h-12 rounded-lg px-5 font-semibold capitalize ${
              role === r ? 'bg-white text-blue-700 shadow' : 'text-slate-600'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      {role === 'teacher' ? (
        <section className="rounded-xl bg-slate-50 p-6">
          <h1 className="mb-2 text-2xl font-bold">Teacher view</h1>
          <p className="mb-6 text-slate-600">
            Each report suggests which students to talk to. It is not proof of misconduct.
          </p>
          <Link to="/sessions" className={`${btnPrimary} inline-flex items-center`}>
            See all sessions
          </Link>
        </section>
      ) : loading ? (
        <div role="status" className="flex flex-col items-center gap-4 py-24 text-slate-600">
          <span className="h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-700" />
          Reading your assignment...
        </div>
      ) : (
        <form onSubmit={start} className="flex flex-col gap-5">
          <div>
            <h1 className="text-2xl font-bold">Defend your assignment, out loud</h1>
            <p className="mt-1 text-slate-600">
              Paste your work, then explain it in your own voice.
            </p>
          </div>

          <ol className="grid gap-3 rounded-2xl bg-blue-50 p-4 sm:grid-cols-3" aria-label="How it works">
            {[
              ['1', 'Paste your work', 'Code, a solution or an essay.'],
              ['2', 'Get 4 questions', 'About your own submission, 30 seconds each.'],
              ['3', 'Answer by voice', 'Hold the mic and speak. Wispr Flow turns your voice into text.'],
            ].map(([n, title, body]) => (
              <li key={n} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-700 font-bold text-white">
                  {n === '3' ? <WaveIcon /> : n}
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="text-sm text-slate-600">{body}</span>
                </span>
              </li>
            ))}
          </ol>

          <label className="flex flex-col gap-2">
            <span className="font-semibold">Your name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={MAX_NAME}
              autoComplete="name"
              className="min-h-12 rounded-xl border border-slate-300 px-4 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="flex items-baseline justify-between font-semibold">
              Your assignment
              <span className="text-sm font-normal text-slate-600">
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
              className="rounded-xl border border-slate-300 p-4 font-mono text-base focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" className={btnSecondary} onClick={() => setText(DEMO_ASSIGNMENT)}>
              Load demo assignment
            </button>
            <button type="submit" className={`${btnPrimary} sm:flex-1`} disabled={!canStart}>
              Start defense
            </button>
          </div>

          <p className="text-sm text-slate-600">
            Privacy: your voice is sent to Wispr Flow to be turned into text, then discarded. We store
            only your name, your assignment and the text of your answers, so your teacher can read
            the report. The browser will ask to use your microphone.
          </p>
        </form>
      )}
    </Layout>
  )
}
