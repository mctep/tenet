import {
  Box,
  chakra,
  Code,
  Flex,
  HStack,
  Text,
  useRecipe,
  type BoxProps,
  type HTMLChakraProps,
  type TextProps,
} from '@chakra-ui/react'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Tooltip } from '../components/ui/tooltip'
import { CHECK_HINT, CHECK_LABEL, CHECK_PALETTE, SOURCE_HINT, SOURCE_LABEL } from '../domain/labels'
import { splitInlineCode } from '../domain/text'
import type { Check, SourceKind } from '../domain/types'
import { NEXT } from '../store/view'
import { useQueue, useWorkspace } from '../store/workspace'

/** "// label" above sections, in mono. */
export function Eyebrow({ children, ...rest }: TextProps) {
  return (
    <Text textStyle="eyebrow" color="fg.subtle" {...rest}>
      <Text as="span" color="brand.fg" opacity={0.8}>
        //{' '}
      </Text>
      {children}
    </Text>
  )
}

/** Requirement text with `code` spans in mono. */
export function ReqText({ text, ...rest }: { text: string } & TextProps) {
  return (
    <Text {...rest}>
      {splitInlineCode(text).map((p, i) =>
        p.code ? (
          <Code key={i} size="sm" variant="surface" colorPalette="gray" fontSize="0.88em" px="1" py="0">
            {p.text}
          </Code>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </Text>
  )
}

/** Keeps the branch the user is looking at (`?on=next`, `?on=PR-43`) when following a link. */
export function useBranchLink() {
  const [params] = useSearchParams()
  const on = params.get('on')
  return (path: string, extra: Record<string, string> = {}) => {
    const q = new URLSearchParams(extra)
    if (on) q.set('on', on)
    const s = q.toString()
    return s ? `${path}?${s}` : path
  }
}

/** Requirement id chip; links to the requirement inside its module and previews the text on hover. */
export function ReqId({ id, link = true, ...rest }: { id: string; link?: boolean } & HTMLChakraProps<'a'>) {
  const recipe = useRecipe({ key: 'reqId' })
  const req = useWorkspace((s) => s.requirements.find((r) => r.id === id))
  const waiting = useWorkspace((s) => s.waiting.find((p) => p.reqId === id))
  const inPr = useWorkspace((s) => s.prs.find((pr) => pr.status !== 'merged' && pr.proposals.some((p) => p.reqId === id)))
  const pending = waiting ?? inPr?.proposals.find((p) => p.reqId === id)
  const picked = useQueue().included.some((p) => p.reqId === id)
  const to = useBranchLink()
  const [params] = useSearchParams()
  const module = req?.module ?? pending?.module
  const text = req?.text ?? pending?.after
  // A requirement main does not have yet lives where it waits: in a PR's preview, or in its row of the queue.
  const href = !module
    ? null
    : req || params.get('on')
      ? to(`/m/${module}`, { req: id })
      : inPr
        ? `/m/${module}?on=${inPr.id}&req=${id}`
        : picked
          ? `/m/${module}?on=${NEXT}&req=${id}`
          : `/inbox#p-${waiting!.id}`
  const chip =
    link && href ? (
      <chakra.a css={recipe()} asChild {...rest}>
        <Link to={href}>{id}</Link>
      </chakra.a>
    ) : (
      <chakra.span css={recipe()} {...(rest as HTMLChakraProps<'span'>)}>
        {id}
      </chakra.span>
    )
  if (!text) return chip
  return (
    <Tooltip content={text} openDelay={350} positioning={{ placement: 'top' }}>
      {chip}
    </Tooltip>
  )
}

/** Does the code do it? */
export function CheckTag({ check, hint = true }: { check: Check; hint?: boolean }) {
  const recipe = useRecipe({ key: 'statusTag' })
  const tag = (
    <chakra.span css={recipe()} colorPalette={CHECK_PALETTE[check]}>
      {CHECK_LABEL[check]}
    </chakra.span>
  )
  return hint ? (
    <Tooltip content={CHECK_HINT[check]} openDelay={300}>
      {tag}
    </Tooltip>
  ) : (
    tag
  )
}

/**
 * Who stands behind it? Said and written are solid — a person decided.
 * Inferred is dashed: the agent guessed, nobody confirmed.
 */
export function SourceMark({ kind, withLabel = false }: { kind: SourceKind; withLabel?: boolean }) {
  const mark = (
    <HStack as="span" gap="1.5" display="inline-flex" color={kind === 'inferred' ? 'inferred.fg' : 'fg.subtle'}>
      <SourceGlyph kind={kind} />
      {withLabel && (
        <Text as="span" fontSize="xs" fontWeight="500">
          {SOURCE_LABEL[kind]}
        </Text>
      )}
    </HStack>
  )
  return (
    <Tooltip content={SOURCE_HINT[kind]} openDelay={300}>
      {mark}
    </Tooltip>
  )
}

export function SourceGlyph({ kind }: { kind: SourceKind }) {
  if (kind === 'stated')
    return (
      <svg width="12" height="12" viewBox="0 0 12 12" aria-label="Said by a person">
        <path d="M2 2.5h8v5.5H5.5L3 10V8H2z" fill="currentColor" opacity={0.85} />
      </svg>
    )
  if (kind === 'written')
    return (
      <svg width="12" height="12" viewBox="0 0 12 12" aria-label="Written by a person">
        <path d="M2 10l1-3 5.5-5.5 2 2L5 9z" fill="currentColor" opacity={0.85} />
      </svg>
    )
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-label="Inferred by an agent">
      <circle cx="6" cy="6" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 1.6" />
    </svg>
  )
}

const AVATAR_PALETTES = ['brand', 'ember', 'blue', 'purple', 'cyan', 'pink']

/** Initials in a small square. Colour is stable per name. */
export function Person({
  name,
  showName = true,
  ...rest
}: { name: string; showName?: boolean } & Omit<BoxProps, 'direction'>) {
  const agent = name === 'Claude Code' || name === 'Codex'
  const initials = agent
    ? '⌁'
    : name
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
  const palette = agent
    ? 'purple'
    : AVATAR_PALETTES[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AVATAR_PALETTES.length]
  return (
    <HStack gap="1.5" display="inline-flex" {...rest}>
      <Box
        as="span"
        boxSize="5"
        borderRadius="l1"
        bg="colorPalette.muted"
        color="colorPalette.fg"
        colorPalette={palette}
        fontSize="2xs"
        fontWeight="600"
        display="inline-flex"
        alignItems="center"
        justifyContent="center"
        flexShrink={0}
      >
        {initials}
      </Box>
      {showName && (
        <Text as="span" fontSize="sm" color="fg.muted" whiteSpace="nowrap">
          {name}
        </Text>
      )}
    </HStack>
  )
}

/** A key. `keys`: several single-character keys in one frame, spaced so that each can be told apart. */
export function Kbd({ children, keys }: { children?: ReactNode; keys?: string }) {
  return (
    <Box
      as="kbd"
      fontFamily="mono"
      fontSize="2xs"
      px="1.5"
      borderRadius="l1"
      borderWidth="1px"
      borderColor="border.emphasized"
      color="fg.subtle"
      lineHeight="1.125rem"
      whiteSpace="nowrap"
      {...(keys && { display: 'inline-flex', gap: '1' })}
    >
      {keys ? [...keys].map((k) => <span key={k}>{k}</span>) : children}
    </Box>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Flex direction="column" align="center" justify="center" textAlign="center" gap="2" py="12" px="6" color="fg.muted">
      <Text fontWeight="600" color="fg">
        {title}
      </Text>
      {children && (
        <Text textStyle="body" maxW="26rem">
          {children}
        </Text>
      )}
    </Flex>
  )
}

/** Diff counters: +3 ~1 −0 */
export function DiffCounts({ added, modified, removed }: { added: number; modified: number; removed: number }) {
  return (
    <HStack gap="1.5" textStyle="monoSm" display="inline-flex">
      {added > 0 && <Text color="added.fg">+{added}</Text>}
      {modified > 0 && <Text color="modified.fg">~{modified}</Text>}
      {removed > 0 && <Text color="removed.fg">−{removed}</Text>}
    </HStack>
  )
}
