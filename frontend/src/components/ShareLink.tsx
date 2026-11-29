import { useState } from 'react'

export const shareUrl = (code: string) => `${window.location.origin}/a/${code}`

/** The link students open, with the code shown big enough to read out in class. */
export function ShareLink({ code, compact }: { code: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false)
  const url = shareUrl(code)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard blocked: the link is visible to copy by hand */
    }
  }
  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? '' : 'rounded-xl bg-slate-50 p-3'}`}>
      <span className="rounded-lg bg-white px-2 py-1 font-mono text-lg font-bold tracking-widest text-slate-900 ring-1 ring-slate-200">
        {code}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm text-slate-600" title={url}>
        {url}
      </span>
      <button
        type="button"
        onClick={copy}
        className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold hover:bg-slate-50"
        aria-label={`Copy student link for code ${code}`}
      >
        {copied ? 'Copied ✓' : 'Copy link'}
      </button>
    </div>
  )
}
