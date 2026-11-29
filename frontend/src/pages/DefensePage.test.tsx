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
    api: {
      ...mod.api,
      submitAnswer: vi.fn(),
      getReport: vi.fn(),
      transcribe: vi.fn(),
      getConfig: vi.fn(() => Promise.resolve({ transcriber: 'wispr' })),
    },
  }
})

// Signed-in teacher by default (sees the report at the end); tests can sign out.
const auth = vi.hoisted(() => ({ user: { id: 't1' } as null | { id: string } }))
vi.mock('../auth/AuthProvider', () => ({
  useAuth: () => ({ user: auth.user, session: null, loading: false, signOut: async () => {} }),
}))

// jsdom has no microphone: a fake recorder that "records" a 2 s WAV.
const mic = vi.hoisted(() => ({ fail: null as null | string }))
vi.mock('../lib/recorder', async (orig) => {
  const mod = await orig<typeof import('../lib/recorder')>()
  class FakeRecorder {
    onLevel = (_: number) => {}
    async start() {
      if (mic.fail) throw new mod.MicError(mic.fail as 'blocked')
    }
    async stop() {
      return { wav: new Blob(['RIFF'], { type: 'audio/wav' }), ms: 2000 }
    }
    cancel() {}
  }
  return { ...mod, Recorder: FakeRecorder, releaseMic: vi.fn(), getMicStream: vi.fn() }
})

const QS: Question[] = [
  { id: 'q1', position: 1, type: 'why_this_choice', text: 'Why counts.get(w, 0)?' },
  { id: 'q2', position: 2, type: 'counterfactual', text: 'What if len(w) < 3 was removed?' },
]

const submit = vi.mocked(api.submitAnswer)
const transcribe = vi.mocked(api.transcribe)
const said = (text: string) => ({
  text,
  engine: 'wispr' as const,
  detected_language: 'en',
  audio_ms: 2000,
  transcribe_ms: 450,
})

function renderPage() {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/defense/s1', state: { questions: QS } }]}>
      <Routes>
        <Route path="/defense/:id" element={<DefensePage />} />
        <Route path="/report/:id" element={<p>REPORT PAGE</p>} />
        <Route path="/done" element={<p>DONE PAGE</p>} />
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
  transcribe.mockReset()
  mic.fail = null
  auth.user = { id: 't1' }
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

it('a student (not signed in) finishes on the thank-you page, not the report', async () => {
  auth.user = null
  renderPage()
  fireEvent.change(box(), { target: { value: 'first answer about counts dictionary' } })
  fireEvent.click(screen.getByRole('button', { name: 'Next question' }))
  fireEvent.change(box(), { target: { value: 'second answer about short words' } })
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
  })
  expect(screen.getByText('DONE PAGE')).toBeInTheDocument()
})

// ------------------------------------------------------------------ voice

const micButton = () => screen.getByRole('button', { name: /hold to speak|recording|tap to stop/i })
const flush = () => act(async () => {
  await vi.advanceTimersByTimeAsync(0)
})

async function holdAndSpeak(ms = 2000) {
  fireEvent.pointerDown(micButton(), { pointerId: 1 })
  await flush()
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
  fireEvent.pointerUp(micButton(), { pointerId: 1 })
  await flush()
  await flush()
}

describe('DefensePage voice (Wispr Flow)', () => {
  it('says the voice is transcribed by Wispr Flow', async () => {
    renderPage()
    await flush()
    expect(screen.getByText('Wispr Flow', { selector: 'strong' })).toBeInTheDocument()
    expect(micButton()).toHaveAccessibleName('Hold to speak')
  })

  it('hold to speak: the transcript fills the answer box and is sent', async () => {
    transcribe.mockResolvedValue(said('I used a dictionary so lookup is fast'))
    renderPage()
    advance(3000) // student thinks for 3 s, then presses
    await holdAndSpeak()
    expect(transcribe).toHaveBeenCalledWith('s1', 'q1', expect.any(Blob), 'auto')
    expect(box()).toHaveValue('I used a dictionary so lookup is fast')
    expect(screen.getByText(/Transcribed by Wispr Flow in 0.5 s/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Next question' }))
    const body = submit.mock.calls[0][1]
    expect(body.answer_text).toBe('I used a dictionary so lookup is fast')
    // first_word_ms is when they pressed the mic, not when text appeared
    expect(body.first_word_ms).toBeGreaterThanOrEqual(2900)
    expect(body.first_word_ms).toBeLessThanOrEqual(3200)
  })

  it('a second recording is appended, and the text stays editable', async () => {
    transcribe.mockResolvedValueOnce(said('I used a dictionary')).mockResolvedValueOnce(said('because lookup is fast'))
    renderPage()
    await holdAndSpeak()
    await holdAndSpeak()
    expect(box()).toHaveValue('I used a dictionary because lookup is fast')
    fireEvent.change(box(), { target: { value: 'I used a dictionary because look-up is fast' } })
    expect(box()).toHaveValue('I used a dictionary because look-up is fast')
  })

  it('pressing Next while recording waits for the transcript', async () => {
    transcribe.mockResolvedValue(said('counts get gives zero for new words'))
    renderPage()
    fireEvent.pointerDown(micButton(), { pointerId: 1 })
    await flush()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }))
    await flush()
    await flush()
    expect(submit).toHaveBeenCalledTimes(1)
    expect(submit.mock.calls[0][1].answer_text).toBe('counts get gives zero for new words')
  })

  it("time's up while still recording: the recording is transcribed and sent", async () => {
    transcribe.mockResolvedValue(said('and that is why I skip short words'))
    renderPage()
    advance(25_000)
    fireEvent.pointerDown(micButton(), { pointerId: 1 })
    await flush()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000 + GRACE_MS + 100)
    })
    await flush()
    await flush()
    expect(transcribe).toHaveBeenCalledTimes(1)
    expect(submit.mock.calls[0][1].answer_text).toBe('and that is why I skip short words')
    expect(submit.mock.calls[0][1].total_ms).toBe(30_000)
  })

  it('a failed transcription keeps the audio and can be retried', async () => {
    const { ApiError } = await import('../api')
    transcribe
      .mockRejectedValueOnce(new ApiError('Wispr Flow took too long. Please try again.', 502, true))
      .mockResolvedValueOnce(said('second try worked fine'))
    renderPage()
    await holdAndSpeak()
    expect(screen.getByRole('alert')).toHaveTextContent('Wispr Flow took too long')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    })
    await flush()
    expect(transcribe).toHaveBeenCalledTimes(2)
    expect(box()).toHaveValue('second try worked fine')
  })

  it('mic blocked: explains how to fix it and typing still works', async () => {
    mic.fail = 'blocked'
    renderPage()
    await holdAndSpeak()
    expect(screen.getByRole('alert')).toHaveTextContent(/Microphone access is blocked/)
    fireEvent.change(box(), { target: { value: 'typing still works here' } })
    expect(box()).toHaveValue('typing still works here')
  })

  it('a quick tap starts recording until the next tap', async () => {
    transcribe.mockResolvedValue(said('tap mode answer here'))
    renderPage()
    fireEvent.pointerDown(micButton(), { pointerId: 1 })
    await flush()
    fireEvent.pointerUp(micButton(), { pointerId: 1 }) // released at once: tap
    await flush()
    expect(micButton()).toHaveAccessibleName('Tap to stop')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
    fireEvent.pointerDown(micButton(), { pointerId: 1 })
    await flush()
    await flush()
    expect(box()).toHaveValue('tap mode answer here')
  })
})
