import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { btnPrimary, btnSecondary, HeaderNav, Logo } from '../components/Layout'
import { VerdictBadge } from '../components/VerdictBadge'
import { WaveIcon } from '../components/WaveIcon'

export default function LandingPage() {
  const { user } = useAuth()
  const primary = user
    ? { to: '/dashboard', label: 'Go to your dashboard' }
    : { to: '/login?mode=signup', label: 'Create a free teacher account' }

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto max-w-6xl px-4">
        <header className="flex items-center justify-between gap-3 py-4">
          <Logo />
          <div className="flex items-center gap-4">
            {!user && (
              <Link to="/login?mode=signup" className="hidden font-semibold text-blue-700 hover:underline sm:inline">
                Get started
              </Link>
            )}
            <HeaderNav />
          </div>
        </header>

        {/* Hero */}
        <section className="grid items-center gap-10 py-10 lg:grid-cols-2 lg:py-16">
          <div className="flex flex-col gap-6">
            <p className="inline-flex w-fit items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-800">
              <WaveIcon /> Voice-first, powered by Wispr Flow
            </p>
            <h1 className="text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">
              If they wrote it, they can explain it.
            </h1>
            <p className="text-xl text-slate-600">
              Students defend their own homework out loud in about 3 minutes. You get a short report
              on who to talk to, without accusing anyone.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link to={primary.to} className={`${btnPrimary} inline-flex items-center justify-center`}>
                {primary.label}
              </Link>
              <a href="#how" className={`${btnSecondary} inline-flex items-center justify-center`}>
                See how it works
              </a>
            </div>
            <p className="text-sm text-slate-600">Free for teachers. Students don't need an account.</p>
            <StudentCode />
          </div>
          <HeroReport />
        </section>
      </div>

      {/* Problem */}
      <section className="bg-slate-50 py-14">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-3">
          <Problem title="AI detectors guess" body="They judge writing style, so they flag honest students and miss careful copying." />
          <Problem title="A viva doesn't scale" body="Asking every student about their work takes hours in a class of 60." />
          <Problem title="Accusations hurt" body="A wrong 'you cheated' damages trust. You need a reason to talk, not a verdict." />
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-8 px-4 py-16">
        <h2 className="text-3xl font-bold">How it works</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          <Step n={1} title="Share an assignment link" body="Create an assignment and send students its link or 6-letter code." />
          <Step
            n={2}
            title="Students answer out loud"
            body="They paste their work and get 4 questions about their own submission, 30 seconds each. They hold the mic and speak."
          />
          <Step
            n={3}
            title="You see who to talk to"
            body="Each student gets a report with evidence, sorted so the ones who couldn't explain their work come first."
          />
        </ol>
      </section>

      {/* Why voice */}
      <section className="bg-blue-700 py-16 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <h2 className="text-3xl font-bold">Why voice?</h2>
            <p className="text-lg text-blue-100">
              A typed answer can be pasted from a chatbot in seconds. Explaining your own work out loud,
              against a 30-second timer, is hard to fake.
            </p>
            <ul className="flex flex-col gap-3 text-blue-50">
              <Bullet>Wispr Flow turns speech into text, in English, Hindi or Hinglish.</Bullet>
              <Bullet>Code words come out right: names from the student's own work are sent along as vocabulary.</Bullet>
              <Bullet>The server checks each answer against what it transcribed itself, so pasted answers show as typed.</Bullet>
            </ul>
          </div>
          <div className="rounded-2xl bg-white p-5 text-slate-900 shadow-xl">
            <p className="text-sm font-semibold text-slate-600">Question 2 of 4</p>
            <p className="mt-1 text-lg font-semibold">What would change if you removed the line that skips words where len(w) &lt; 3?</p>
            <div className="mt-4 flex items-center gap-4 rounded-xl border-2 border-red-500 bg-red-50 p-3">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
                <WaveIcon className="h-7 w-7" />
              </span>
              <span className="font-semibold">Recording... let go when done</span>
            </div>
            <p className="mt-4 rounded-xl border border-slate-200 p-3">
              "Phir chhote words jaise the, a, is bhi count honge, aur 'the' sabse top pe aayega."
            </p>
            <p className="mt-2 text-sm text-slate-600">✓ Transcribed by Wispr Flow in 0.4 s · Hindi</p>
          </div>
        </div>
      </section>

      {/* Fairness */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-3xl font-bold">Fair by design</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <Problem title="Never says 'cheated'" body="Reports say who to follow up with. You decide what happens next." />
          <Problem title="Judges meaning, not accent" body="Grammar, accent and mixing Hindi with English are never penalised." />
          <Problem title="No audio kept" body="Voice is turned into text and discarded. Only the text of answers is stored." />
        </div>
      </section>

      {/* CTA */}
      <section className="bg-slate-50 py-16">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 px-4 text-center">
          <h2 className="text-3xl font-bold">Try it with your next assignment</h2>
          <p className="text-lg text-slate-600">
            Sign up, load the sample class to see a full report, then share your first link.
          </p>
          <Link to={primary.to} className={`${btnPrimary} inline-flex items-center`}>
            {primary.label}
          </Link>
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-4 py-8 text-sm text-slate-600">
        Homework Defense · Built for a voice-first hackathon with Wispr Flow
      </footer>
    </div>
  )
}

/** Students who were given a code out loud can type it here. */
function StudentCode() {
  const [code, setCode] = useState('')
  const navigate = useNavigate()
  const valid = /^[A-Za-z2-9]{6}$/.test(code)
  function go(e: FormEvent) {
    e.preventDefault()
    if (valid) navigate(`/a/${code.toUpperCase()}`)
  }
  return (
    <form onSubmit={go} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3">
      <label htmlFor="code" className="font-semibold">
        Student? Enter your code
      </label>
      <input
        id="code"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\s/g, '').slice(0, 6))}
        placeholder="K7P2QX"
        autoCapitalize="characters"
        className="min-h-12 w-32 rounded-lg border border-slate-300 px-3 font-mono text-lg uppercase tracking-widest focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
      />
      <button type="submit" disabled={!valid} className="min-h-12 rounded-lg bg-slate-900 px-4 font-semibold text-white disabled:opacity-40">
        Start
      </button>
    </form>
  )
}

function HeroReport() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl" aria-label="Example report">
      <div className="flex items-center justify-between">
        <p className="text-xl font-bold">Riya Verma</p>
        <span className="rounded-full bg-red-600 px-3 py-1 text-sm font-semibold text-white">Needs conversation</span>
      </div>
      <p className="mt-3 flex items-start gap-2 rounded-xl bg-blue-50 p-3 text-sm">
        <WaveIcon className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
        <span>
          <strong>Voice:</strong> 2 of 3 answers spoken out loud; 1 typed or pasted
        </span>
      </p>
      <div className="mt-4 rounded-xl border border-slate-200 p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold">Why did you use a dictionary called counts?</p>
          <VerdictBadge verdict="cant_explain" />
        </div>
        <p className="mt-2 text-slate-700">"A dictionary is a data structure that stores key value pairs."</p>
        <p className="mt-2 inline-block rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold">
          Typed or pasted, not spoken in the app
        </p>
        <div className="mt-3 rounded-lg bg-blue-50 p-3 text-sm">
          <span className="font-semibold text-blue-700">You could ask: </span>
          What does counts look like after reading "the cat saw the dog"?
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-600">This report suggests where to talk to the student. It is not proof of misconduct.</p>
    </div>
  )
}

function Problem({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-slate-600">{body}</p>
    </div>
  )
}

function Step({ n, title, body }: { n: number; title: string; body: string }) {
  return (
    <li className="flex gap-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-700 text-lg font-bold text-white">
        {n}
      </span>
      <span>
        <span className="block text-lg font-semibold">{title}</span>
        <span className="mt-1 block text-slate-600">{body}</span>
      </span>
    </li>
  )
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-white" />
      <span>{children}</span>
    </li>
  )
}
