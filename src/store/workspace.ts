import { useMemo } from 'react'
import { create } from 'zustand'
import {
  alternativesOf,
  editProposal,
  emptyQueue,
  findingProposals,
  latest,
  mergePullRequest,
  planNext,
  prTitle,
  withDependents,
  type QueueDecisions,
} from '../domain/merge'
import type {
  ConflictResolution,
  Proposal,
  PullRequest,
  Requirement,
  Revision,
  UnexplainedDecision,
} from '../domain/types'
import { generate, REVEAL_CAPTURE_WORDING } from '../mocks/agent'
import { ME, TODAY } from '../mocks/project'
import { ASK_PROPOSALS, ASKS, CONFLICTS } from '../mocks/queue'
import { REQUIREMENTS } from '../mocks/requirements'

interface WorkspaceState {
  /** Main. */
  requirements: Requirement[]
  /** Requirement changes from sessions and hand edits, not merged yet. Findings are derived from main. */
  waiting: Proposal[]
  queue: QueueDecisions
  prs: PullRequest[]
  /** Requirement ids touched by the last merge, highlighted for a while. */
  justMerged: { prId: string; ids: string[] } | null

  pick: (id: string, on: boolean) => void
  setWording: (id: string, text: string | null) => void
  resolveConflict: (id: string, res: ConflictResolution | null) => void
  /** A hand edit on main goes to the queue, picked. */
  proposeEdit: (reqId: string, text: string) => void
  createPr: () => string | null
  /** Change the PR's requirements: reword some, drop some. Makes a new revision. */
  revisePr: (prId: string, change: { wording: Record<string, string>; drop: string[] }) => void
  decideUnexplained: (prId: string, hunkId: string, d: UnexplainedDecision) => void
  /** A new test failed on main's code: bring the code to the requirement, or reword it to what the code does. */
  settleFailing: (prId: string, reqId: string, right: 'requirement' | 'code') => void
  mergePr: (prId: string) => void
  reset: () => void
}

const initial = () => ({
  requirements: REQUIREMENTS,
  waiting: ASK_PROPOSALS,
  queue: emptyQueue(),
  prs: [] as PullRequest[],
  justMerged: null,
})

const now = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

const askTitle = (sessionId: string) => ASKS.find((a) => a.sessionId === sessionId)?.title

/** Every proposal that could go next: waiting ones plus findings, minus what an open PR already carries. */
export function queueOf(s: Pick<WorkspaceState, 'requirements' | 'waiting' | 'prs'>): Proposal[] {
  const inPr = new Set(s.prs.filter((p) => p.status === 'open').flatMap((p) => p.proposals.map((x) => x.reqId)))
  return [...s.waiting, ...findingProposals(s.requirements, ME, TODAY)].filter((p) => !inPr.has(p.reqId))
}

/** Pace of the mock agents: slow enough to read each step as it happens. */
const WRITE_MS = 2400
const CHECK_MS = 1800

export const useWorkspace = create<WorkspaceState>((set, get) => {
  const patchPr = (id: string, fn: (pr: PullRequest) => PullRequest) =>
    set((s) => ({ prs: s.prs.map((p) => (p.id === id ? fn(p) : p)) }))

  /** Start a revision: the agents write code for `rewritten`, then checks run one by one. */
  const startRevision = (prId: string, proposals: Proposal[], decisions: PullRequest['decisions'], reason: string, rewritten: string[]) => {
    const pr = get().prs.find((p) => p.id === prId)
    if (!pr) return
    const rev: Revision = {
      n: pr.revisions.length + 1,
      reason,
      at: now(),
      rewritten,
      result: generate(proposals, decisions, get().requirements),
      phase: 'writing',
      step: 0,
    }
    patchPr(prId, (p) => ({ ...p, proposals, decisions, revisions: [...p.revisions, rev] }))
    animate(prId, rev.n)
  }

  const animate = (prId: string, n: number) => {
    const tick = () => {
      const pr = get().prs.find((p) => p.id === prId)
      const rev = pr && latest(pr)
      if (!pr || !rev || rev.n !== n || rev.phase === 'ready') return
      const writeSteps = Math.max(1, rev.rewritten.length)
      const next: Revision =
        rev.phase === 'writing'
          ? rev.step + 1 >= writeSteps
            ? { ...rev, phase: 'checking', step: 0 }
            : { ...rev, step: rev.step + 1 }
          : rev.step + 1 >= rev.result.checks.length
            ? { ...rev, phase: 'ready', step: rev.result.checks.length }
            : { ...rev, step: rev.step + 1 }
      patchPr(prId, (p) => ({ ...p, revisions: [...p.revisions.slice(0, -1), next] }))
      if (next.phase !== 'ready') setTimeout(tick, next.phase === 'writing' ? WRITE_MS : CHECK_MS)
    }
    setTimeout(tick, WRITE_MS)
  }

  return {
    ...initial(),

    pick: (id, on) =>
      set((s) => {
        const others = new Set(alternativesOf(queueOf(s), id).map((p) => p.id))
        const picked = s.queue.picked.filter((x) => x !== id && !others.has(x))
        return { queue: { ...s.queue, picked: on ? [...picked, id] : picked } }
      }),
    setWording: (id, text) =>
      set((s) => {
        const wording = { ...s.queue.wording }
        if (text === null) delete wording[id]
        else wording[id] = text
        return { queue: { ...s.queue, wording } }
      }),
    resolveConflict: (id, res) =>
      set((s) => {
        const conflicts = { ...s.queue.conflicts }
        if (res === null) delete conflicts[id]
        else conflicts[id] = res
        return { queue: { ...s.queue, conflicts } }
      }),
    proposeEdit: (reqId, text) => {
      const r = get().requirements.find((x) => x.id === reqId)
      if (!r) return
      const p = editProposal(r, text, ME, TODAY)
      set((s) => ({ waiting: [...s.waiting.filter((x) => x.id !== p.id), p] }))
      get().pick(p.id, true)
    },

    createPr: () => {
      const s = get()
      const plan = planNext(queueOf(s), s.queue, CONFLICTS, s.requirements, ME, TODAY)
      if (!plan.next.length || plan.open.length) return null
      const id = `PR-${43 + s.prs.length}`
      const pr: PullRequest = {
        id,
        title: prTitle(plan.next, askTitle),
        branch: `next/${id.toLowerCase()}`,
        createdAt: TODAY,
        createdBy: ME,
        proposals: [],
        decisions: {},
        revisions: [],
        status: 'open',
      }
      const ids = new Set(plan.included.map((p) => p.id))
      set({ prs: [...s.prs, pr], queue: { ...s.queue, picked: s.queue.picked.filter((x) => !ids.has(x)) } })
      startRevision(
        id,
        plan.next,
        {},
        `Opened from ${plan.next.length} requirement change${plan.next.length === 1 ? '' : 's'}`,
        plan.next.filter((p) => p.needsCode || p.needsTest).map((p) => p.reqId),
      )
      return id
    },

    revisePr: (prId, { wording, drop }) => {
      const pr = get().prs.find((p) => p.id === prId)
      if (!pr) return
      const dropped = new Set(drop.flatMap((d) => withDependents(pr.proposals, d)))
      const reworded = Object.keys(wording).filter((id) => !dropped.has(id))
      const proposals = pr.proposals
        .filter((p) => !dropped.has(p.reqId))
        .map((p) =>
          wording[p.reqId] !== undefined && wording[p.reqId] !== p.after
            ? {
                ...p,
                after: wording[p.reqId],
                source: { kind: 'written' as const, author: ME, at: TODAY, note: `Reworded in review of ${prId}.` },
              }
            : p,
        )
      if (!proposals.length) return
      const reason = [
        reworded.length ? `Reworded ${reworded.join(', ')}` : '',
        dropped.size ? `dropped ${[...dropped].join(', ')}` : '',
      ]
        .filter(Boolean)
        .join(' · ')
      startRevision(prId, proposals, pr.decisions, reason.charAt(0).toUpperCase() + reason.slice(1), reworded)
    },

    decideUnexplained: (prId, hunkId, d) => {
      const pr = get().prs.find((p) => p.id === prId)
      const ful5 = get().requirements.find((r) => r.id === 'FUL-5')
      if (!pr || !ful5) return
      const decisions = { ...pr.decisions, [hunkId]: d }
      if (d === 'forbid')
        return startRevision(prId, pr.proposals, decisions, 'Repeat reveal forbidden: the agent fixed the status page instead', ['FUL-3'])
      const capture: Proposal = {
        id: 'capture:FUL-5',
        kind: 'modified',
        reqId: 'FUL-5',
        module: ful5.module,
        section: ful5.section,
        before: ful5.text,
        after: REVEAL_CAPTURE_WORDING,
        source: { kind: 'written', author: ME, at: TODAY, note: `Kept the agent’s change in ${prId}.` },
        dependsOn: ful5.dependsOn,
        origin: 'pr',
        needsCode: true,
      }
      startRevision(prId, [...pr.proposals, capture], decisions, 'FUL-5 widened: a code can be shown again within 10 minutes', ['FUL-5'])
    },

    settleFailing: (prId, reqId, right) => {
      const pr = get().prs.find((p) => p.id === prId)
      const f = pr && latest(pr).result.failing.find((x) => x.reqId === reqId)
      if (!pr || !f) return
      const proposals = pr.proposals.map((p): Proposal =>
        p.reqId !== reqId
          ? p
          : right === 'requirement'
            ? { ...p, kind: 'fix', needsCode: true, needsTest: false }
            : {
                ...p,
                kind: 'modified',
                after: f.codeWording,
                source: { kind: 'written', author: ME, at: TODAY, note: `Reworded in ${prId}: its new test failed, and the code was right.` },
              },
      )
      const reason = right === 'requirement' ? `${reqId} is right: the agent fixes the code` : `The code is right: ${reqId} reworded`
      startRevision(prId, proposals, pr.decisions, reason, [reqId])
    },

    mergePr: (prId) => {
      const s = get()
      const pr = s.prs.find((p) => p.id === prId)
      if (!pr) return
      const merged = new Set(pr.proposals.map((p) => p.id))
      set({
        requirements: mergePullRequest(s.requirements, pr, ME, TODAY),
        waiting: s.waiting.filter((p) => !merged.has(p.id)),
        prs: s.prs.map((p) => (p.id === prId ? { ...p, status: 'merged' } : p)),
        justMerged: { prId, ids: pr.proposals.map((p) => p.reqId) },
      })
    },

    reset: () => set(initial()),
  }
})

export const useRequirement = (id: string | undefined) =>
  useWorkspace((s) => (id ? s.requirements.find((r) => r.id === id) : undefined))

/** The queue and the plan for the next merge. */
export function useQueue() {
  const requirements = useWorkspace((s) => s.requirements)
  const waiting = useWorkspace((s) => s.waiting)
  const prs = useWorkspace((s) => s.prs)
  const queue = useWorkspace((s) => s.queue)
  return useMemo(() => {
    const all = queueOf({ requirements, waiting, prs })
    return { all, decisions: queue, ...planNext(all, queue, CONFLICTS, requirements, ME, TODAY) }
  }, [requirements, waiting, prs, queue])
}

export const useOpenPrs = () => {
  const prs = useWorkspace((s) => s.prs)
  return useMemo(() => prs.filter((p) => p.status === 'open'), [prs])
}
