import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api'
import DashboardPage from './DashboardPage'
import StudentStartPage from './StudentStartPage'

vi.mock('../api', async (orig) => {
  const mod = await orig<typeof import('../api')>()
  return {
    ...mod,
    api: {
      ...mod.api,
      listAssignments: vi.fn(),
      createAssignment: vi.fn(),
      getPublicAssignment: vi.fn(),
      getConfig: vi.fn(() => Promise.resolve({ transcriber: 'wispr' })),
    },
  }
})
vi.mock('../auth/AuthProvider', () => ({
  useAuth: () => ({ user: { id: 't1' }, session: null, loading: false, signOut: async () => {} }),
  teacherName: () => 'Asha',
}))

const TASK = 'Write a Python program that prints each student’s average, grade and the topper.'
const summary = { id: 'a1', title: 'Assignment 4: Class marks report', question: TASK, code: 'K7P2QX', created_at: '2026-11-30T10:00:00Z', total: 0, needs_conversation: 0, recommend_follow_up: 0, looks_consistent: 0, in_progress: 0 }

beforeEach(() => {
  vi.mocked(api.listAssignments).mockResolvedValue([])
  vi.mocked(api.createAssignment).mockReset().mockResolvedValue(summary)
})

describe('New assignment form', () => {
  it('has a separate title and question, and sends both', async () => {
    render(<MemoryRouter><DashboardPage /></MemoryRouter>)
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Assignment 4: Class marks report' } })
    fireEvent.change(screen.getByLabelText(/^Question/), { target: { value: `  ${TASK}  ` } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Create and get link' }))
    })
    expect(api.createAssignment).toHaveBeenCalledWith('Assignment 4: Class marks report', TASK)
    expect(await screen.findByText(TASK)).toBeInTheDocument() // shown on the new card
    expect(screen.getByLabelText('Title')).toHaveValue('')
    expect(screen.getByLabelText(/^Question/)).toHaveValue('')
  })

  it('the question is optional', async () => {
    render(<MemoryRouter><DashboardPage /></MemoryRouter>)
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Title only' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Create and get link' }))
    })
    expect(api.createAssignment).toHaveBeenCalledWith('Title only', '')
  })
})

describe('Student start page', () => {
  it("shows the teacher's question above the paste box", async () => {
    vi.mocked(api.getPublicAssignment).mockResolvedValue({ title: summary.title, question: TASK, teacher_name: 'Ms. Rao' })
    render(
      <MemoryRouter initialEntries={['/a/K7P2QX']}>
        <Routes>
          <Route path="/a/:code" element={<StudentStartPage />} />
        </Routes>
      </MemoryRouter>,
    )
    const box = await screen.findByRole('region', { name: "Your teacher's question" })
    expect(box).toHaveTextContent(TASK)
  })

  it('shows no question box when the teacher left it empty', async () => {
    vi.mocked(api.getPublicAssignment).mockResolvedValue({ title: summary.title, question: '', teacher_name: 'Ms. Rao' })
    render(
      <MemoryRouter initialEntries={['/a/K7P2QX']}>
        <Routes>
          <Route path="/a/:code" element={<StudentStartPage />} />
        </Routes>
      </MemoryRouter>,
    )
    await screen.findByText(/Ms. Rao/)
    expect(screen.queryByRole('region', { name: "Your teacher's question" })).not.toBeInTheDocument()
  })
})
