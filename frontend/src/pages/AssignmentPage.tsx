import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError } from '../api'
import { btnPrimary, Layout } from '../components/Layout'
import { shareUrl, ShareLink } from '../components/ShareLink'
import { StatusBadge } from '../components/VerdictBadge'
import type { AssignmentDetail } from '../types'
import { StatusCounts } from './DashboardPage'

export default function AssignmentPage() {
  const { id = '' } = useParams()
  const [a, setA] = useState<AssignmentDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const navigate = useNavigate()

  useEffect(() => {
    api.getAssignment(id).then(setA, (e: unknown) =>
      setError(e instanceof ApiError ? e.message : 'Could not load this assignment.'),
    )
  }, [id])

  const toggle = (sid: string) =>
    setPicked((p) => (p.includes(sid) ? p.filter((x) => x !== sid) : [...p, sid].slice(-2)))

  async function remove() {
    if (!a || !window.confirm(`Delete "${a.title}" and all ${a.total} student reports?`)) return
    try {
      await api.deleteAssignment(a.id)
      navigate('/dashboard', { replace: true })
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not delete.')
    }
  }

  return (
    <Layout wide>
      <Link to="/dashboard" className="text-slate-600 hover:underline">
        ← All assignments
      </Link>
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}
      {!a && !error && <p className="mt-6 text-slate-600">Loading...</p>}
      {a && (
        <div className="mt-4 flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <h1 className="text-3xl font-bold">{a.title}</h1>
            <StatusCounts a={a} />
          </div>

          <section className="flex flex-col gap-2">
            <h2 className="font-semibold">Student link</h2>
            <ShareLink code={a.code} />
            <a href={shareUrl(a.code)} target="_blank" rel="noreferrer" className="text-sm text-blue-700 hover:underline">
              Open the student view in a new tab
            </a>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold">Students</h2>
              {a.sessions.length > 1 && (
                <p className="text-sm text-slate-600">Tick two students to compare them side by side.</p>
              )}
            </div>
            {a.sessions.length === 0 && (
              <p className="rounded-xl bg-slate-50 p-4 text-slate-600">
                No one has defended yet. Share the link above with your students.
              </p>
            )}
            <ul className="flex flex-col gap-2">
              {a.sessions.map((s) => (
                <li key={s.session_id} className="flex items-stretch gap-2 rounded-xl bg-slate-50">
                  <label className="flex min-h-12 min-w-12 cursor-pointer items-center justify-center pl-3">
                    <input
                      type="checkbox"
                      checked={picked.includes(s.session_id)}
                      onChange={() => toggle(s.session_id)}
                      aria-label={`Compare ${s.student_name}`}
                      className="h-5 w-5 accent-blue-700"
                    />
                  </label>
                  <Link
                    to={`/report/${s.session_id}`}
                    className="flex flex-1 flex-wrap items-center justify-between gap-3 rounded-r-xl p-4 hover:bg-slate-100"
                  >
                    <span>
                      <span className="block font-semibold">{s.student_name}</span>
                      <span className="text-sm text-slate-600">
                        {new Date(s.created_at).toLocaleString()}
                        {s.answered > 0 && ` · ${s.spoken_answers} of ${s.answered} answers spoken`}
                      </span>
                    </span>
                    <StatusBadge status={s.overall_status} />
                  </Link>
                </li>
              ))}
            </ul>
            {a.sessions.length > 1 && (
              <button
                type="button"
                className={`${btnPrimary} self-start`}
                disabled={picked.length !== 2}
                onClick={() => navigate(`/compare?a=${picked[0]}&b=${picked[1]}`)}
              >
                {picked.length === 2 ? 'Compare side by side' : `Pick ${2 - picked.length} more to compare`}
              </button>
            )}
          </section>

          <button type="button" onClick={remove} className="self-start text-sm font-semibold text-red-700 hover:underline">
            Delete assignment
          </button>
        </div>
      )}
    </Layout>
  )
}
