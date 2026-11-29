import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusBadge, VerdictBadge } from './VerdictBadge'

describe('VerdictBadge', () => {
  it.each([
    ['consistent', 'Consistent', 'bg-green-600'],
    ['partial', 'Partial', 'bg-amber-500'],
    ['cant_explain', "Can't explain", 'bg-red-600'],
  ] as const)('%s shows a word and colour', (v, label, cls) => {
    render(<VerdictBadge verdict={v} />)
    expect(screen.getByText(label)).toHaveClass(cls)
  })

  it('never says cheated', () => {
    const { container } = render(
      <>
        <StatusBadge status="needs_conversation" />
        <StatusBadge status="recommend_follow_up" />
        <StatusBadge status="looks_consistent" />
      </>,
    )
    expect(container.textContent?.toLowerCase()).not.toMatch(/cheat|plagiar/)
  })
})
