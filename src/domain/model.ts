import type { ChangeRequest, CodeRef, ModuleId, Requirement, ResolvedCodeRef, SourceFile } from './types'

// ── Code links ───────────────────────────────────────────────────────────

/** Turns an anchored code ref into 1-based line numbers. Returns null if the anchor is not found. */
export function resolveRef(ref: CodeRef, files: Record<string, SourceFile>): ResolvedCodeRef | null {
  const file = files[ref.file]
  if (!file) return null
  const idx = file.content.split('\n').findIndex((l) => l.includes(ref.anchor))
  if (idx < 0) return null
  return { file: ref.file, start: idx + 1, end: idx + ref.lines }
}

/** For each line of a file (1-based index), the requirements whose code covers it. */
export function lineOwners(
  file: SourceFile,
  requirements: Requirement[],
  files: Record<string, SourceFile>,
): string[][] {
  const lines = file.content.split('\n')
  const owners: string[][] = lines.map(() => [])
  for (const r of requirements)
    for (const ref of r.code) {
      if (ref.file !== file.path) continue
      const res = resolveRef(ref, files)
      if (!res) continue
      for (let i = res.start; i <= res.end; i++) owners[i - 1]?.push(r.id)
    }
  return owners
}

/** Lines that do something: not blank, not imports, not lone brackets. */
export function isMeaningfulLine(line: string): boolean {
  const t = line.trim()
  return (
    t !== '' &&
    !t.startsWith('import ') &&
    !t.startsWith('//') &&
    !/^[\])}]+[;,]?$/.test(t) &&
    !/^(try|\} catch( \(\w+\))?|\} else|\} finally) ?\{$/.test(t)
  )
}

/** Share of meaningful lines that some requirement explains. */
export function explainedShare(
  fileList: SourceFile[],
  requirements: Requirement[],
  files: Record<string, SourceFile>,
): { explained: number; total: number } {
  let explained = 0
  let total = 0
  for (const f of fileList) {
    const owners = lineOwners(f, requirements, files)
    f.content.split('\n').forEach((l, i) => {
      if (!isMeaningfulLine(l)) return
      total++
      if (owners[i].length) explained++
    })
  }
  return { explained, total }
}

// ── Architecture ─────────────────────────────────────────────────────────

export interface ModuleEdge {
  from: ModuleId
  to: ModuleId
  /** Requirement pairs that make this dependency: `from` requirement relies on `to` requirement. */
  because: { from: string; to: string }[]
}

/** Module dependencies, derived from requirements that rely on requirements in other modules. */
export function moduleEdges(requirements: Requirement[]): ModuleEdge[] {
  const byId = new Map(requirements.map((r) => [r.id, r]))
  const edges = new Map<string, ModuleEdge>()
  for (const r of requirements)
    for (const dep of r.dependsOn) {
      const target = byId.get(dep)
      if (!target || target.module === r.module) continue
      const key = `${r.module}>${target.module}`
      const edge = edges.get(key) ?? { from: r.module, to: target.module, because: [] }
      edge.because.push({ from: r.id, to: dep })
      edges.set(key, edge)
    }
  return [...edges.values()]
}

export interface ModuleHealth {
  total: number
  verified: number
  untested: number
  drift: number
  /** Inferred by an agent, nobody confirmed. */
  inferred: number
}

export function moduleHealth(requirements: Requirement[], module: ModuleId): ModuleHealth {
  const own = requirements.filter((r) => r.module === module)
  return {
    total: own.length,
    verified: own.filter((r) => r.check === 'verified').length,
    untested: own.filter((r) => r.check === 'untested').length,
    drift: own.filter((r) => r.check === 'drift').length,
    inferred: own.filter((r) => r.source.kind === 'inferred').length,
  }
}

/** Requirements that rely on `id` (reverse of dependsOn). */
export function reliedOnBy(requirements: Requirement[], id: string): Requirement[] {
  return requirements.filter((r) => r.dependsOn.includes(id))
}

// ── A change seen from the branch ────────────────────────────────────────

export type DiffMark = 'added' | 'modified' | 'removed'

/** Per module: how many requirements the change adds, modifies, removes; plus conflicts and unexplained code. */
export function changeFootprint(change: ChangeRequest) {
  const out = new Map<ModuleId, { added: number; modified: number; removed: number; conflicts: number; unexplained: number }>()
  const get = (m: ModuleId) => {
    if (!out.has(m)) out.set(m, { added: 0, modified: 0, removed: 0, conflicts: 0, unexplained: 0 })
    return out.get(m)!
  }
  for (const rc of change.reqChanges) get(rc.module)[rc.kind]++
  for (const c of change.conflicts) {
    const rc = change.reqChanges.find((x) => x.reqId === c.ours)
    if (rc) get(rc.module).conflicts++
  }
  for (const u of change.unexplained) {
    const h = change.hunks.find((x) => x.id === u.hunkId)
    if (h) get(h.module).unexplained++
  }
  return out
}

/**
 * The project as it would be with the change merged: main's requirements with the change applied,
 * plus a mark for every requirement the change touches.
 */
export function previewChange(
  requirements: Requirement[],
  change: ChangeRequest,
): { requirements: Requirement[]; marks: Record<string, DiffMark>; before: Record<string, string> } {
  const marks: Record<string, DiffMark> = {}
  const before: Record<string, string> = {}
  let out = requirements.map((r) => ({ ...r }))
  for (const rc of change.reqChanges) {
    marks[rc.reqId] = rc.kind
    const existing = out.find((r) => r.id === rc.reqId)
    if (rc.kind === 'removed') continue
    if (existing) {
      if (rc.after && rc.after !== existing.text) before[rc.reqId] = existing.text
      if (rc.after) existing.text = rc.after
      existing.source = rc.source
      if (rc.tests.length) {
        existing.tests = rc.tests
        existing.check = rc.tests.every((t) => t.status === 'pass') ? 'verified' : 'drift'
      }
    } else {
      out = [
        ...out,
        {
          id: rc.reqId,
          module: rc.module,
          section: rc.section,
          text: rc.after ?? '',
          source: rc.source,
          check: rc.hunkIds.length ? (rc.tests.length ? 'verified' : 'untested') : 'untested',
          code: [],
          tests: rc.tests,
          dependsOn: rc.dependsOn ?? [],
          history: [],
        },
      ]
    }
  }
  return { requirements: out, marks, before }
}

/** Requirement ids in an open semantic conflict: both sides. */
export function conflictedIds(change: ChangeRequest): Set<string> {
  const ids = new Set<string>()
  for (const c of change.conflicts) {
    ids.add(c.ours)
    ids.add(c.theirs)
  }
  return ids
}

// ── Requirement cells ────────────────────────────────────────────────────

export const OTHER_SECTION = 'Other'

/**
 * Attention rank of a requirement in a cell row: lower comes first.
 * What the change touches → drift → no test → inferred → fine.
 */
export function attentionRank(r: Requirement, mark?: DiffMark, conflict?: boolean): number {
  if (conflict) return 0
  if (mark) return 1
  if (r.check === 'drift') return 2
  if (r.check === 'untested') return 3
  if (r.source.kind === 'inferred') return 4
  return 5
}

/**
 * Requirements grouped by the module's sections, in section order; inside a section sorted by attention
 * (stable, so equal ranks keep their order). Requirements whose section the module does not list go to
 * "Other" instead of disappearing.
 */
export function groupBySection(
  requirements: Requirement[],
  sections: string[],
  marks: Record<string, DiffMark> = {},
  conflicted?: Set<string>,
): { section: string; items: Requirement[] }[] {
  const rank = (r: Requirement) => attentionRank(r, marks[r.id], conflicted?.has(r.id))
  const known = new Set(sections)
  const groups = [...sections, OTHER_SECTION].map((section) => ({
    section,
    items: requirements.filter((r) => (known.has(r.section) ? r.section === section : section === OTHER_SECTION)),
  }))
  return groups
    .filter((g) => g.items.length)
    .map((g) => ({ ...g, items: g.items.map((r, i) => ({ r, i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map((x) => x.r) }))
}

/**
 * Requirements of a module the change touches, in list order (sections, then position), with the branch's
 * own requirements in conflict first — the place to start reading a module on a branch.
 * Main's side of a conflict is included after the rest: it is not changed, but it is part of the story.
 */
export function changedInOrder(
  module: { sections: string[] },
  requirements: Requirement[],
  marks: Record<string, DiffMark>,
  conflicted: Set<string>,
): Requirement[] {
  const ordered = module.sections.flatMap((s) => requirements.filter((r) => r.section === s))
  const ours = ordered.filter((r) => marks[r.id])
  return [
    ...ours.filter((r) => conflicted.has(r.id)),
    ...ours.filter((r) => !conflicted.has(r.id)),
    ...ordered.filter((r) => !marks[r.id] && conflicted.has(r.id)),
  ]
}
