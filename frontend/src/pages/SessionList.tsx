import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, ApiError } from '../api'
import { btnPrimary, Layout } from '../components/Layout'
import { StatusBadge } from '../components/VerdictBadge'
import type { SessionSummary } from '../types'

export default function SessionList() {
  const [rows, setRows] = useState<SessionSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const navigate = useNavigate()

  useEffect(() => {
    api.listSessions().then(setRows, (e: unknown) =>
      setError(e instanceof ApiError ? e.message : 'Could not load sessions.'),
    )
  }, [])

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-2)))

  return (
    <Layout>
      <h1 className="mb-1 display text-2xl sm:text-3xl">Past sessions</h1>
      <p className="mb-4 text-ink-600">Tick two sessions to compare them side by side.</p>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}
      {rows?.length === 0 && <p className="text-ink-600">No sessions yet.</p>}

      <ul className="flex flex-col gap-3">
        {rows?.map((s) => (
          <li key={s.session_id} className="flex items-stretch gap-2 rounded-xl bg-slate-50">
            <label className="flex min-h-12 min-w-12 cursor-pointer items-center justify-center pl-3">
              <input
                type="checkbox"
                checked={picked.includes(s.session_id)}
                onChange={() => toggle(s.session_id)}
                aria-label={`Compare ${s.student_name}`}
                className="h-5 w-5 accent-ink-950"
              />
            </label>
            <Link
              to={`/report/${s.session_id}`}
              className="flex flex-1 items-center justify-between gap-3 rounded-r-xl p-4 hover:bg-slate-100"
            >
              <span>
                <span className="block font-semibold">{s.student_name}</span>
                <span className="text-sm text-ink-600">
                  {new Date(s.created_at).toLocaleString()}
                </span>
              </span>
              <StatusBadge status={s.overall_status} />
            </Link>
          </li>
        ))}
      </ul>

      {rows && rows.length > 1 && (
        <div className="sticky bottom-0 mt-4 bg-white/90 py-3 backdrop-blur">
          <button
            type="button"
            className={`${btnPrimary} w-full`}
            disabled={picked.length !== 2}
            onClick={() => navigate(`/compare?a=${picked[0]}&b=${picked[1]}`)}
          >
            {picked.length === 2 ? 'Compare side by side' : `Pick ${2 - picked.length} more to compare`}
          </button>
        </div>
      )}
    </Layout>
  )
}
