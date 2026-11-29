import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { WaveIcon } from './WaveIcon'

export const btnPrimary =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink-950 px-6 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgb(10_21_48/0.6)] transition hover:bg-ink-800 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink-800 disabled:cursor-not-allowed disabled:opacity-40'
export const btnSecondary =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-6 text-sm font-semibold text-ink-950 transition hover:border-ink-400 hover:bg-slate-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink-800 disabled:opacity-40'
export const btnSmall =
  'inline-flex min-h-10 items-center justify-center rounded-full bg-ink-950 px-4 text-xs font-semibold text-white transition hover:bg-ink-800'

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-ink-950">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink-950 text-white">
        <WaveIcon className="h-4 w-4" />
      </span>
      Homework Defense
    </Link>
  )
}

/** Right side of the header: teacher navigation when signed in, otherwise a sign-in pill. */
export function HeaderNav({ hideSignIn }: { hideSignIn?: boolean }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  if (user)
    return (
      <nav className="flex items-center gap-2 text-sm">
        <Link to="/dashboard" className={btnSmall}>
          Dashboard
        </Link>
        <button
          type="button"
          onClick={async () => {
            await signOut()
            navigate('/')
          }}
          className="rounded-full px-3 py-2 font-medium text-ink-600 hover:text-ink-950"
        >
          Sign out
        </button>
      </nav>
    )
  if (hideSignIn) return null
  return (
    <Link to="/login" className={btnSmall}>
      Teacher sign in
    </Link>
  )
}

/** Rounded white sheet over a misty background, with a soft sky band behind the header. */
export function Shell({ children, sky = 'fade' }: { children: ReactNode; sky?: 'fade' | 'full' | 'none' }) {
  return (
    <div className="p-2 sm:p-3">
      <div className="sheet">
        {sky !== 'none' && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-0 ${sky === 'full' ? 'sky h-[760px]' : 'sky-fade h-80'}`}
          />
        )}
        <div className="relative">{children}</div>
      </div>
    </div>
  )
}

export function Header({ center, hideSignIn }: { center?: ReactNode; hideSignIn?: boolean }) {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5">
      <Logo />
      {center && <div className="hidden items-center gap-7 text-sm font-medium text-ink-600 md:flex">{center}</div>}
      <HeaderNav hideSignIn={hideSignIn} />
    </header>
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
    <Shell>
      <Header hideSignIn={hideSignIn} />
      <main className={`mx-auto w-full px-5 pb-16 pt-4 ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}>{children}</main>
    </Shell>
  )
}

/** Page title in the site's style: small eyebrow, large medium-weight heading. */
export function PageTitle({ eyebrow, title, sub }: { eyebrow?: string; title: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      {eyebrow && <span className="eyebrow w-fit">{eyebrow}</span>}
      <h1 className="display text-3xl sm:text-4xl">{title}</h1>
      {sub && <p className="max-w-2xl text-ink-600">{sub}</p>}
    </div>
  )
}
