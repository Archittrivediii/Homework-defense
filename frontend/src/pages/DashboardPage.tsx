import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError } from '../api'
import { teacherName, useAuth } from '../auth/AuthProvider'
import { btnPrimary, btnSecondary, Layout } from '../components/Layout'
import { ShareLink } from '../components/ShareLink'
import type { AssignmentSummary } from '../types'

const err = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please retry.')

export default function DashboardPage() {
  const { user } = useAuth()
  const [rows, setRows] = useState<AssignmentSummary[] | null>(null)
  const [title, setTitle] = useState('')
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.listAssignments().then(setRows, (e) => setError(err(e)))
  }, [])

  async function create(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setBusy(true)
    setError(null)
    try {
      const a = await api.createAssignment(title.trim(), question.trim())
      setRows((r) => [a, ...(r ?? [])])
      setTitle('')
      setQuestion('')
    } catch (e) {
      setError(err(e))
    }
    setBusy(false)
  }

  async function loadDemo() {
    setBusy(true)
    try {
      const a = await api.loadDemo()
      setRows((r) => [a, ...(r ?? [])])
    } catch (e) {
      setError(err(e))
    }
    setBusy(false)
  }

  return (
    <Layout wide>
      <div className="flex flex-col gap-8">
        <div>
          <span className="eyebrow mb-3 w-fit">Teacher dashboard</span>
          <h1 className="display text-3xl sm:text-4xl">Hi, {teacherName(user)}</h1>
          <p className="mt-1 text-ink-600">
            Create an assignment, share its link, and see who to talk to. Students can answer in any
            language; you read every answer in English.
          </p>
        </div>

        <form onSubmit={create} className="card flex flex-col gap-4 p-5" aria-label="New assignment">
          <h2 className="text-lg font-semibold">New assignment</h2>
          <label className="flex flex-col gap-2">
            <span className="font-semibold">Title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="e.g. Assignment 4: Class marks report"
              className="field"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="flex items-baseline justify-between font-semibold">
              Question
              <span className="text-sm font-normal text-ink-400">Optional · {question.length.toLocaleString()} / 4,000</span>
            </span>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={4000}
              rows={4}
              placeholder="What should students do? e.g. Write a Python program that stores the marks of a few students, prints each student's average and grade, and prints the topper."
              className="field py-3"
            />
            <span className="text-sm text-ink-600">
              Students see this before they paste their work. It also helps the AI ask how their work meets the task.
            </span>
          </label>
          <button type="submit" disabled={busy || !title.trim()} className={`${btnPrimary} self-start`}>
            Create and get link
          </button>
        </form>

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}

        {rows === null && !error && <p className="text-ink-600">Loading your assignments...</p>}

        {rows?.length === 0 && (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center">
            <p className="text-lg font-semibold">No assignments yet</p>
            <p className="mt-1 text-ink-600">
              Create one above, or load a sample class to see what a full report looks like.
            </p>
            <button type="button" onClick={loadDemo} disabled={busy} className={`${btnSecondary} mt-4`}>
              Load sample class
            </button>
          </div>
        )}

        <ul className="grid gap-4 md:grid-cols-2">
          {rows?.map((a) => (
            <li key={a.id} className="flex flex-col gap-3 card p-5">
              <div className="flex items-start justify-between gap-3">
                <Link to={`/dashboard/assignments/${a.id}`} className="text-lg font-semibold hover:underline">
                  {a.title}
                </Link>
                <span className="shrink-0 text-sm text-ink-600">
                  {a.total} student{a.total === 1 ? '' : 's'}
                </span>
              </div>
              {a.question && <p className="line-clamp-2 text-sm text-ink-600">{a.question}</p>}
              <StatusCounts a={a} />
              <ShareLink code={a.code} />
              <Link to={`/dashboard/assignments/${a.id}`} className="font-semibold text-sky-700 hover:underline">
                Open reports →
              </Link>
            </li>
          ))}
        </ul>

        {rows && rows.length > 0 && !rows.some((a) => a.title.startsWith('Sample:')) && (
          <button type="button" onClick={loadDemo} disabled={busy} className="self-start text-sm text-ink-600 hover:underline">
            Load a sample class to explore
          </button>
        )}
      </div>
    </Layout>
  )
}

export function StatusCounts({ a }: { a: AssignmentSummary }) {
  const items = [
    { n: a.needs_conversation, label: 'need a conversation', cls: 'bg-red-600 text-white' },
    { n: a.recommend_follow_up, label: 'follow-up', cls: 'bg-amber-500 text-ink-950' },
    { n: a.looks_consistent, label: 'consistent', cls: 'bg-green-600 text-white' },
    { n: a.in_progress, label: 'in progress', cls: 'bg-slate-200 text-ink-800' },
  ].filter((i) => i.n > 0)
  if (items.length === 0) return <p className="text-sm text-ink-600">No defenses yet. Share the link below.</p>
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((i) => (
        <span key={i.label} className={`rounded-full px-3 py-1 text-sm font-semibold ${i.cls}`}>
          {i.n} {i.label}
        </span>
      ))}
    </div>
  )
}
