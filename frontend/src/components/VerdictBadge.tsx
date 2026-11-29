import type { OverallStatus, Verdict } from '../types'

// Colour is never the only signal: every badge carries a word.
export const VERDICT_STYLE: Record<Verdict, { label: string; className: string }> = {
  consistent: { label: 'Consistent', className: 'bg-green-600 text-white' },
  partial: { label: 'Partial', className: 'bg-amber-500 text-slate-900' },
  cant_explain: { label: "Can't explain", className: 'bg-red-600 text-white' },
}

export const STATUS_STYLE: Record<OverallStatus, { label: string; className: string }> = {
  looks_consistent: { label: 'Looks consistent', className: 'bg-green-600 text-white' },
  recommend_follow_up: { label: 'Recommend follow-up', className: 'bg-amber-500 text-slate-900' },
  needs_conversation: { label: 'Needs conversation', className: 'bg-red-600 text-white' },
}

const base = 'inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold'

export function VerdictBadge({ verdict }: { verdict: Verdict | null }) {
  if (!verdict) return <span className={`${base} bg-slate-200 text-slate-700`}>Not scored</span>
  const s = VERDICT_STYLE[verdict]
  return <span className={`${base} ${s.className}`}>{s.label}</span>
}

export function StatusBadge({ status }: { status: OverallStatus | null }) {
  if (!status) return <span className={`${base} bg-slate-200 text-slate-700`}>In progress</span>
  const s = STATUS_STYLE[status]
  return <span className={`${base} ${s.className}`}>{s.label}</span>
}
