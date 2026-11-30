import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Report, ReportAnswer } from '../types'
import { DISCLAIMER, ReportView, sourceText, timingText } from './ReportView'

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
  input_source: 'spoken',
  transcriber: 'wispr',
  detected_language: 'hi',
  answer_language: 'en',
  answer_text_en: null,
  evidence_from_answer_en: null,
  ...over,
})

const report = (answers: ReportAnswer[], overall: Report['overall_status']): Report => ({
  session_id: 's1',
  assignment_id: 'a1',
  assignment_title: 'Word frequency',
  assignment_question: 'Print the 5 most common words.',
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
  it('spoken answers show when the student started speaking', () => {
    expect(timingText(ans())).toBe('Started speaking after 14 s, 16 s in total')
  })
  it('typed answers only show when text appeared', () => {
    expect(timingText(ans({ input_source: 'typed', first_word_ms: 2500, total_ms: 9000 }))).toBe(
      'Answer appeared after 2.5 s, 9.0 s in total',
    )
  })
  it('handles missing answers', () => {
    expect(timingText(ans({ answer_text: '', first_word_ms: null, total_ms: 30000 }))).toBe('No answer in 30 s')
    expect(timingText(ans({ answer_text: null }))).toBe('Not answered yet')
  })
})

describe('voice source', () => {
  it('names Wispr Flow and the detected language', () => {
    expect(sourceText(ans())).toBe('Spoken, transcribed by Wispr Flow · Hindi')
    expect(sourceText(ans({ input_source: 'spoken_edited', detected_language: 'en' }))).toBe(
      'Spoken (Wispr Flow · English), then edited by hand',
    )
    expect(sourceText(ans({ transcriber: 'gemini', detected_language: null }))).toBe(
      'Spoken, transcribed by Gemini stand-in',
    )
    expect(sourceText(ans({ input_source: 'typed' }))).toBe('Typed or pasted, not spoken in the app')
  })

  it('summarises how many answers were spoken', () => {
    render(
      <ReportView
        report={report([ans(), ans(), ans({ input_source: 'typed' }), ans({ answer_text: '' })], 'recommend_follow_up')}
      />,
    )
    expect(screen.getByText(/2 of 3 answers spoken out loud/)).toBeInTheDocument()
    expect(screen.getByText(/1 typed or pasted/)).toBeInTheDocument()
  })
})

describe('multilingual answers', () => {
  const tamil = ans({
    answer_text: 'நான் dictionary பயன்படுத்தினேன்',
    answer_language: 'ta',
    answer_text_en: 'I used a dictionary',
    evidence_from_answer: 'dictionary பயன்படுத்தினேன்',
    evidence_from_answer_en: 'used a dictionary',
    detected_language: 'ta',
  })

  it('shows the English translation first, with the original one click away', () => {
    render(<ReportView report={report([tamil], 'looks_consistent')} />)
    expect(screen.getByText('Translated from Tamil')).toBeInTheDocument()
    expect(screen.getByText('I used a dictionary')).toBeInTheDocument()
    expect(screen.getByText('Original (Tamil)')).toBeInTheDocument()
    expect(screen.getByText('நான் dictionary பயன்படுத்தினேன்')).toHaveAttribute('lang', 'ta')
    expect(screen.getByText('“used a dictionary”')).toBeInTheDocument()
    expect(screen.getByText('“dictionary பயன்படுத்தினேன்”')).toBeInTheDocument()
    expect(screen.getByText(/Answered in Tamil; shown here in English/)).toBeInTheDocument()
  })

  it('English answers show no translation badge', () => {
    render(<ReportView report={report([ans()], 'looks_consistent')} />)
    expect(screen.queryByText(/Translated from/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Original \(/)).not.toBeInTheDocument()
  })
})
