/** A piece of a session turn: plain text, or words some intent was extracted from. */
export type TurnSegment =
  | { kind: 'text'; text: string }
  | { kind: 'requirement'; id: string; text: string }
  | { kind: 'candidate'; id: string; text: string }

/** Parses `[[ID|words]]` (requirement) and `[[?ID|words]]` (candidate) marks in a turn. */
export function parseTurn(text: string): TurnSegment[] {
  const out: TurnSegment[] = []
  const re = /\[\[(\??)([A-Z]+-\d+)\|([^\]]+)\]\]/g
  let last = 0
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ kind: 'text', text: text.slice(last, m.index) })
    out.push({ kind: m[1] ? 'candidate' : 'requirement', id: m[2], text: m[3] })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) })
  return out
}

export type DiffToken = { op: 'same' | 'add' | 'del'; text: string }

/** Word-level diff (LCS over words, keeping whitespace attached). Good enough for one-sentence requirements. */
export function wordDiff(before: string, after: string): DiffToken[] {
  const a = before.match(/\S+\s*/g) ?? []
  const b = after.match(/\S+\s*/g) ?? []
  const key = (s: string) => s.trim()
  const n = a.length
  const m = b.length
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      lcs[i][j] = key(a[i]) === key(b[j]) ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
  const out: DiffToken[] = []
  const push = (op: DiffToken['op'], text: string) => {
    const prev = out[out.length - 1]
    if (prev && prev.op === op) prev.text += text
    else out.push({ op, text })
  }
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (key(a[i]) === key(b[j])) {
      push('same', b[j])
      i++
      j++
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) push('del', a[i++])
    else push('add', b[j++])
  }
  while (i < n) push('del', a[i++])
  while (j < m) push('add', b[j++])
  return out
}

/** Splits requirement text on `code` spans so they can be rendered in mono. */
export function splitInlineCode(text: string): { code: boolean; text: string }[] {
  return text
    .split(/(`[^`]+`)/g)
    .filter(Boolean)
    .map((p) => (p.startsWith('`') ? { code: true, text: p.slice(1, -1) } : { code: false, text: p }))
}
