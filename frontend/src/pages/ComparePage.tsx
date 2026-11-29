import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, ApiError } from '../api'
import { btnSecondary, Layout } from '../components/Layout'
import { ReportView } from '../components/ReportView'
import type { Report } from '../types'

/** Two reports side by side on wide screens, stacked on phones. */
export default function ComparePage() {
  const [params] = useSearchParams()
  const key = [params.get('a'), params.get('b')].filter(Boolean).join(',')
  const [reports, setReports] = useState<Report[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const ids = key.split(',').filter(Boolean)
    if (ids.length !== 2) {
      setError('Pick two sessions to compare.')
      return
    }
    Promise.all(ids.map((id) => api.getReport(id))).then(setReports, (e: unknown) =>
      setError(e instanceof ApiError ? e.message : 'Could not load these reports.'),
    )
  }, [key])

  return (
    <Layout wide>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Compare sessions</h1>
        <Link to="/dashboard" className={`${btnSecondary} inline-flex items-center`}>
          Back to dashboard
        </Link>
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}
      {!reports && !error && (
        <div role="status" className="py-24 text-center text-slate-600">
          Loading reports...
        </div>
      )}
      {reports && (
        <div className="grid gap-8 lg:grid-cols-2">
          {reports.map((r) => (
            <section key={r.session_id} className="rounded-2xl border border-slate-200 p-4">
              <ReportView report={r} />
            </section>
          ))}
        </div>
      )}
    </Layout>
  )
}
