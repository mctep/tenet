/**
 * Domain model.
 *
 * A program is described one level above its code: modules, each with the requirements it promises.
 * Every requirement answers two independent questions:
 *   - who stands behind it?  → `source`  (a person said it / a person wrote it / an agent inferred it)
 *   - does the code do it?   → `check`   (linked code + passing tests / no tests / code drifted away)
 * Module dependencies are not drawn by hand: an edge between two modules exists because a requirement
 * in one relies on a requirement in another.
 */

export type ModuleId = 'catalog' | 'accounts' | 'checkout' | 'payments' | 'risk' | 'fulfillment'

export interface Module {
  id: ModuleId
  name: string
  /** Folder whose files the module owns. */
  path: string
  /** One sentence: what the module is responsible for. */
  summary: string
  owner: string
  /** Sections the module's requirements are grouped into, in reading order. */
  sections: string[]
  /** Place on the architecture map: column and row in a 3×3 grid. */
  pos: { col: number; row: number }
}

// ── Who stands behind a requirement ──────────────────────────────────────

export type Source =
  /** A person said it to an agent; the exact words are kept. */
  | { kind: 'stated'; author: string; at: string; sessionId: string; quote: string }
  /** A person wrote or edited the requirement by hand. */
  | { kind: 'written'; author: string; at: string; note?: string }
  /**
   * An agent derived it from code or context. Nobody has confirmed it yet.
   * `describedIn`: the PR that described code already on main. Such a requirement names what main does;
   * it is not a promise anyone made, so it lands without changing behaviour and waits for a person to confirm it.
   */
  | { kind: 'inferred'; agent: string; at: string; basis: string; describedIn?: string }

export type SourceKind = Source['kind']

// ── Does the code do it ──────────────────────────────────────────────────

/**
 * - verified: linked to code, a passing test proves it
 * - untested: linked to code, no test proves it
 * - drift: the code changed after the requirement and does something else now
 */
export type Check = 'verified' | 'untested' | 'drift'

/** A range of lines in a file. `anchor` is text of the first line; resolved to a line number on load. */
export interface CodeRef {
  file: string
  anchor: string
  lines: number
}

export interface ResolvedCodeRef {
  file: string
  start: number
  end: number
}

export interface TestRef {
  name: string
  status: 'pass' | 'fail'
}

export interface Requirement {
  id: string
  module: ModuleId
  section: string
  text: string
  source: Source
  check: Check
  /** For drift: what the code does instead, in words. */
  driftNote?: string
  /** For drift: the current code's behaviour worded as a requirement — the starting point if the code is right. */
  codeWording?: string
  /** For drift: a person decided the requirement is right; the agent will bring the code back. */
  fixRequested?: boolean
  code: CodeRef[]
  tests: TestRef[]
  /** Requirements this one relies on, in any module. */
  dependsOn: string[]
  /** Short history, newest first. */
  history: { at: string; who: string; what: string }[]
}

export interface SourceFile {
  path: string
  module: ModuleId
  content: string
}

export interface Session {
  id: string
  author: string
  agent: string
  title: string
  at: string
  /** What the person said, whole. Requirements quote parts of it. */
  ask?: string
}

// ── Changes seen on a branch ─────────────────────────────────────────────

export interface HunkLine {
  t: '+' | '-' | ' '
  s: string
}

export interface Hunk {
  id: string
  file: string
  module: ModuleId
  header: string
  lines: HunkLine[]
}

/** One requirement a change adds or modifies, with the code that implements it (once there is code). */
export interface ReqChange {
  id: string
  kind: 'added' | 'modified' | 'removed'
  /** Finer label when `modified` does not say enough: `code fix`, `confirmed`, `reworded`. */
  label?: string
  reqId: string
  module: ModuleId
  section: string
  before?: string
  after?: string
  source: Source
  dependsOn?: string[]
  hunkIds: string[]
  tests: TestRef[]
}

/**
 * Two requirements that cannot both hold. Caught while they are still sentences: if the agents wrote
 * code for both, the order of two if-statements would decide silently.
 * `ours` is waiting to merge, `theirs` is on main and landed after `ours` was said.
 */
export interface SemanticConflict {
  id: string
  ours: string
  theirs: string
  /** When `theirs` landed on main. */
  landedAt: string
  /** Where they collide, in one sentence. */
  collision: string
  /** A concrete case where both cannot be true. */
  example: string
  /** Wording for `ours` that respects `theirs`. */
  suggestion: string
  /** Wording for `theirs` if `ours` should win. Needs the author of `theirs` to agree. */
  overrideTheirs: string
}

export type ConflictResolution = { pick: 'suggestion' } | { pick: 'override' } | { pick: 'custom'; text: string }

/** Code the agents wrote that no requirement asked for. */
export interface UnexplainedHunk {
  hunkId: string
  /** What the code does, in words. */
  behaviour: string
  /** Requirement whose promise it breaks or touches. */
  touches?: string
  /** The agent's own explanation, if any. */
  agentNote?: string
}

/** A new test for code already on main that did not pass: nobody knew the code does something else. */
export interface FailingTest {
  reqId: string
  test: string
  /** What the code does instead, in words. */
  note: string
  /** The code's behaviour worded as a requirement: what it becomes if the code is right. */
  codeWording: string
}

/**
 * Main with some requirement changes applied: the next merge being assembled (`id: 'next'`, no code yet)
 * or an open pull request (code written by agents). The map and module pages read both the same way.
 */
export interface ChangeRequest {
  id: string
  title: string
  branch: string
  reqChanges: ReqChange[]
  hunks: Hunk[]
  conflicts: SemanticConflict[]
  unexplained: UnexplainedHunk[]
}

// ── Waiting to merge ─────────────────────────────────────────────────────

/** A session in which a person asked an agent for something; its requirements wait for the next merge. */
export interface Ask {
  sessionId: string
  author: string
  agent: string
  title: string
  /** The words that started it. */
  ask: string
  at: string
}

export type ProposalKind =
  /** New requirement. */
  | 'added'
  /** New wording for a requirement on main. */
  | 'modified'
  /** Drift: the requirement is right, the code must come back to it. Wording stays. */
  | 'fix'
  /** An inferred requirement becomes a person's decision. Wording and code stay; it gets a test if it has none. */
  | 'confirm'
  /** People decided it, no test proves it. An agent writes one; wording and code stay. */
  | 'test'

/**
 * A requirement change waiting for the next merge. It has no code: code is written only after
 * a person picks it for a pull request.
 */
export interface Proposal {
  /** Unique in the queue: the requirement id for asks; `fix:PAY-3`, `confirm:CAT-4`… for findings. */
  id: string
  kind: ProposalKind
  reqId: string
  module: ModuleId
  section: string
  /** Wording on main, for anything but `added`. */
  before?: string
  after: string
  source: Source
  dependsOn?: string[]
  /** Session id of the ask, `finding` for something found in main's code, `edit` for a hand edit on main. */
  origin: string
  /** False when only the wording changes and the code already does it. */
  needsCode: boolean
  /** The code stays, but an agent writes a test for it. */
  needsTest?: boolean
}

// ── Pull requests ────────────────────────────────────────────────────────

export type CheckStatus = 'pass' | 'warn' | 'fail'

export interface CheckRun {
  id: 'types' | 'tests' | 'coverage' | 'tested' | 'explained'
  label: string
  status: CheckStatus
  detail: string
  reqIds?: string[]
}

/** What the agents produced for one revision of the requirements. */
export interface Generated {
  /** Code and tests per requirement id. */
  code: Record<string, { hunkIds: string[]; tests: TestRef[] }>
  hunks: Hunk[]
  unexplained: UnexplainedHunk[]
  failing: FailingTest[]
  checks: CheckRun[]
  /** Tests on main that still run, for the count. */
  existingTests: number
}

/** A person's decision on code nobody asked for: rewrite without it, or make it a requirement. */
export type UnexplainedDecision = 'forbid' | 'capture'

/** One commit of a pull request: the requirements as they stand, and the code written for them. */
export interface Revision {
  n: number
  /** Why this revision exists, in one line. */
  reason: string
  at: string
  /** Requirement ids whose code was (re)written in this revision. */
  rewritten: string[]
  result: Generated
  phase: 'writing' | 'checking' | 'ready'
  /** Steps finished in the current phase, for the progress display. */
  step: number
}

export interface PullRequest {
  id: string
  title: string
  branch: string
  createdAt: string
  createdBy: string
  /** Requirement changes in the PR, as of the latest revision. */
  proposals: Proposal[]
  decisions: Record<string, UnexplainedDecision>
  revisions: Revision[]
  status: 'open' | 'merged'
}
