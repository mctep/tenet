import { reliedOnBy } from './model'
import type {
  ChangeRequest,
  ConflictResolution,
  Generated,
  Proposal,
  PullRequest,
  Requirement,
  SemanticConflict,
  Source,
} from './types'

/**
 * From waiting requirements to main, in three steps:
 *   1. the queue: requirement changes from sessions and findings in main's code, checked against main;
 *      a person picks what goes next and resolves conflicts while they are still sentences;
 *   2. a pull request: agents write code for exactly that, checks run; every change to its requirements
 *      is a new revision;
 *   3. merge: the requirements, with the words they came from, become main.
 */

// ── The queue ────────────────────────────────────────────────────────────

export interface QueueDecisions {
  /** Proposal ids a person picked. Dependencies come along on their own. */
  picked: string[]
  /** Wording edited in the queue, by proposal id. */
  wording: Record<string, string>
  conflicts: Record<string, ConflictResolution>
}

export const emptyQueue = (): QueueDecisions => ({ picked: [], wording: {}, conflicts: {} })

const written = (who: string, at: string, note: string): Source => ({ kind: 'written', author: who, at, note })

/**
 * Findings in main's code, each turned into the proposal that would settle it.
 * Drift has two: the requirement is right (fix the code) or the code is right (reword). Inferred has one: confirm.
 * No test has one: write it. An inferred requirement is confirmed first: a green test on a rule nobody chose
 * would make a guess look settled.
 */
export function findingProposals(requirements: Requirement[], who: string, at: string): Proposal[] {
  const out: Proposal[] = []
  for (const r of requirements) {
    const base = { reqId: r.id, module: r.module, section: r.section, before: r.text, dependsOn: r.dependsOn, origin: 'finding' }
    if (r.check === 'drift') {
      out.push({ ...base, id: `fix:${r.id}`, kind: 'fix', after: r.text, source: r.source, needsCode: true })
      if (r.codeWording)
        out.push({
          ...base,
          id: `reword:${r.id}`,
          kind: 'modified',
          after: r.codeWording,
          source: written(who, at, 'Reworded to match the code: the code was right.'),
          needsCode: false,
          // Its test still expects the old behaviour.
          needsTest: true,
        })
    }
    if (r.source.kind === 'inferred')
      out.push({
        ...base,
        id: `confirm:${r.id}`,
        kind: 'confirm',
        after: r.text,
        source: written(who, at, 'Confirmed: this is intended.'),
        needsCode: false,
        needsTest: r.check === 'untested',
      })
    else if (r.check === 'untested')
      out.push({
        ...base,
        id: `test:${r.id}`,
        kind: 'test',
        after: r.text,
        source: r.source,
        needsCode: false,
        needsTest: true,
      })
  }
  return out
}

/** A hand edit of a requirement on main. It waits in the queue like everything else. */
export function editProposal(r: Requirement, text: string, who: string, at: string): Proposal {
  return {
    id: `edit:${r.id}`,
    kind: 'modified',
    reqId: r.id,
    module: r.module,
    section: r.section,
    before: r.text,
    after: text,
    source: written(who, at, 'Edited by hand.'),
    dependsOn: r.dependsOn,
    origin: 'edit',
    needsCode: true,
  }
}

/** Proposals for the same requirement are alternatives: at most one of them goes next. */
export function alternativesOf(all: Proposal[], id: string): Proposal[] {
  const p = all.find((x) => x.id === id)
  return p ? all.filter((x) => x.reqId === p.reqId && x.id !== id) : []
}

/** What a proposal says after a person's edit or a conflict resolution. */
export function effective(p: Proposal, d: QueueDecisions, conflicts: SemanticConflict[]): Proposal {
  const c = conflicts.find((x) => x.ours === p.reqId)
  const res = c && d.conflicts[c.id]
  const resolved = res?.pick === 'suggestion' ? c!.suggestion : res?.pick === 'custom' ? res.text : undefined
  const after = d.wording[p.id] ?? resolved ?? p.after
  return after === p.after ? p : { ...p, after }
}

/**
 * What a pick pulls in: a proposal comes with the new requirements it relies on.
 * `neededBy` says, for every proposal pulled in, which requirements need it.
 */
export function inclusion(all: Proposal[], picked: string[]) {
  const newReq = new Map(all.filter((p) => p.kind === 'added').map((p) => [p.reqId, p]))
  const ids = new Set<string>()
  const neededBy: Record<string, string[]> = {}
  const visit = (p: Proposal) => {
    if (ids.has(p.id)) return
    ids.add(p.id)
    for (const dep of p.dependsOn ?? []) {
      const q = newReq.get(dep)
      if (!q) continue
      neededBy[q.id] = [...new Set([...(neededBy[q.id] ?? []), p.reqId])]
      visit(q)
    }
  }
  for (const id of picked) {
    const p = all.find((x) => x.id === id)
    if (p) visit(p)
  }
  return { included: all.filter((p) => ids.has(p.id)), neededBy }
}

/** Conflicts with main that stand between the included proposals and a pull request. */
export function openConflicts(included: Proposal[], d: QueueDecisions, conflicts: SemanticConflict[]) {
  return conflicts.filter((c) => included.some((p) => p.reqId === c.ours) && !d.conflicts[c.id])
}

/** Resolving a conflict in favour of the queue changes the requirement on main: that is a proposal too. */
export function overrideProposals(
  included: Proposal[],
  d: QueueDecisions,
  conflicts: SemanticConflict[],
  requirements: Requirement[],
  who: string,
  at: string,
): Proposal[] {
  return conflicts
    .filter((c) => d.conflicts[c.id]?.pick === 'override' && included.some((p) => p.reqId === c.ours))
    .flatMap((c) => {
      const t = requirements.find((r) => r.id === c.theirs)
      if (!t) return []
      return [
        {
          id: `override:${c.id}`,
          kind: 'modified' as const,
          reqId: t.id,
          module: t.module,
          section: t.section,
          before: t.text,
          after: c.overrideTheirs,
          source: written(who, at, `Exception for ${c.ours}, resolving ${c.id}.`),
          dependsOn: t.dependsOn,
          origin: 'conflict',
          needsCode: true,
        },
      ]
    })
}

/** Everything about the next merge, computed from what waits and what a person decided. */
export function planNext(
  all: Proposal[],
  d: QueueDecisions,
  conflicts: SemanticConflict[],
  requirements: Requirement[],
  who: string,
  at: string,
) {
  const { included, neededBy } = inclusion(all, d.picked)
  const open = openConflicts(included, d, conflicts)
  const next = [
    ...included.map((p) => effective(p, d, conflicts)),
    ...overrideProposals(included, d, conflicts, requirements, who, at),
  ]
  return { included, neededBy, open, next }
}

export type Note =
  /** Contradicts a requirement on main. */
  | { kind: 'conflict'; conflict: SemanticConflict }
  /** Relies on a requirement an agent inferred and nobody confirmed; its confirmation can go in the same merge. */
  | { kind: 'relies-on-inferred'; reqId: string; proposalId?: string }
  /** Requirements on main that rely on the one being changed. */
  | { kind: 'relied-on'; by: string[] }

/** The queue checked against main as it is today. */
export function notesFor(p: Proposal, all: Proposal[], requirements: Requirement[], conflicts: SemanticConflict[]): Note[] {
  const out: Note[] = []
  for (const c of conflicts) if (c.ours === p.reqId) out.push({ kind: 'conflict', conflict: c })
  for (const dep of p.dependsOn ?? []) {
    const r = requirements.find((x) => x.id === dep)
    if (r?.source.kind === 'inferred')
      out.push({ kind: 'relies-on-inferred', reqId: r.id, proposalId: all.find((x) => x.id === `confirm:${r.id}`)?.id })
  }
  if (p.kind === 'modified') {
    const by = reliedOnBy(requirements, p.reqId).map((r) => r.id)
    if (by.length) out.push({ kind: 'relied-on', by })
  }
  return out
}

// ── Pull requests ────────────────────────────────────────────────────────

export const PROPOSAL_LABEL: Record<Proposal['kind'], string | undefined> = {
  added: undefined,
  modified: undefined,
  fix: 'code fix',
  confirm: 'confirmed',
  test: 'test added',
}

/** A set of proposals as a change on top of main, so the map and the module pages can show it. */
export function asChange(
  id: string,
  title: string,
  branch: string,
  proposals: Proposal[],
  gen?: Generated,
  conflicts: SemanticConflict[] = [],
): ChangeRequest {
  return {
    id,
    title,
    branch,
    reqChanges: proposals.map((p) => ({
      id: p.id,
      kind: p.kind === 'added' ? 'added' : 'modified',
      label: PROPOSAL_LABEL[p.kind] ?? (p.kind === 'modified' && !p.needsCode ? 'reworded' : undefined),
      reqId: p.reqId,
      module: p.module,
      section: p.section,
      before: p.before,
      after: p.after,
      source: p.source,
      dependsOn: p.dependsOn,
      hunkIds: gen?.code[p.reqId]?.hunkIds ?? [],
      tests: gen?.code[p.reqId]?.tests ?? [],
    })),
    hunks: gen?.hunks ?? [],
    conflicts,
    unexplained: gen?.unexplained ?? [],
  }
}

export const latest = (pr: PullRequest) => pr.revisions[pr.revisions.length - 1]

/** A PR can merge once its latest revision is checked and no check failed. Warnings are a person's call. */
export function canMerge(pr: PullRequest): boolean {
  const rev = latest(pr)
  return pr.status === 'open' && rev.phase === 'ready' && rev.result.checks.every((c) => c.status !== 'fail')
}

/** The requirement and everything in the PR that relies on it, directly or not. */
export function withDependents(proposals: Proposal[], reqId: string): string[] {
  const out = new Set([reqId])
  let grew = true
  while (grew) {
    grew = false
    for (const p of proposals)
      if (!out.has(p.reqId) && p.dependsOn?.some((d) => out.has(d))) {
        out.add(p.reqId)
        grew = true
      }
  }
  return [...out]
}

/** A title from where the requirements came from. */
export function prTitle(proposals: Proposal[], askTitle: (sessionId: string) => string | undefined): string {
  const asks = [...new Set(proposals.map((p) => askTitle(p.origin)).filter(Boolean))] as string[]
  const tests = proposals.filter((p) => p.kind === 'test').map((p) => p.reqId)
  const rest = proposals.filter((p) => !askTitle(p.origin) && p.origin !== 'conflict' && p.kind !== 'test').length
  const parts = [...asks]
  if (rest) parts.push(`${rest} fix${rest === 1 ? '' : 'es'} from findings`)
  if (tests.length) parts.push(`Test${tests.length === 1 ? '' : 's'} for ${tests.join(', ')}`)
  return parts.join(' · ') || 'Requirement changes'
}

/** Main after merging the PR: its requirements, worded as reviewed, with the words they came from. */
export function mergePullRequest(requirements: Requirement[], pr: PullRequest, who: string, at: string): Requirement[] {
  const gen = latest(pr).result
  const note = (what: string) => ({ at, who, what })
  const next = requirements.map((r) => ({ ...r }))
  for (const p of pr.proposals) {
    const code = gen.code[p.reqId]
    const existing = next.find((r) => r.id === p.reqId)
    const source: Source =
      p.source.kind === 'inferred' ? written(who, at, `Confirmed when merging ${pr.id}.`) : p.source
    if (!existing) {
      const tests = code?.tests ?? []
      next.push({
        id: p.reqId,
        module: p.module,
        section: p.section,
        text: p.after,
        source,
        check: tests.length ? 'verified' : 'untested',
        code: [],
        tests,
        dependsOn: p.dependsOn ?? [],
        history: [note(`added in ${pr.id}`)],
      })
      continue
    }
    const tests = code?.tests.length ? code.tests : existing.tests
    const what =
      p.kind === 'fix'
        ? `code brought back to the requirement in ${pr.id}`
        : p.kind === 'confirm'
          ? `confirmed as intended${p.needsTest && tests.length ? ', with a test,' : ''} in ${pr.id}`
          : p.kind === 'test'
            ? `test added in ${pr.id}`
            : `changed in ${pr.id}`
    Object.assign(existing, {
      text: p.after,
      source,
      tests,
      check: p.kind === 'confirm' && !p.needsTest ? existing.check : tests.length && tests.every((t) => t.status === 'pass') ? 'verified' : 'untested',
      driftNote: undefined,
      codeWording: undefined,
      fixRequested: undefined,
      history: [note(what), ...existing.history],
    })
  }
  return next
}
