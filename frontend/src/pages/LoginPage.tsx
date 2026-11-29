import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { btnPrimary, Logo, Shell } from '../components/Layout'
import { supabase } from '../lib/supabase'

type Mode = 'signin' | 'signup'

/** Only allow redirects inside this app. */
function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
}

function friendly(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'That email and password do not match.'
  if (m.includes('email not confirmed')) return 'Please confirm your email first: open the link we sent you.'
  if (m.includes('already registered')) return 'An account with this email already exists. Sign in instead.'
  if (m.includes('password should be')) return 'Use a password with at least 6 characters.'
  return message
}

export default function LoginPage() {
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'signup' ? 'signup' : 'signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (user) navigate(next, { replace: true })
  }, [user, next, navigate])

  const redirectTo = `${window.location.origin}/login?next=${encodeURIComponent(next)}`

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError(null)
    if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: name.trim() }, emailRedirectTo: redirectTo },
      })
      if (error) setError(friendly(error.message))
      else if (!data.session) setSent(true) // email confirmation is on
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(friendly(error.message))
    }
    setBusy(false)
  }

  const input = 'field'

  return (
    <Shell sky="full">
      <header className="mx-auto flex max-w-6xl items-center px-5 py-5">
        <Logo />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-5 pb-16 pt-6">
        <div className="card flex flex-col gap-6 p-6 sm:p-8">
        <div className="flex flex-col gap-3">
          <span className="eyebrow w-fit">{mode === 'signup' ? 'For teachers' : 'Welcome back'}</span>
          <h1 className="display text-2xl sm:text-3xl">{mode === 'signup' ? 'Create your teacher account' : 'Teacher sign in'}</h1>
          <p className="mt-1 text-ink-600">
            {mode === 'signup'
              ? 'Free. Students never need an account; they use your assignment link.'
              : 'See your students’ reports and share assignment links.'}
          </p>
        </div>

        {!supabase ? (
          <p role="alert" className="rounded-xl bg-amber-50 p-4">
            Sign-in is not configured for this site yet.
          </p>
        ) : sent ? (
          <div role="status" className="rounded-xl bg-green-50 p-5">
            <p className="font-semibold">Check your email</p>
            <p className="mt-1 text-ink-800">
              We sent a confirmation link to <strong>{email}</strong>. Open it to finish creating your account.
            </p>
          </div>
        ) : (
          <>
            <form onSubmit={submit} className="flex flex-col gap-4">
              {mode === 'signup' && (
                <label className="flex flex-col gap-2">
                  <span className="font-semibold">Your name</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoComplete="name" className={input} />
                </label>
              )}
              <label className="flex flex-col gap-2">
                <span className="font-semibold">Email</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" className={input} />
              </label>
              <label className="flex flex-col gap-2">
                <span className="font-semibold">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className={input}
                />
              </label>
              {error && (
                <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">
                  {error}
                </p>
              )}
              <button type="submit" disabled={busy} className={btnPrimary}>
                {busy ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Sign in'}
              </button>
            </form>

            <p className="text-center text-ink-600">
              {mode === 'signup' ? 'Already have an account?' : 'New here?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signup' ? 'signin' : 'signup')
                  setError(null)
                }}
                className="font-semibold text-sky-700 hover:underline"
              >
                {mode === 'signup' ? 'Sign in' : 'Create an account'}
              </button>
            </p>
          </>
        )}
        </div>
        <Link to="/" className="text-center text-sm text-ink-600 hover:underline">
          ← Back to home
        </Link>
      </main>
    </Shell>
  )
}
