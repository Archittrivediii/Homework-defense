const R = 44
const C = 2 * Math.PI * R

/** Circular 30-second countdown. The number is always shown, so colour is never the only signal. */
export function Timer({
  remainingMs,
  totalMs,
  running,
}: {
  remainingMs: number
  totalMs: number
  running: boolean
}) {
  const seconds = Math.ceil(remainingMs / 1000)
  const frac = Math.max(0, Math.min(1, remainingMs / totalMs))
  const low = running && seconds <= 5
  const stroke = !running ? 'stroke-slate-300' : low ? 'stroke-red-600' : 'stroke-ink-950'

  return (
    <div
      role="timer"
      aria-label={`${seconds} seconds left`}
      className="relative h-24 w-24 shrink-0 sm:h-28 sm:w-28"
    >
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" strokeWidth="8" className="stroke-slate-100" />
        <circle
          cx="50"
          cy="50"
          r={R}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - frac)}
          className={`${stroke} transition-[stroke-dashoffset] duration-200 ease-linear`}
        />
      </svg>
      <span
        className={`absolute inset-0 flex items-center justify-center text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl ${
          low ? 'text-red-600' : 'text-ink-950'
        }`}
      >
        {seconds}
      </span>
    </div>
  )
}
