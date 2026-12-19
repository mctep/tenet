import type { Check, Proposal, SourceKind } from './types'

export const CHECK_LABEL: Record<Check, string> = {
  verified: 'Verified',
  untested: 'No test',
  drift: 'Drift',
}

export const CHECK_HINT: Record<Check, string> = {
  verified: 'Linked to code; a passing test proves it.',
  untested: 'Linked to code, but no test proves it.',
  drift: 'The code changed after the requirement and does something else now.',
}

/** Palette names from the theme (see semanticTokens.ts). */
export const CHECK_PALETTE: Record<Check, string> = {
  verified: 'verified',
  untested: 'untested',
  drift: 'drift',
}

export const SOURCE_LABEL: Record<SourceKind, string> = {
  stated: 'Said',
  written: 'Written',
  inferred: 'Inferred',
}

export const SOURCE_HINT: Record<SourceKind, string> = {
  stated: 'A person said this to an agent. Their exact words are kept.',
  written: 'A person wrote or edited this requirement by hand.',
  inferred: 'An agent derived this from code. Nobody has confirmed it is intended.',
}

/** What agents have to write for a change. */
export const needsLabel = (p: Proposal) =>
  p.needsCode ? 'needs code' : p.needsTest ? (p.kind === 'modified' ? 'updates its test' : 'needs a test') : 'wording only'
