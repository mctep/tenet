import { Box, chakra, HStack, Text } from '@chakra-ui/react'
import { Check, CircleDashed, Lock } from 'lucide-react'
import type { ProposalKind, Source } from '../domain/types'
import { CodeText } from './CodeText'
import { Person } from './primitives'

const KIND: Record<ProposalKind | 'reworded', { label: string; palette: string }> = {
  added: { label: 'added', palette: 'added' },
  modified: { label: 'modified', palette: 'modified' },
  reworded: { label: 'reworded', palette: 'modified' },
  fix: { label: 'code fix', palette: 'drift' },
  confirm: { label: 'confirm', palette: 'inferred' },
  test: { label: 'test', palette: 'untested' },
}

/** What a requirement change does: added, modified, code fix, confirm. */
export function KindTag({ kind }: { kind: ProposalKind | 'reworded' }) {
  const k = KIND[kind]
  return (
    <Text
      as="span"
      fontFamily="mono"
      fontSize="2xs"
      textTransform="uppercase"
      letterSpacing="caps"
      colorPalette={k.palette}
      color="colorPalette.fg"
      bg="colorPalette.subtle"
      px="1.5"
      borderRadius="l1"
      whiteSpace="nowrap"
    >
      {k.label}
    </Text>
  )
}

/** A checkbox. `locked`: on because something else needs it. */
export function Tick({
  checked,
  locked,
  onChange,
  label,
}: {
  checked: boolean
  locked?: boolean
  onChange: () => void
  label: string
}) {
  return (
    <chakra.button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      mt="0.5"
      boxSize="4"
      borderRadius="l1"
      borderWidth="1.5px"
      borderColor={checked ? (locked ? 'fg.subtle' : 'brand.solid') : 'border.emphasized'}
      bg={checked ? (locked ? 'fg.subtle' : 'brand.solid') : 'bg.panel'}
      color="brand.contrast"
      display="flex"
      alignItems="center"
      justifyContent="center"
      flexShrink={0}
      cursor="pointer"
      _hover={{ borderColor: checked ? undefined : 'brand.solid' }}
      _focusVisible={{ outline: '2px solid', outlineColor: 'brand.solid', outlineOffset: '2px' }}
    >
      {checked && (locked ? <Lock size={9} strokeWidth={3} /> : <Check size={11} strokeWidth={3} />)}
    </chakra.button>
  )
}

/** Who stands behind a requirement change, in one line. */
export function SourceLine({ source }: { source: Source }) {
  if (source.kind === 'stated')
    return (
      <HStack gap="2" fontSize="sm" color="fg.muted" align="flex-start">
        <Person name={source.author} showName={false} mt="0.5" />
        <Text fontStyle="italic">“{source.quote}”</Text>
      </HStack>
    )
  if (source.kind === 'inferred')
    return (
      <HStack gap="2" fontSize="sm" color="inferred.fg" align="flex-start">
        <Box mt="0.5">
          <CircleDashed size={14} />
        </Box>
        <Text>
          <Text as="span" fontWeight="500">
            {source.describedIn ? 'Read from code already on main.' : 'Nobody asked for this.'}{' '}
          </Text>
          <CodeText as="span" text={source.basis} color="fg.muted" />
        </Text>
      </HStack>
    )
  return (
    <HStack gap="2" fontSize="sm" color="fg.muted" align="flex-start">
      <Person name={source.author} showName={false} mt="0.5" />
      <Text>{source.note ?? 'Written by hand.'}</Text>
    </HStack>
  )
}
