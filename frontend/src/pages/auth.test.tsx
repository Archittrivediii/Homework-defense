import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RequireTeacher } from '../auth/RequireTeacher'
import LandingPage from './LandingPage'
import LoginPage from './LoginPage'

const sb = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(),
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
}))
vi.mock('../lib/supabase', () => ({
  supabase: { auth: sb },
  accessToken: async () => null,
}))

const auth = vi.hoisted(() => ({ user: null as null | { id: string; email: string; user_metadata: object } }))
vi.mock('../auth/AuthProvider', () => ({
  useAuth: () => ({ user: auth.user, session: null, loading: false, signOut: async () => {} }),
  teacherName: () => 'Asha',
}))

function at(path: string, el: React.ReactNode) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={el} />
        <Route path="/login" element={el} />
        <Route path="/dashboard" element={<RequireTeacher><p>DASHBOARD</p></RequireTeacher>} />
        <Route path="/a/:code" element={<p>STUDENT PAGE</p>} />
        <Route path="*" element={<p>OTHER</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  Object.values(sb).forEach((f) => f.mockReset())
  sb.signInWithOAuth.mockResolvedValue({ error: null })
  auth.user = null
})

describe('LoginPage', () => {
  it('offers Google, Apple and email', () => {
    at('/login', <LoginPage />)
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue with Apple' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
  })

  it.each(['google', 'apple'] as const)('%s starts the provider sign-in and comes back to the app', async (p) => {
    at('/login?next=/dashboard/assignments/x', <LoginPage />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(p, 'i') }))
    })
    const arg = sb.signInWithOAuth.mock.calls[0][0]
    expect(arg.provider).toBe(p)
    expect(arg.options.redirectTo).toContain('/login?next=%2Fdashboard%2Fassignments%2Fx')
  })

  it('explains when a provider is not switched on yet', async () => {
    sb.signInWithOAuth.mockResolvedValue({ error: { message: 'Unsupported provider: provider is not enabled' } })
    at('/login', <LoginPage />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Continue with Apple' }))
    })
    expect(screen.getByRole('alert')).toHaveTextContent("Apple sign-in isn't switched on yet")
  })

  it('sign up with email asks to confirm the email', async () => {
    sb.signUp.mockResolvedValue({ data: { session: null }, error: null })
    at('/login?mode=signup', <LoginPage />)
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Asha Rao' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'asha@school.test' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    })
    expect(sb.signUp.mock.calls[0][0].options.data.full_name).toBe('Asha Rao')
    expect(screen.getByText('Check your email')).toBeInTheDocument()
  })

  it('wrong password shows a plain message', async () => {
    sb.signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials' } })
    at('/login', <LoginPage />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.test' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrongpw' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    })
    expect(screen.getByRole('alert')).toHaveTextContent('That email and password do not match.')
  })

  it('ignores redirects to other sites', async () => {
    at('/login?next=//evil.example', <LoginPage />)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }))
    })
    expect(sb.signInWithOAuth.mock.calls[0][0].options.redirectTo).toContain('next=%2Fdashboard')
  })
})

describe('RequireTeacher', () => {
  it('sends signed-out visitors to sign in', () => {
    at('/dashboard', <LoginPage />)
    expect(screen.getByRole('heading', { name: 'Teacher sign in' })).toBeInTheDocument()
  })
  it('lets signed-in teachers through', () => {
    auth.user = { id: 't1', email: 'a@b.test', user_metadata: {} }
    at('/dashboard', <LoginPage />)
    expect(screen.getByText('DASHBOARD')).toBeInTheDocument()
  })
})

describe('LandingPage', () => {
  it('pitches voice and links to sign-up', () => {
    at('/', <LandingPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('If they wrote it, they can explain it.')
    expect(screen.getAllByRole('link', { name: 'Create a free teacher account' })[0]).toHaveAttribute(
      'href',
      '/login?mode=signup',
    )
    expect(screen.getByRole('heading', { name: 'Why voice?' })).toBeInTheDocument()
  })

  it('students can type a code to start', () => {
    at('/', <LandingPage />)
    fireEvent.change(screen.getByLabelText('Student? Enter your code'), { target: { value: 'k7p2qx' } })
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(screen.getByText('STUDENT PAGE')).toBeInTheDocument()
  })
})
