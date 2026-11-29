import type { OverallStatus, QuestionType, Report, ReportAnswer } from '../types'
import { WaveIcon } from './WaveIcon'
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

const LANG_NAMES: Record<string, string> = { en: 'English', hi: 'Hindi' }

/** Spoken answers: we know when the student pressed the mic, so that is a real start time.
 *  Typed or dictated-elsewhere answers: we only know when text first appeared. */
export function timingText(a: ReportAnswer): string {
  if (a.answer_text === null) return 'Not answered yet'
  if (!a.answer_text) return a.total_ms ? `No answer in ${secs(a.total_ms)}` : 'No answer'
  const spoken = a.input_source === 'spoken' || a.input_source === 'spoken_edited'
  const parts: string[] = []
  if (a.first_word_ms !== null)
    parts.push(`${spoken ? 'started speaking' : 'answer appeared'} after ${secs(a.first_word_ms)}`)
  if (a.total_ms !== null) parts.push(`${secs(a.total_ms)} in total`)
  const s = parts.join(', ')
  return s ? s[0].toUpperCase() + s.slice(1) : ''
}

export function sourceText(a: ReportAnswer): string | null {
  const engine = a.transcriber === 'gemini' ? 'Gemini stand-in' : 'Wispr Flow'
  const lang = a.detected_language ? ` · ${LANG_NAMES[a.detected_language] ?? a.detected_language}` : ''
  if (a.input_source === 'spoken') return `Spoken, transcribed by ${engine}${lang}`
  if (a.input_source === 'spoken_edited') return `Spoken (${engine}${lang}), then edited by hand`
  if (a.input_source === 'typed') return 'Typed or pasted, not spoken in the app'
  return null
}

export function ReportView({ report }: { report: Report }) {
  const scored = report.answers.filter((a) => a.verdict).length
  const given = report.answers.filter((a) => a.answer_text)
  const spoken = given.filter((a) => a.input_source === 'spoken' || a.input_source === 'spoken_edited')
  const typed = given.filter((a) => a.input_source === 'typed')
  return (
    <article className="flex flex-col gap-5" aria-label={`Report for ${report.student_name}`}>
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-2">
            {report.assignment_title && <span className="eyebrow w-fit">{report.assignment_title}</span>}
            <h2 className="display text-3xl sm:text-4xl">{report.student_name}</h2>
          </div>
          <StatusBadge status={report.overall_status} />
        </div>
        <p className="text-sm text-ink-600">
          {new Date(report.created_at).toLocaleString()}
          {!report.overall_status && ` · ${scored} of ${report.answers.length} answers scored`}
        </p>
        {report.overall_status && (
          <p className="text-ink-950">{STATUS_ADVICE[report.overall_status]}</p>
        )}
        {given.length > 0 && (
          <p className="flex items-start gap-2 rounded-xl bg-sky-50 p-3 text-ink-950">
            <WaveIcon className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
            <span>
              <strong>Voice:</strong> {spoken.length} of {given.length} answers spoken out loud
              {typed.length > 0 &&
                `; ${typed.length} typed or pasted, so they don't show the student explaining it themselves`}
            </span>
          </p>
        )}
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-ink-600">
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
        <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-mono text-sm text-ink-950">
          {report.submission_text}
        </pre>
      </details>
    </article>
  )
}

function AnswerCard({ a, total }: { a: ReportAnswer; total: number }) {
  return (
    <li className="flex flex-col gap-3 card p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="text-sm font-semibold text-ink-600">
          Question {a.question.position} of {total} · {TYPE_LABEL[a.question.type]}
        </span>
        <VerdictBadge verdict={a.verdict} />
      </div>
      <p className="text-lg font-semibold">{a.question.text}</p>

      <div>
        <h3 className="text-sm font-semibold text-ink-600">Student's answer</h3>
        {a.answer_text ? (
          <p className="mt-1 whitespace-pre-wrap">{a.answer_text}</p>
        ) : (
          <p className="mt-1 italic text-ink-600">No answer given</p>
        )}
        {sourceText(a) && (
          <p
            className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${
              a.input_source === 'typed' ? 'bg-slate-200 text-ink-800' : 'bg-sky-100 text-sky-800'
            }`}
          >
            {a.input_source !== 'typed' && <WaveIcon />}
            {sourceText(a)}
          </p>
        )}
        <p className="mt-1 text-sm text-ink-600">{timingText(a)}</p>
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
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-ink-950">
          Check this one yourself: the quoted evidence could not be matched to the student's words.
        </p>
      )}

      {a.follow_up_question && (
        <div className="rounded-lg bg-sky-50 p-3">
          <h3 className="text-sm font-semibold text-sky-700">You could ask</h3>
          <p className="mt-1">{a.follow_up_question}</p>
        </div>
      )}
    </li>
  )
}

function Evidence({ title, text, mono }: { title: string; text: string; mono?: boolean }) {
  return (
    <figure className="rounded-lg bg-slate-50 p-3">
      <figcaption className="text-sm font-semibold text-ink-600">{title}</figcaption>
      <blockquote
        className={`mt-1 whitespace-pre-wrap [overflow-wrap:anywhere] ${mono ? 'font-mono text-sm' : ''}`}
      >
        “{text}”
      </blockquote>
    </figure>
  )
}
