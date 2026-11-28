import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, ApiError } from '../api'
import { btnPrimary, btnSecondary, Layout } from '../components/Layout'
import { DEMO_ASSIGNMENT } from '../demo'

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
            <h1 className="text-2xl font-bold">Defend your assignment</h1>
            <p className="mt-1 text-slate-600">
              Paste your work. You will get 4 questions about it, 30 seconds each, answered out loud.
            </p>
          </div>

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
            Privacy: we store your name, your assignment and the text of your answers so your teacher
            can read the report. No audio is recorded or stored.
          </p>
        </form>
      )}
    </Layout>
  )
}
