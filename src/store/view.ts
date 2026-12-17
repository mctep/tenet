import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { asChange, latest } from '../domain/merge'
import { conflictedIds, previewChange, type DiffMark } from '../domain/model'
import type { ChangeRequest, PullRequest, Requirement } from '../domain/types'
import { useQueue, useWorkspace } from './workspace'

export const NEXT = 'next'

export interface ProjectView {
  /** Requirements as they would be on the selected version. */
  requirements: Requirement[]
  /** What is applied on top of main: the next merge being assembled, or an open PR. */
  change?: ChangeRequest
  /** Set when `change` is a pull request. */
  pr?: PullRequest
  marks: Record<string, DiffMark>
  /** Wording on main for requirements the change rewords. */
  before: Record<string, string>
  conflicted: Set<string>
}

/** main, the next merge (`?on=next`) or an open PR (`?on=PR-43`) — whichever `on` selects. */
export function useProjectView(on?: string | null): ProjectView {
  const [params] = useSearchParams()
  const id = on === undefined ? params.get('on') : on
  const requirements = useWorkspace((s) => s.requirements)
  const prs = useWorkspace((s) => s.prs)
  const q = useQueue()
  return useMemo(() => {
    const pr = prs.find((p) => p.id === id && p.status === 'open')
    const change =
      id === NEXT && q.next.length
        ? asChange(NEXT, 'Picked requests', 'not a branch yet', q.next, undefined, q.open)
        : pr
          ? asChange(pr.id, pr.title, pr.branch, pr.proposals, latest(pr).result)
          : undefined
    if (!change) return { requirements, marks: {}, before: {}, conflicted: new Set<string>() }
    return { ...previewChange(requirements, change), change, pr, conflicted: conflictedIds(change) }
  }, [requirements, prs, q, id])
}
