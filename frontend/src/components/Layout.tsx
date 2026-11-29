import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { WaveIcon } from './WaveIcon'

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 text-lg font-bold text-blue-700">
      Homework Defense
      <span className="hidden items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-800 sm:inline-flex">
        <WaveIcon className="h-3.5 w-3.5" /> Voice by Wispr Flow
      </span>
    </Link>
  )
}

/** Right side of the header: teacher navigation when signed in, otherwise a sign-in link. */
export function HeaderNav({ hideSignIn }: { hideSignIn?: boolean }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  if (user)
    return (
      <nav className="flex items-center gap-4 text-slate-600">
        <Link to="/dashboard" className="font-semibold text-slate-900 underline-offset-4 hover:underline">
          Dashboard
        </Link>
        <button
          type="button"
          onClick={async () => {
            await signOut()
            navigate('/')
          }}
          className="underline-offset-4 hover:underline"
        >
          Sign out
        </button>
      </nav>
    )
  if (hideSignIn) return null
  return (
    <Link to="/login" className="text-slate-600 underline-offset-4 hover:underline">
      Teacher sign in
    </Link>
  )
}

export function Layout({
  children,
  wide,
  hideSignIn,
}: {
  children: ReactNode
  wide?: boolean
  /** Student pages: don't distract with a teacher sign-in link. */
  hideSignIn?: boolean
}) {
  return (
    <div
      className={`mx-auto flex min-h-screen flex-col px-4 pb-10 ${wide ? 'max-w-6xl' : 'max-w-2xl'}`}
    >
      <header className="flex items-center justify-between gap-3 py-4">
        <Logo />
        <HeaderNav hideSignIn={hideSignIn} />
      </header>
      <main className="flex-1">{children}</main>
    </div>
  )
}

export const btnPrimary =
  'min-h-12 rounded-xl bg-blue-700 px-6 font-semibold text-white hover:bg-blue-800 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50'
export const btnSecondary =
  'min-h-12 rounded-xl border border-slate-300 bg-white px-6 font-semibold text-slate-900 hover:bg-slate-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50'
