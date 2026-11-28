import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api'
import { GRACE_MS, SHORT_ANSWER_NOTICE } from '../hooks/useDefense'
import type { Question } from '../types'
import DefensePage from './DefensePage'

vi.mock('../api', async (orig) => {
  const mod = await orig<typeof import('../api')>()
  return {
    ...mod,
    api: { ...mod.api, submitAnswer: vi.fn(), getReport: vi.fn() },
  }
})

const QS: Question[] = [
  { id: 'q1', position: 1, type: 'why_this_choice', text: 'Why counts.get(w, 0)?' },
  { id: 'q2', position: 2, type: 'counterfactual', text: 'What if len(w) < 3 was removed?' },
]

const submit = vi.mocked(api.submitAnswer)

function renderPage() {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/defense/s1', state: { questions: QS } }]}>
      <Routes>
        <Route path="/defense/:id" element={<DefensePage />} />
        <Route path="/report/:id" element={<p>REPORT PAGE</p>} />
      </Routes>
    </MemoryRouter>,
  )
  // jsdom has no speechSynthesis, so the timer starts on the next tick.
  act(() => {
    vi.advanceTimersByTime(10)
  })
}

const box = () => screen.getByRole('textbox', { name: 'Your answer' })
const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'Date'] })
  submit.mockReset()
  submit.mockResolvedValue({
    verdict: 'consistent',
    evidence_from_answer: '',
    evidence_from_submission: '',
    follow_up_question: '',
    needs_review: false,
  })
})
afterEach(() => vi.useRealTimers())

describe('DefensePage', () => {
  it('shows one question at a time with a 30 second timer and a focused answer box', () => {
    renderPage()
    expect(screen.getByText('Question 1 of 2')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: QS[0].text })).toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveAccessibleName('30 seconds left')
    expect(box()).toHaveFocus()
    advance(10_000)
    expect(screen.getByRole('timer')).toHaveAccessibleName('20 seconds left')
  })

  it('accepts text inserted by Wispr Flow and records when it appeared', () => {
    renderPage()
    advance(4000)
    // Wispr Flow inserts the whole transcript at once, as an input event.
    fireEvent.change(box(), { target: { value: 'I used a dictionary so lookup is fast' } })
    advance(2000)
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }))
    expect(submit).toHaveBeenCalledTimes(1)
    const body = submit.mock.calls[0][1]
    expect(body.answer_text).toBe('I used a dictionary so lookup is fast')
    expect(body.first_word_ms).toBeGreaterThanOrEqual(3900)
    expect(body.first_word_ms).toBeLessThanOrEqual(4300)
    expect(body.total_ms).toBeGreaterThanOrEqual(5900)
    expect(screen.getByText('Question 2 of 2')).toBeInTheDocument()
  })

  it('picks up text set without an input event (dictation safety net)', () => {
    renderPage()
    const el = box() as HTMLTextAreaElement
    el.value = 'inserted directly by another app'
    advance(400)
    expect(el).toHaveValue('inserted directly by another app')
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }))
    expect(submit.mock.calls[0][1].answer_text).toBe('inserted directly by another app')
  })

  it('answer box stays editable so a misheard word can be fixed', () => {
    renderPage()
    fireEvent.change(box(), { target: { value: 'I used a dick shunary' } })
    fireEvent.change(box(), { target: { value: 'I used a dictionary' } })
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }))
    expect(submit.mock.calls[0][1].answer_text).toBe('I used a dictionary')
  })

  it('asks once to repeat a short answer, then accepts it', () => {
    renderPage()
    fireEvent.change(box(), { target: { value: 'um' } })
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }))
    expect(screen.getByRole('alert')).toHaveTextContent(SHORT_ANSWER_NOTICE)
    expect(submit).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }))
    expect(submit).toHaveBeenCalledTimes(1)
    expect(submit.mock.calls[0][1].answer_text).toBe('um')
  })

  it("sends the answer when time's up, waiting briefly for late dictation", () => {
    renderPage()
    advance(30_000)
    expect(screen.getByText("Time's up", { selector: 'p[role="alert"]' })).toBeInTheDocument()
    // Wispr Flow drops the last sentence in just after zero.
    fireEvent.change(box(), { target: { value: 'because the dictionary counts each word' } })
    advance(GRACE_MS + 50)
    expect(submit).toHaveBeenCalledTimes(1)
    const body = submit.mock.calls[0][1]
    expect(body.answer_text).toBe('because the dictionary counts each word')
    expect(body.total_ms).toBe(30_000)
  })

  it('saves an empty answer as no answer when time runs out', () => {
    renderPage()
    advance(30_000 + GRACE_MS + 50)
    const body = submit.mock.calls[0][1]
    expect(body.answer_text).toBe('')
    expect(body.first_word_ms).toBeNull()
  })

  it('keeps a failed answer and lets the student retry, then opens the report', async () => {
    submit.mockRejectedValueOnce(new Error('network'))
    renderPage()
    fireEvent.change(box(), { target: { value: 'first answer about counts dictionary' } })
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }))
    fireEvent.change(box(), { target: { value: 'second answer about short words' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    })
    const retry = screen.getByRole('button', { name: 'Retry' })
    await act(async () => {
      fireEvent.click(retry)
    })
    expect(submit).toHaveBeenCalledTimes(3)
    expect(submit.mock.calls[2][1].answer_text).toBe('first answer about counts dictionary')
    expect(screen.getByText('REPORT PAGE')).toBeInTheDocument()
  })
})
