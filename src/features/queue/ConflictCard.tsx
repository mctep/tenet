import { Box, Button, Grid, HStack, Stack, Text, Textarea } from '@chakra-ui/react'
import { GitMerge, Swords } from 'lucide-react'
import { useState } from 'react'
import type { ConflictResolution, Proposal, SemanticConflict, Source } from '../../domain/types'
import { moduleById } from '../../mocks/project'
import { useWorkspace } from '../../store/workspace'
import { CodeText } from '../../ui/CodeText'
import { SentenceDiff } from '../../ui/Diff'
import { ago, fmtDate } from '../../ui/format'
import { Person, ReqText } from '../../ui/primitives'

/**
 * A conflict in meaning, caught while both sides are still sentences. Each requirement is fine alone;
 * together they cannot hold. A person sees both sides with who said them and when, a concrete case where
 * they collide, and picks how to reconcile them. Every option is a change of wording, previewed as a diff.
 */
export function ConflictCard({ conflict, ours: oursChange }: { conflict: SemanticConflict; ours: Proposal }) {
  const requirements = useWorkspace((s) => s.requirements)
  const resolution = useWorkspace((s) => s.queue.conflicts[conflict.id])
  const resolve = useWorkspace((s) => s.resolveConflict)
  const theirs = requirements.find((r) => r.id === conflict.theirs)!
  const owner = moduleById[theirs.module].owner
  const [custom, setCustom] = useState(oursChange.after)
  const [pick, setPick] = useState<ConflictResolution['pick'] | null>(resolution?.pick ?? 'suggestion')

  if (resolution)
    return (
      <HStack
        id={`conflict-${conflict.id}`}
        layerStyle="card"
        px="4"
        py="3"
        gap="3"
        borderColor="border"
        scrollMarginTop="4"
      >
        <GitMerge size={16} color="var(--chakra-colors-verified-fg)" />
        <Text fontSize="sm" flex="1">
          <Text as="span" fontFamily="mono">
            {conflict.ours} ↔ {conflict.theirs}
          </Text>{' '}
          resolved:{' '}
          <Text as="span" color="fg.muted">
            {resolution.pick === 'suggestion'
              ? `${conflict.ours} now respects ${conflict.theirs}.`
              : resolution.pick === 'override'
                ? `${conflict.theirs} gets an exception — ${owner} will be asked to approve.`
                : `${conflict.ours} rewritten by you.`}
          </Text>
        </Text>
        <Button size="xs" variant="ghost" onClick={() => resolve(conflict.id, null)}>
          Change
        </Button>
      </HStack>
    )

  return (
    <Box
      id={`conflict-${conflict.id}`}
      tabIndex={-1}
      layerStyle="card"
      borderColor="conflict.muted"
      overflow="hidden"
      scrollMarginTop="4"
    >
      <HStack px="4" py="3" bg="conflict.subtle" gap="2.5" borderBottomWidth="1px" borderColor="conflict.muted">
        <Box color="conflict.fg">
          <Swords size={16} />
        </Box>
        <Text fontWeight="600" fontSize="sm">
          Conflict in meaning · {conflict.collision}
        </Text>
      </HStack>

      <Grid templateColumns={{ base: '1fr', md: '1fr 1fr' }} gap="0">
        <Side
          label={`Waiting · ${conflict.ours}`}
          text={oursChange.after}
          source={oursChange.source}
          when={`said ${fmtDate(oursChange.source.at)}`}
        />
        <Side
          label={`On main · ${conflict.theirs}`}
          text={theirs.text}
          source={theirs.source}
          when={`landed on main ${ago(conflict.landedAt)}, after ${conflict.ours} was said`}
          borderLeft
        />
      </Grid>

      <Box px="4" py="3" borderTopWidth="1px" borderColor="border" bg="bg.subtle">
        <Text fontSize="sm">
          <Text as="span" fontWeight="500">
            Where they collide:{' '}
          </Text>
          <Text as="span" color="fg.muted">
            {conflict.example}
          </Text>
        </Text>
        <Text fontSize="xs" color="fg.subtle" mt="1.5">
          No code is written yet, and that is the point. If agents implemented both, two if-statements in{' '}
          <CodeText as="span" text="src/risk/hold.ts" /> would decide by their order, and tests for each would pass. Decide it here, in words.
        </Text>
      </Box>

      <Stack gap="2" p="4" borderTopWidth="1px" borderColor="border" role="radiogroup" aria-label="Resolution">
        <Option
          active={pick === 'suggestion'}
          onSelect={() => setPick('suggestion')}
          title={`Keep main’s rule — narrow ${conflict.ours}`}
          hint="Recommended: main’s rule is newer and came from an incident."
        >
          <SentenceDiff before={oursChange.after} after={conflict.suggestion} />
        </Option>
        <Option
          active={pick === 'override'}
          onSelect={() => setPick('override')}
          title={`Trusted buyers win — add an exception to ${conflict.theirs}`}
          hint={`${owner} owns ${moduleById[theirs.module].name} and wrote ${conflict.theirs}; they will be asked to confirm the exception.`}
        >
          <SentenceDiff before={theirs.text} after={conflict.overrideTheirs} />
        </Option>
        <Option
          active={pick === 'custom'}
          onSelect={() => setPick('custom')}
          title={`Write ${conflict.ours} yourself`}
        >
          {pick === 'custom' && (
            <Textarea
              size="sm"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              autoresize
              onClick={(e) => e.stopPropagation()}
            />
          )}
        </Option>
        <HStack justify="flex-end" pt="1">
          <Button
            size="sm"
            disabled={!pick || (pick === 'custom' && !custom.trim())}
            onClick={() =>
              pick &&
              resolve(conflict.id, pick === 'custom' ? { pick, text: custom.trim() } : { pick })
            }
          >
            <GitMerge size={14} /> Resolve
          </Button>
        </HStack>
      </Stack>
    </Box>
  )
}

function Side({
  label,
  text,
  source,
  when,
  borderLeft,
}: {
  label: string
  text: string
  source: Source
  when: string
  borderLeft?: boolean
}) {
  return (
    <Box p="4" borderLeftWidth={{ md: borderLeft ? '1px' : 0 }} borderTopWidth={{ base: borderLeft ? '1px' : 0, md: 0 }} borderColor="border">
      <Text textStyle="eyebrow" color="fg.subtle" mb="2">
        {label}
      </Text>
      <ReqText text={text} textStyle="requirement" />
      {source.kind === 'stated' && (
        <Text fontSize="sm" fontStyle="italic" color="fg.muted" mt="2.5">
          “{source.quote}”
        </Text>
      )}
      <HStack mt="2" gap="2" fontSize="xs" color="fg.subtle" wrap="wrap">
        {'author' in source && <Person name={source.author} />}
        <Text>{when}</Text>
      </HStack>
    </Box>
  )
}

function Option({
  active,
  onSelect,
  title,
  hint,
  children,
}: {
  active: boolean
  onSelect: () => void
  title: string
  hint?: string
  children?: React.ReactNode
}) {
  return (
    <Box
      role="radio"
      aria-checked={active}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), onSelect())}
      p="3"
      borderRadius="l2"
      borderWidth="1px"
      borderColor={active ? 'brand.solid' : 'border'}
      bg={active ? 'bg.selected' : undefined}
      cursor="pointer"
      _hover={{ borderColor: active ? 'brand.solid' : 'border.emphasized' }}
    >
      <HStack gap="2.5" align="flex-start">
        <Box
          mt="1"
          boxSize="3"
          borderRadius="full"
          borderWidth={active ? '3.5px' : '1.5px'}
          borderColor={active ? 'brand.solid' : 'fg.subtle'}
          flexShrink={0}
        />
        <Box flex="1" minW="0">
          <Text fontSize="sm" fontWeight="500">
            {title}
          </Text>
          {hint && (
            <Text fontSize="xs" color="fg.subtle" mt="0.5">
              {hint}
            </Text>
          )}
          {children && (
            <Box mt="2" fontSize="sm">
              {children}
            </Box>
          )}
        </Box>
      </HStack>
    </Box>
  )
}
