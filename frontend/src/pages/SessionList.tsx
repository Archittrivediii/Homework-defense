import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { Layout } from '../components/Layout'
import { StatusBadge } from '../components/VerdictBadge'
import type { SessionSummary } from '../types'

export default function SessionList() {
  const [rows, setRows] = useState<SessionSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    api.listSessions().then(setRows, (e: Error) => setError(e.message))
  }, [])

  return (
    <Layout>
      <h1 className="mb-4 text-2xl font-bold">Past sessions</h1>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {rows?.length === 0 && <p className="text-slate-600">No sessions yet.</p>}
      <ul className="flex flex-col gap-3">
        {rows?.map((s) => (
          <li key={s.session_id}>
            <Link
              to={`/report/${s.session_id}`}
              className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 hover:bg-slate-100"
            >
              <span>
                <span className="block font-semibold">{s.student_name}</span>
                <span className="text-sm text-slate-600">
                  {new Date(s.created_at).toLocaleString()}
                </span>
              </span>
              <StatusBadge status={s.overall_status} />
            </Link>
          </li>
        ))}
      </ul>
    </Layout>
  )
}
