import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { btnPrimary, btnSecondary, Header, Shell } from '../components/Layout'
import { VerdictBadge } from '../components/VerdictBadge'
import { WaveIcon } from '../components/WaveIcon'

export default function LandingPage() {
  const { user } = useAuth()
  const primary = user
    ? { to: '/dashboard', label: 'Go to your dashboard' }
    : { to: '/login?mode=signup', label: 'Create a free teacher account' }

  return (
    <Shell sky="full">
      <Header
        center={
          <>
            <a href="#how" className="hover:text-ink-950">How it works</a>
            <a href="#teachers" className="hover:text-ink-950">For teachers</a>
            <a href="#voice" className="hover:text-ink-950">Why voice</a>
            <a href="#faq" className="hover:text-ink-950">FAQ</a>
          </>
        }
      />

      {/* ---------------------------------------------------------------- hero */}
      <section className="mx-auto flex max-w-4xl flex-col items-center gap-6 px-5 pt-10 text-center sm:pt-16">
        <span className="eyebrow">Voice-first · Any language</span>
        <h1 className="display text-[2.15rem] leading-[1.08] sm:text-6xl">
          If they wrote it,{' '}
          <br className="hidden sm:block" />
          they can explain it.
        </h1>
        <p className="max-w-xl text-ink-600">
          Students defend their own homework out loud, in any language, in about 3 minutes. You get a
          short report in English on who to talk to, without accusing anyone.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link to={primary.to} className={btnPrimary}>
            {primary.label}
          </Link>
          <a href="#how" className={btnSecondary}>
            See how it works
          </a>
        </div>
        <StudentCode />
      </section>

      <HeroArc />

      {/* ------------------------------------------------------------ approach */}
      <section className="mx-auto flex max-w-3xl flex-col items-center gap-5 px-5 py-20 text-center">
        <span className="eyebrow">Our approach</span>
        <h2 className="display text-3xl leading-tight sm:text-[2.6rem]">
          Checking homework shouldn't feel
          <br className="hidden sm:block" /> like an accusation.
        </h2>
        <p className="max-w-xl text-ink-600">
          AI detectors guess from writing style and flag honest students. A viva for every student
          takes hours. We ask each student four quick questions about their own work, out loud, and
          show you where a conversation would help.
        </p>
      </section>

      {/* ------------------------------------------------------- where to begin */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-6 px-5 pb-20">
        <span className="section-label max-w-xs">Where to begin</span>
        <h2 className="display mt-4 text-3xl leading-tight sm:text-4xl">
          Start with what they submitted.
          <br /> Ask about it out loud.
        </h2>
        <div className="mt-10 grid items-center gap-8 lg:grid-cols-[1.15fr_1fr]">
          <div className="sky relative overflow-hidden rounded-3xl p-6 sm:p-10">
            <QuestionMock />
          </div>
          <div className="flex flex-col gap-5 lg:pl-6">
            <span className="text-sm font-semibold text-ink-400">01</span>
            <h3 className="display text-2xl leading-snug">
              A conversation that starts
              <br /> with their own work.
            </h3>
            <p className="text-ink-600">
              Gemini reads the exact submission and writes four questions that quote it: why this
              choice, what if it changed, how would you modify it.
            </p>
            <ul className="flex flex-col gap-3 text-sm text-ink-800">
              <Check>Share one link per assignment; students need no account</Check>
              <Check>30 seconds per question, answered by voice</Check>
              <Check>A report for you within seconds of the last answer</Check>
            </ul>
            <Link to={primary.to} className={`${btnPrimary} w-fit`}>
              {user ? 'Open dashboard' : 'Create your first assignment'}
            </Link>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- how it works */}
      <section className="mx-auto max-w-6xl px-5 pb-24">
        <div className="flex flex-col items-center gap-4 text-center">
          <span className="eyebrow">How it works</span>
          <h2 className="display text-3xl sm:text-4xl">Small questions. Real understanding.</h2>
          <p className="max-w-xl text-ink-600">Three steps, about three minutes per student.</p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          <StepCard n="1" title="Share an assignment link" body="Create an assignment and send its link or 6-letter code to your class.">
            <div className="card flex flex-col gap-2 p-4 text-left">
              <span className="text-xs font-semibold text-ink-400">Student link</span>
              <span className="font-mono text-2xl font-bold tracking-[0.2em]">K7P2QX</span>
              <span className="truncate text-xs text-ink-400">homework-defense.onrender.com/a/K7P2QX</span>
            </div>
          </StepCard>
          <StepCard n="2" title="Students answer out loud" body="Four questions about their own submission. They hold the mic and speak, in any language.">
            <div className="card flex items-center gap-3 p-4">
              <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-500 text-white">
                <span className="absolute inset-0 animate-ping rounded-full bg-red-400 opacity-30" />
                <WaveIcon className="relative h-6 w-6" />
              </span>
              <div className="flex flex-1 items-end gap-1">
                {[30, 60, 90, 50, 75, 40, 65, 35].map((h, i) => (
                  <span key={i} className="w-1.5 rounded-full bg-red-400" style={{ height: `${h * 0.32}px` }} />
                ))}
              </div>
              <span className="text-sm font-semibold tabular-nums">0:18</span>
            </div>
          </StepCard>
          <StepCard n="3" title="You see who to talk to" body="Reports in English with evidence, sorted so students who need a conversation come first.">
            <div className="card flex flex-col gap-2 p-4 text-left text-sm">
              <StatusRow name="Riya V." status="Needs conversation" cls="bg-red-600 text-white" />
              <StatusRow name="Kabir S." status="Follow-up" cls="bg-amber-400 text-ink-950" />
              <StatusRow name="Aarav S." status="Consistent" cls="bg-green-600 text-white" />
            </div>
          </StepCard>
        </div>
      </section>

      {/* ------------------------------------------------------ teachers bento */}
      <section id="teachers" className="mx-auto max-w-6xl scroll-mt-6 px-5 pb-24">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <span className="section-label max-w-xs">What you see</span>
            <h2 className="display mt-4 text-3xl leading-tight sm:text-4xl">
              Understanding starts with
              <br /> the whole picture.
            </h2>
          </div>
          <Link to={user ? '/dashboard' : '/login?mode=signup'} className={`${btnSecondary} w-fit`}>
            Try the sample class
          </Link>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-6">
          <Bento className="md:col-span-3" title="Voice summary" body="How many answers were spoken out loud, and which were typed or pasted.">
            <div className="flex flex-col gap-3">
              <Bar label="Spoken (Wispr Flow)" value={3} total={4} cls="bg-sky-500" />
              <Bar label="Typed or pasted" value={1} total={4} cls="bg-slate-300" />
            </div>
          </Bento>
          <Bento className="md:col-span-3" title="Evidence for every verdict" body="A quote from the answer next to the part of the submission it was compared with.">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm text-ink-800">“counts.get gives zero the first time, so no KeyError”</p>
              <VerdictBadge verdict="consistent" />
            </div>
            <p className="mt-2 rounded-lg bg-slate-50 p-2 font-mono text-xs text-ink-600">counts[w] = counts.get(w, 0) + 1</p>
          </Bento>
          <Bento className="md:col-span-2" title="Honest timing" body="When they started speaking, not just when text appeared.">
            <p className="display text-4xl tabular-nums">
              1.4<span className="text-xl text-ink-400"> s</span>
            </p>
            <p className="text-xs text-ink-400">to start answering</p>
          </Bento>
          <Bento className="md:col-span-2" title="Questions you could ask" body="A follow-up for every answer, ready for a short chat.">
            <p className="rounded-xl bg-sky-50 p-3 text-sm text-ink-800">What happens to words tied on the same count?</p>
          </Bento>
          <Bento className="md:col-span-2" title="Side by side" body="Compare two students on the same assignment.">
            <div className="grid grid-cols-2 gap-2 text-center text-xs font-semibold">
              <span className="rounded-lg bg-green-50 p-2 text-green-700">4 of 4 spoken</span>
              <span className="rounded-lg bg-red-50 p-2 text-red-700">2 of 3 spoken</span>
            </div>
          </Bento>
          <Bento
            className="md:col-span-6"
            title="Any language, read in English"
            body="Students answer in Hindi, Tamil, Bengali, Telugu, Marathi or a mix. You read a faithful English translation, with their own words one click away."
          >
            <div className="grid gap-3 md:grid-cols-3">
              {[
                ['Bengali', 'bn', 'ছোট শব্দগুলোও গোনা হবে', 'Small words would also be counted'],
                ['Marathi', 'mr', 'प्रत्येक शब्द लगेच शोधता येतो', 'Each word can be found right away'],
                ['Hinglish', 'hi', 'get zero deta hai naye word ke liye', 'get gives zero for a new word'],
              ].map(([name, code, original, english]) => (
                <div key={name} className="flex flex-col gap-1.5 rounded-xl bg-white p-3 ring-1 ring-slate-200">
                  <span className="w-fit rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-800">
                    Translated from {name}
                  </span>
                  <p className="text-sm text-ink-950">“{english}”</p>
                  <p className="text-xs text-ink-400" lang={code}>
                    “{original}”
                  </p>
                </div>
              ))}
            </div>
          </Bento>
        </div>
      </section>

      {/* ------------------------------------------------------------ why voice */}
      <section id="voice" className="mx-auto max-w-6xl scroll-mt-6 px-5 pb-24">
        <div className="flex flex-col items-center gap-4 text-center">
          <span className="eyebrow">Why voice</span>
          <h2 className="display text-3xl sm:text-4xl">Why voice?</h2>
          <p className="max-w-xl text-ink-600">
            A typed answer can be pasted from a chatbot in seconds. Explaining your own work out loud,
            against a 30-second timer, is hard to fake.
          </p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          <Plan
            label="Spoken"
            icon={<WaveIcon className="h-5 w-5" />}
            title="Transcribed by Wispr Flow"
            body="The student holds the mic and speaks in their own language; Wispr Flow turns it into text."
            points={['Any Indian language, or a mix', 'Translated to English for you', 'Code words spelled right']}
          />
          <Plan
            featured
            label="What makes it work"
            icon={<span className="text-lg">✓</span>}
            title="Checked by the server"
            body="Each answer is compared with what the server itself transcribed from live audio."
            points={['Pasted answers show as typed', 'The browser cannot fake it', 'Edits after speaking are flagged']}
          />
          <Plan
            label="Scored"
            icon={<span className="text-lg">≈</span>}
            title="Judged on meaning"
            body="Gemini compares the answer with the submission, not with a perfect answer."
            points={['Grammar, accent and language never count', 'Evidence quoted from both', 'Never says "cheated"']}
          />
        </div>
      </section>

      {/* ------------------------------------------------------------------ faq */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-6 px-5 pb-24">
        <div className="flex flex-col items-center gap-4 text-center">
          <span className="eyebrow">Good to know</span>
          <h2 className="display text-3xl sm:text-4xl">Questions before you begin?</h2>
        </div>
        <div className="mt-10 flex flex-col gap-3">
          <Faq q="Do students need an account?">
            No. They open your assignment link, type their name, paste their work and answer. Only
            teachers sign in.
          </Faq>
          <Faq q="Can students answer in their own language?">
            Yes. Students can speak Hindi, Tamil, Bengali, Telugu, Marathi and other languages, or mix
            them. Their answer is kept as they said it, and translated into English for you. Scoring
            judges meaning only, so accent, grammar and language never count against them.
          </Faq>
          <Faq q="What if a student is just nervous?">
            Reports never say "cheated". They say who might need a conversation, with evidence, and you
            decide what happens next.
          </Faq>
          <Faq q="What do students need?">
            A laptop or phone with a microphone and a browser such as Chrome or Edge. Nothing to
            install and no account: they open your link, allow the microphone, and answer.
          </Faq>
          <Faq q="Which AI services does it use?">
            Wispr Flow turns speech into text. Google Gemini writes the questions from the student's
            work, checks each answer against it, and translates answers into English. Keys and data
            stay on our server, never in the browser.
          </Faq>
          <Faq q="Is the students' audio stored?">
            No. The recording is turned into text and discarded. Only the text of answers is kept.
          </Faq>
          <Faq q="How does it spot pasted answers?">
            The server keeps the text of every recording it transcribed. If the submitted answer does
            not come from those recordings, it is labelled typed or pasted.
          </Faq>
        </div>
      </section>

      {/* ---------------------------------------------------------- final CTA */}
      <section className="sky relative mx-2 overflow-hidden rounded-[28px] px-5 py-24 text-center sm:mx-3">
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-5">
          <span className="eyebrow">Your next assignment</span>
          <h2 className="display text-3xl leading-tight sm:text-5xl">
            You don't have to check
            <br /> every answer twice.
          </h2>
          <p className="text-ink-600">Sign up, load the sample class, then share your first link.</p>
          <Link to={primary.to} className={btnPrimary}>
            {primary.label}
          </Link>
        </div>
      </section>

      <Footer ctaTo={primary.to} />
    </Shell>
  )
}

/* ================================================================ pieces */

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
    <form onSubmit={go} className="flex items-center gap-2 rounded-full border border-white/80 bg-white/70 p-1.5 pl-4 shadow-sm backdrop-blur">
      <label htmlFor="code" className="text-sm font-medium text-ink-600">
        <span className="hidden sm:inline">Student? Enter your code</span>
        <span className="sm:hidden">Student code</span>
      </label>
      <input
        id="code"
        aria-label="Student? Enter your code"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\s/g, '').slice(0, 6))}
        placeholder="K7P2QX"
        autoCapitalize="characters"
        className="h-10 w-28 rounded-full border border-slate-200 bg-white px-3 text-center font-mono font-semibold uppercase tracking-widest focus:border-ink-800 focus:outline-none"
      />
      <button type="submit" disabled={!valid} className="h-10 rounded-full bg-ink-950 px-4 text-sm font-semibold text-white disabled:opacity-30">
        Start
      </button>
    </form>
  )
}

/** Five tilted cards on an arc, like photos on a line, each showing a moment of a defense. */
function HeroArc() {
  const cards: { rot: number; y: number; z: string; hide?: boolean; el: ReactNode }[] = [
    { rot: -14, y: 70, z: 'z-0', hide: true, el: <MiniQuestion /> },
    { rot: -7, y: 22, z: 'z-10', el: <MiniRecording /> },
    { rot: 0, y: 0, z: 'z-20', el: <MiniTranscript /> },
    { rot: 7, y: 22, z: 'z-10', el: <MiniVerdict /> },
    { rot: 14, y: 70, z: 'z-0', hide: true, el: <MiniFollowUp /> },
  ]
  return (
    <div className="relative mx-auto mt-14 max-w-5xl px-5" aria-hidden="true">
      <svg viewBox="0 0 1000 260" className="absolute inset-x-0 top-24 mx-auto w-full max-w-5xl" fill="none">
        <path d="M30 250 Q500 -60 970 250" stroke="#94a3b8" strokeOpacity="0.5" strokeDasharray="2 8" strokeLinecap="round" strokeWidth="2" />
      </svg>
      <div className="relative flex items-start justify-center gap-3 sm:gap-5">
        {cards.map((c, i) => (
          <div
            key={i}
            className={`${c.z} ${c.hide ? 'hidden md:block' : ''} w-40 shrink-0 sm:w-48`}
            style={{ transform: `translateY(${c.y}px) rotate(${c.rot}deg)` }}
          >
            <div className="h-52 overflow-hidden rounded-[22px] border border-white/70 bg-white/90 p-4 text-left shadow-[0_24px_48px_-24px_rgb(10_21_48/0.45)] backdrop-blur sm:h-60">
              {c.el}
            </div>
          </div>
        ))}
      </div>
      <div className="h-24" />
    </div>
  )
}

const MiniLabel = ({ children }: { children: ReactNode }) => (
  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">{children}</span>
)

function MiniQuestion() {
  return (
    <div className="flex h-full flex-col justify-between">
      <MiniLabel>Question 1 of 4</MiniLabel>
      <p className="text-sm font-semibold leading-snug">Why did you use counts.get(w, 0) instead of a list?</p>
      <span className="w-fit rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-800">Why this choice</span>
    </div>
  )
}
function MiniRecording() {
  return (
    <div className="flex h-full flex-col items-center justify-between">
      <MiniLabel>Answer out loud</MiniLabel>
      <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-red-500 text-white">
        <span className="absolute inset-0 animate-ping rounded-full bg-red-400 opacity-30" />
        <WaveIcon className="relative h-7 w-7" />
      </span>
      <span className="display text-2xl tabular-nums">0:21</span>
    </div>
  )
}
function MiniTranscript() {
  return (
    <div className="flex h-full flex-col justify-between gap-2">
      <MiniLabel>Spoken in Tamil</MiniLabel>
      <p className="text-sm leading-snug text-ink-800" lang="ta">
        “சிறிய வார்த்தைகளும் எண்ணப்படும்”
      </p>
      <p className="rounded-lg bg-violet-50 p-2 text-xs leading-snug text-violet-900">
        “Small words would also be counted”
      </p>
      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-700">
        <WaveIcon className="h-3.5 w-3.5" /> Tamil → English
      </span>
    </div>
  )
}
function MiniVerdict() {
  return (
    <div className="flex h-full flex-col justify-between">
      <MiniLabel>Verdict</MiniLabel>
      <div className="flex flex-col gap-2">
        <VerdictBadge verdict="consistent" />
        <p className="text-xs text-ink-600">“change reverse=True to reverse=False”</p>
      </div>
      <span className="text-[11px] font-semibold text-ink-400">Started speaking after 1.1 s</span>
    </div>
  )
}
function MiniFollowUp() {
  return (
    <div className="flex h-full flex-col justify-between">
      <MiniLabel>You could ask</MiniLabel>
      <p className="text-sm leading-snug text-ink-800">What would clean do with a word like "don't"?</p>
      <span className="w-fit rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">Follow-up</span>
    </div>
  )
}

function QuestionMock() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <div className="card p-5">
        <div className="flex items-center justify-between">
          <MiniLabel>Question 2 of 4</MiniLabel>
          <span className="flex h-11 w-11 items-center justify-center rounded-full border-4 border-ink-950 text-sm font-bold tabular-nums">24</span>
        </div>
        <p className="mt-3 font-semibold leading-snug">
          What would change in your output if you removed the line that skips words where len(w) &lt; 3?
        </p>
      </div>
      <div className="card flex items-center gap-3 p-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink-950 text-white">
          <WaveIcon className="h-5 w-5" />
        </span>
        <p className="text-sm text-ink-800">“Then small words like the and a would be counted, and the would be on top.”</p>
      </div>
      <p className="text-center text-xs font-semibold text-ink-600">✓ Transcribed by Wispr Flow in 0.4 s</p>
    </div>
  )
}

function Check({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-950 text-[10px] text-white">✓</span>
      <span>{children}</span>
    </li>
  )
}

function StepCard({ n, title, body, children }: { n: string; title: string; body: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="card-soft flex h-48 flex-col justify-center p-5">{children}</div>
      <div className="flex gap-3">
        <span className="text-sm font-semibold text-ink-400">0{n}</span>
        <div>
          <h3 className="font-semibold">{title}</h3>
          <p className="mt-1 text-sm text-ink-600">{body}</p>
        </div>
      </div>
    </div>
  )
}

function StatusRow({ name, status, cls }: { name: string; status: string; cls: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="font-medium">{name}</span>
      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{status}</span>
    </div>
  )
}

function Bento({ title, body, className = '', children }: { title: string; body: string; className?: string; children: ReactNode }) {
  return (
    <div className={`card flex flex-col justify-between gap-6 p-5 ${className}`}>
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-sm text-ink-600">{body}</p>
      </div>
      <div className="card-soft p-4">{children}</div>
    </div>
  )
}

function Bar({ label, value, total, cls }: { label: string; value: number; total: number; cls: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs font-semibold text-ink-600">
        <span>{label}</span>
        <span className="tabular-nums">
          {value} of {total}
        </span>
      </div>
      <div className="mt-1.5 h-2.5 rounded-full bg-white">
        <div className={`h-full rounded-full ${cls}`} style={{ width: `${(value / total) * 100}%` }} />
      </div>
    </div>
  )
}

function Plan({
  label,
  icon,
  title,
  body,
  points,
  featured,
}: {
  label: string
  icon: ReactNode
  title: string
  body: string
  points: string[]
  featured?: boolean
}) {
  return (
    <div className={`card overflow-hidden ${featured ? 'ring-2 ring-ink-950 md:-translate-y-3' : ''}`}>
      <div
        className={`py-2 text-center text-[11px] font-semibold uppercase tracking-[0.16em] ${
          featured ? 'bg-ink-950 text-white' : 'bg-slate-50 text-ink-600'
        }`}
      >
        {label}
      </div>
      <div className="flex flex-col gap-4 p-6">
        <span className={`flex h-10 w-10 items-center justify-center rounded-full ${featured ? 'bg-ink-950 text-white' : 'bg-sky-100 text-ink-950'}`}>
          {icon}
        </span>
        <div>
          <h3 className="text-lg font-semibold">{title}</h3>
          <p className="mt-1 text-sm text-ink-600">{body}</p>
        </div>
        <ul className="flex flex-col gap-2 border-t border-slate-100 pt-4 text-sm text-ink-800">
          {points.map((p) => (
            <li key={p} className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-ink-950" /> {p}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function Faq({ q, children }: { q: string; children: ReactNode }) {
  return (
    <details className="card group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
        {q}
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink-950 text-white transition group-open:rotate-45">
          +
        </span>
      </summary>
      <p className="mt-3 text-sm text-ink-600">{children}</p>
    </details>
  )
}

function Footer({ ctaTo }: { ctaTo: string }) {
  return (
    <footer className="relative mx-2 mb-2 mt-3 overflow-hidden rounded-[28px] bg-ink-950 px-6 pt-12 text-white sm:mx-3 sm:mb-3 sm:px-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <h2 className="text-3xl font-medium leading-tight tracking-[-0.035em] text-white sm:text-4xl">
            Make your next assignment
            <br /> a conversation.
          </h2>
          <Link
            to={ctaTo}
            className="inline-flex min-h-12 w-fit items-center rounded-full bg-white px-6 text-sm font-semibold text-ink-950 hover:bg-sky-50"
          >
            Get started free
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-8 border-t border-white/10 pt-8 text-sm sm:grid-cols-4">
          <FooterCol title="Product" links={[['How it works', '#how'], ['For teachers', '#teachers'], ['Why voice', '#voice'], ['FAQ', '#faq']]} />
          <FooterCol title="Teachers" links={[['Sign in', '/login'], ['Create account', '/login?mode=signup'], ['Dashboard', '/dashboard']]} />
          <FooterCol title="Built with" links={[['Wispr Flow', '#voice'], ['Gemini', '#voice'], ['Supabase', '#faq']]} />
          <FooterCol title="Fairness" links={[['Never says “cheated”', '#voice'], ['No audio kept', '#faq'], ['Any language', '#faq']]} />
        </div>
      </div>
      <p
        aria-hidden="true"
        className="pointer-events-none mt-10 select-none bg-gradient-to-b from-white/80 via-sky-200/50 to-transparent bg-clip-text text-center text-[22vw] font-semibold leading-[0.8] tracking-[-0.06em] text-transparent sm:text-[17vw]"
      >
        defense
      </p>
    </footer>
  )
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/50">{title}</span>
      {links.map(([label, href]) =>
        href.startsWith('/') ? (
          <Link key={label} to={href} className="text-white/80 hover:text-white">
            {label}
          </Link>
        ) : (
          <a key={label} href={href} className="text-white/80 hover:text-white">
            {label}
          </a>
        ),
      )}
    </div>
  )
}
