import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError } from '../api'
import { btnSecondary, Layout } from '../components/Layout'
import { ReportView } from '../components/ReportView'
import type { Report } from '../types'

const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : 'Could not load this report.')

export default function ReportPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setReport(null)
    setError(null)
    api.getReport(id).then(setReport, (e) => setError(errMsg(e)))
  }, [id])

  async function remove() {
    if (!report || !window.confirm(`Delete ${report.student_name}'s session and all answers?`)) return
    setDeleting(true)
    try {
      await api.deleteSession(id)
      navigate(report.assignment_id ? `/dashboard/assignments/${report.assignment_id}` : '/dashboard', {
        replace: true,
      })
    } catch (e) {
      setError(errMsg(e))
      setDeleting(false)
    }
  }

  return (
    <Layout>
      {error && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}
      {!report && !error && (
        <div role="status" className="py-24 text-center text-slate-600">
          Loading report...
        </div>
      )}
      {report && (
        <>
          <ReportView report={report} />
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to={report.assignment_id ? `/dashboard/assignments/${report.assignment_id}` : '/dashboard'}
              className={`${btnSecondary} inline-flex items-center`}
            >
              {report.assignment_title ? `Back to ${report.assignment_title}` : 'Back to dashboard'}
            </Link>
            <button
              type="button"
              onClick={remove}
              disabled={deleting}
              className="min-h-12 rounded-xl px-6 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Delete session
            </button>
          </div>
        </>
      )}
    </Layout>
  )
}
