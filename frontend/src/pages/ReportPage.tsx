// Phase 3: full report cards. Placeholder shows the overall status.
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../api'
import { Layout } from '../components/Layout'
import { StatusBadge } from '../components/VerdictBadge'
import type { Report } from '../types'

export default function ReportPage() {
  const { id = '' } = useParams()
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    api.getReport(id).then(setReport, (e: Error) => setError(e.message))
  }, [id])

  return (
    <Layout>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {report && (
        <>
          <h1 className="text-2xl font-bold">{report.student_name}</h1>
          <div className="my-3"><StatusBadge status={report.overall_status} /></div>
          <p className="rounded-xl bg-slate-50 p-4 text-slate-600">
            This report suggests where to talk to the student. It is not proof of misconduct.
          </p>
        </>
      )}
    </Layout>
  )
}
