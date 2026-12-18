import { useEffect } from 'react'
import type { Requirement } from '../../domain/types'

/**
 * ↑/↓ move through requirements in reading order; n/p walk through what a change touches, skipping the rest.
 * Enter opens the selected one, where opening is a separate step (`onOpen`).
 */
export function useRequirementKeys({
  ordered,
  changed,
  selected,
  select,
  onOpen,
}: {
  ordered: Requirement[]
  changed: Requirement[]
  selected?: string
  select: (id: string) => void
  onOpen?: (id: string) => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, [role=dialog]') || e.metaKey || e.ctrlKey) return
      if ((e.key === 'n' || e.key === 'p') && changed.length) {
        e.preventDefault()
        const i = changed.findIndex((r) => r.id === selected)
        const step = e.key === 'n' ? 1 : -1
        // Not on a change yet: n starts from the first one, p from the last.
        const next = i < 0 ? changed[step > 0 ? 0 : changed.length - 1] : changed[(i + step + changed.length) % changed.length]
        select(next.id)
        return
      }
      if (e.key === 'Enter' && onOpen && selected && !t.closest('a, button')) {
        e.preventDefault()
        onOpen(selected)
        return
      }
      const down = e.key === 'ArrowDown'
      const up = e.key === 'ArrowUp'
      if (!down && !up) return
      e.preventDefault()
      const i = ordered.findIndex((r) => r.id === selected)
      const next = ordered[Math.min(Math.max(i + (down ? 1 : -1), 0), ordered.length - 1)]
      if (next) select(next.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
}
