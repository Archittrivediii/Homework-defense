import type { OverallStatus, QuestionType, Report, ReportAnswer } from '../types'
import { StatusBadge, VerdictBadge } from './VerdictBadge'

export const DISCLAIMER =
  'This report suggests where to talk to the student. It is not proof of misconduct.'

const STATUS_ADVICE: Record<OverallStatus, string> = {
  looks_consistent: 'The answers match the submission. No follow-up is needed unless you have other reasons.',
  recommend_follow_up: 'Some answers were vague or only partly matched the work. A short chat could help.',
  needs_conversation:
    'Several answers did not explain the work. Talk with this student before grading; nervousness and dictation errors are possible.',
}

const TYPE_LABEL: Record<QuestionType, string> = {
  why_this_choice: 'Why this choice',
  counterfactual: 'What if',
  modify: 'Change it',
  other: 'Detail',
}

const secs = (ms: number) => `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`

/** With Wispr Flow the text usually appears in one burst when the student stops talking,
 *  so this is "when the answer appeared", not when they started speaking. */
export function timingText(a: ReportAnswer): string {
  if (a.answer_text === null) return 'Not answered yet'
  if (!a.answer_text) return a.total_ms ? `No answer in ${secs(a.total_ms)}` : 'No answer'
  const parts: string[] = []
  if (a.first_word_ms !== null) parts.push(`answer appeared after ${secs(a.first_word_ms)}`)
  if (a.total_ms !== null) parts.push(`${secs(a.total_ms)} in total`)
  const s = parts.join(', ')
  return s ? s[0].toUpperCase() + s.slice(1) : ''
}

export function ReportView({ report }: { report: Report }) {
  const scored = report.answers.filter((a) => a.verdict).length
  return (
    <article className="flex flex-col gap-5" aria-label={`Report for ${report.student_name}`}>
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">{report.student_name}</h2>
          <StatusBadge status={report.overall_status} />
        </div>
        <p className="text-sm text-slate-600">
          {new Date(report.created_at).toLocaleString()}
          {!report.overall_status && ` · ${scored} of ${report.answers.length} answers scored`}
        </p>
        {report.overall_status && (
          <p className="text-slate-900">{STATUS_ADVICE[report.overall_status]}</p>
        )}
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-600">
          {DISCLAIMER}
        </p>
      </header>

      <ol className="flex flex-col gap-4">
        {report.answers.map((a) => (
          <AnswerCard key={a.question.id} a={a} total={report.answers.length} />
        ))}
      </ol>

      <details className="rounded-xl bg-slate-50 p-4">
        <summary className="cursor-pointer font-semibold">Show the submission</summary>
        <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-mono text-sm text-slate-900">
          {report.submission_text}
        </pre>
      </details>
    </article>
  )
}

function AnswerCard({ a, total }: { a: ReportAnswer; total: number }) {
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="text-sm font-semibold text-slate-600">
          Question {a.question.position} of {total} · {TYPE_LABEL[a.question.type]}
        </span>
        <VerdictBadge verdict={a.verdict} />
      </div>
      <p className="text-lg font-semibold">{a.question.text}</p>

      <div>
        <h3 className="text-sm font-semibold text-slate-600">Student's answer</h3>
        {a.answer_text ? (
          <p className="mt-1 whitespace-pre-wrap">{a.answer_text}</p>
        ) : (
          <p className="mt-1 italic text-slate-600">No answer given</p>
        )}
        <p className="mt-1 text-sm text-slate-600">{timingText(a)}</p>
      </div>

      {(a.evidence_from_answer || a.evidence_from_submission) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {a.evidence_from_answer && (
            <Evidence title="From the answer" text={a.evidence_from_answer} />
          )}
          {a.evidence_from_submission && (
            <Evidence title="From the submission" text={a.evidence_from_submission} mono />
          )}
        </div>
      )}

      {a.needs_review && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-slate-900">
          Check this one yourself: the quoted evidence could not be matched to the student's words.
        </p>
      )}

      {a.follow_up_question && (
        <div className="rounded-lg bg-blue-50 p-3">
          <h3 className="text-sm font-semibold text-blue-700">You could ask</h3>
          <p className="mt-1">{a.follow_up_question}</p>
        </div>
      )}
    </li>
  )
}

function Evidence({ title, text, mono }: { title: string; text: string; mono?: boolean }) {
  return (
    <figure className="rounded-lg bg-slate-50 p-3">
      <figcaption className="text-sm font-semibold text-slate-600">{title}</figcaption>
      <blockquote className={`mt-1 whitespace-pre-wrap ${mono ? 'font-mono text-sm' : ''}`}>
        “{text}”
      </blockquote>
    </figure>
  )
}
