import { Box, HStack, Text } from '@chakra-ui/react'
import { Fragment } from 'react'
import type { Ask } from '../domain/types'
import { Eyebrow, Person } from './primitives'

export interface IntentPart {
  reqId: string
  quote: string
}

/**
 * The words a person said, whole, with the parts requirements were drawn from marked.
 * A requirement alone is a fragment: the sentence around it says why it exists and what else was meant.
 * Each marked part ends with the ids it became; hovering a requirement (or a part) lights up the pair.
 * Words no requirement in view came from stay plain, so a half-taken intent shows as half-marked.
 */
export function IntentText({
  ask,
  parts,
  active,
  onActive,
  faded,
  onPick,
}: {
  ask: Ask
  parts: IntentPart[]
  active?: string | null
  onActive?: (reqId: string | null) => void
  /** Parts whose requirements are not taken (yet): marked, but only with a dashed underline. */
  faded?: Set<string>
  /** Go to the requirement a marked part became. */
  onPick?: (reqId: string) => void
}) {
  const text = ask.ask
  const lower = text.toLowerCase()
  const ranges = parts
    .map((p) => {
      const q = p.quote.replace(/[.\s]+$/, '').toLowerCase()
      const start = lower.indexOf(q)
      return start < 0 ? null : { reqId: p.reqId, start, end: start + q.length }
    })
    .filter((r) => r !== null)

  // Cut the text at every range edge; each piece knows which requirements cover it.
  const cuts = [...new Set([0, text.length, ...ranges.flatMap((r) => [r.start, r.end])])].sort((a, b) => a - b)
  const pieces = cuts.slice(0, -1).map((from, i) => {
    const to = cuts[i + 1]
    return {
      from,
      to,
      ids: ranges.filter((r) => r.start <= from && r.end >= to).map((r) => r.reqId),
      endsHere: ranges.filter((r) => r.end === to).map((r) => r.reqId),
    }
  })

  return (
    <Text fontSize="md" lineHeight="1.7">
      {pieces.map((p) => {
        const on = active != null && p.ids.includes(active)
        const off = !on && !!faded && p.ids.every((id) => faded.has(id))
        return (
          <Fragment key={p.from}>
            {p.ids.length ? (
              <Box
                as="mark"
                color="inherit"
                bg={on ? 'modified.muted' : off ? 'transparent' : 'modified.subtle'}
                borderBottomWidth="1.5px"
                borderBottomStyle={off ? 'dashed' : 'solid'}
                borderColor={on ? 'modified.solid' : off ? 'fg.subtle' : 'modified.muted'}
                borderRadius="2px"
                px="0.5"
                mx="-0.5"
                transition="background 120ms"
                cursor={onPick ? 'pointer' : 'default'}
                title={onPick ? `Go to ${on && active ? active : p.ids[0]}` : undefined}
                onClick={onPick ? () => onPick(on && active ? active : p.ids[0]) : undefined}
                onMouseEnter={() => onActive?.(p.ids[0])}
                onMouseLeave={() => onActive?.(null)}
              >
                {text.slice(p.from, p.to)}
              </Box>
            ) : (
              <Text as="span">{text.slice(p.from, p.to)}</Text>
            )}
            {p.endsHere.map((id) => (
              <Text
                key={id}
                as="sup"
                fontFamily="mono"
                fontSize="2xs"
                ms="0.5"
                color={active === id ? 'modified.fg' : 'fg.subtle'}
                cursor={onPick ? 'pointer' : undefined}
                _hover={onPick ? { textDecoration: 'underline' } : undefined}
                onClick={onPick ? () => onPick(id) : undefined}
                onMouseEnter={() => onActive?.(id)}
                onMouseLeave={() => onActive?.(null)}
                fontWeight={active === id ? '600' : '400'}
              >
                {id}
              </Text>
            ))}
          </Fragment>
        )
      })}
    </Text>
  )
}

/** Who said it, where and when: the header of an intent. */
export function IntentHeader({ ask, children }: { ask: Ask; children?: React.ReactNode }) {
  return (
    <HStack gap="2" wrap="wrap" mb="2">
      <Eyebrow>intent</Eyebrow>
      <Person name={ask.author} />
      <Text fontSize="xs" color="fg.subtle">
        to {ask.agent} · session {ask.sessionId} · {ask.at}
      </Text>
      <Box flex="1" />
      {children}
    </HStack>
  )
}
