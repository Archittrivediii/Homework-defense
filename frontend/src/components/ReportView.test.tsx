import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Report, ReportAnswer } from '../types'
import { DISCLAIMER, ReportView, timingText } from './ReportView'

const ans = (over: Partial<ReportAnswer> = {}): ReportAnswer => ({
  question: { id: 'q' + Math.random(), position: 1, type: 'why_this_choice', text: 'Why counts.get?' },
  answer_text: 'I used get so new words start at zero',
  first_word_ms: 14200,
  total_ms: 16000,
  verdict: 'consistent',
  evidence_from_answer: 'new words start at zero',
  evidence_from_submission: 'counts.get(w, 0) + 1',
  follow_up_question: 'What if you used counts[w] += 1?',
  needs_review: false,
  ...over,
})

const report = (answers: ReportAnswer[], overall: Report['overall_status']): Report => ({
  session_id: 's1',
  student_name: 'Riya',
  submission_text: 'def clean(word): ...',
  created_at: '2026-11-28T18:50:00Z',
  overall_status: overall,
  answers,
})

describe('ReportView', () => {
  it('shows status, disclaimer, and a full card per question', () => {
    render(
      <ReportView
        report={report(
          [ans(), ans({ verdict: 'cant_explain', answer_text: '', first_word_ms: null, total_ms: 30000,
            evidence_from_answer: '', needs_review: true })],
          'needs_conversation',
        )}
      />,
    )
    expect(screen.getByText('Needs conversation')).toBeInTheDocument()
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('Consistent')).toBeInTheDocument()
    expect(screen.getByText("Can't explain")).toBeInTheDocument()
    expect(screen.getByText('“new words start at zero”')).toBeInTheDocument()
    expect(screen.getAllByText('What if you used counts[w] += 1?')).toHaveLength(2)
    expect(screen.getByText('No answer given')).toBeInTheDocument()
    expect(screen.getByText(/could not be matched/)).toBeInTheDocument()
  })

  it('never uses accusatory words', () => {
    const { container } = render(
      <>
        <ReportView report={report([ans()], 'looks_consistent')} />
        <ReportView report={report([ans()], 'recommend_follow_up')} />
        <ReportView report={report([ans({ verdict: 'cant_explain' })], 'needs_conversation')} />
      </>,
    )
    expect(container.textContent?.toLowerCase()).not.toMatch(/cheat|plagiar|copied|ai-generated/)
  })

  it('shows in-progress state before all answers are scored', () => {
    render(<ReportView report={report([ans(), ans({ verdict: null, answer_text: null })], null)} />)
    expect(screen.getByText('In progress')).toBeInTheDocument()
    expect(screen.getByText(/1 of 2 answers scored/)).toBeInTheDocument()
  })
})

describe('timingText', () => {
  it('describes when the dictated answer appeared, not when speech started', () => {
    expect(timingText(ans())).toBe('Answer appeared after 14 s, 16 s in total')
    expect(timingText(ans({ first_word_ms: 2500, total_ms: 9000 }))).toBe(
      'Answer appeared after 2.5 s, 9.0 s in total',
    )
    expect(timingText(ans({ answer_text: '', first_word_ms: null, total_ms: 30000 }))).toBe(
      'No answer in 30 s',
    )
    expect(timingText(ans({ answer_text: null }))).toBe('Not answered yet')
  })
})
