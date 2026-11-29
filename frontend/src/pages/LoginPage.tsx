import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { btnPrimary, Logo } from '../components/Layout'
import { supabase } from '../lib/supabase'

type Mode = 'signin' | 'signup'
type Provider = 'google' | 'apple'

const PROVIDER_NAMES: Record<Provider, string> = { google: 'Google', apple: 'Apple' }

/** Only allow redirects inside this app. */
function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
}

function friendly(message: string, provider?: Provider): string {
  const m = message.toLowerCase()
  if (provider && (m.includes('not enabled') || m.includes('unsupported provider')))
    return `${PROVIDER_NAMES[provider]} sign-in isn't switched on yet. Use email for now.`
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

  async function oauth(provider: Provider) {
    if (!supabase) return
    setError(null)
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } })
    if (error) setError(friendly(error.message, provider))
  }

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

  const input =
    'min-h-12 rounded-xl border border-slate-300 px-4 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200'

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col px-4 pb-10">
      <header className="py-4">
        <Logo />
      </header>
      <main className="flex flex-1 flex-col justify-center gap-6 py-6">
        <div>
          <h1 className="text-2xl font-bold">{mode === 'signup' ? 'Create your teacher account' : 'Teacher sign in'}</h1>
          <p className="mt-1 text-slate-600">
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
            <p className="mt-1 text-slate-700">
              We sent a confirmation link to <strong>{email}</strong>. Open it to finish creating your account.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3">
              {(['google', 'apple'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => oauth(p)}
                  className={`min-h-12 rounded-xl border font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                    p === 'apple'
                      ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
                      : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  Continue with {PROVIDER_NAMES[p]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-sm text-slate-500">
              <span className="h-px flex-1 bg-slate-200" /> or with email <span className="h-px flex-1 bg-slate-200" />
            </div>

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

            <p className="text-center text-slate-600">
              {mode === 'signup' ? 'Already have an account?' : 'New here?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signup' ? 'signin' : 'signup')
                  setError(null)
                }}
                className="font-semibold text-blue-700 hover:underline"
              >
                {mode === 'signup' ? 'Sign in' : 'Create an account'}
              </button>
            </p>
          </>
        )}
        <Link to="/" className="text-center text-sm text-slate-600 hover:underline">
          ← Back to home
        </Link>
      </main>
    </div>
  )
}
