import { Box, Flex, HStack, Text } from '@chakra-ui/react'
import { Fragment } from 'react'
import { useNavigate } from 'react-router'
import { Tooltip } from '../components/ui/tooltip'
import { groupBySection, type DiffMark } from '../domain/model'
import type { Requirement } from '../domain/types'

/**
 * One strip per section, one slice per requirement. The bar keeps its width whatever the count:
 * a section of 4 reads as four blocks, a section of 400 as a barcode whose colours still add up
 * to the honest picture. Fill = does the code do it (verified / no test / drift), hatched = nobody
 * confirmed it, the tick under a slice = touched by the change you are looking at.
 * Slices needing attention come first, so problems line up on the left.
 */
export function ReqCells({
  requirements,
  sections,
  marks = {},
  conflicted,
  linkBase,
  highlight,
  labels = true,
}: {
  requirements: Requirement[]
  sections: string[]
  marks?: Record<string, DiffMark>
  conflicted?: Set<string>
  /** e.g. `/m/risk?on=PR-43` — slices become links to the requirement. */
  linkBase?: string
  highlight?: string | null
  /** Section names next to each strip. */
  labels?: boolean
}) {
  const navigate = useNavigate()
  const anyMark = requirements.some((r) => marks[r.id] || conflicted?.has(r.id))
  return (
    <Box display="grid" gridTemplateColumns={labels ? 'minmax(0, max-content) 1fr auto' : '1fr auto'} columnGap="2.5" rowGap="1.5" alignItems="center">
      {groupBySection(requirements, sections, marks, conflicted).map(({ section: sec, items: own }) => (
        <Fragment key={sec}>
          {labels && (
            <Text fontSize="2xs" color="fg.subtle" lineHeight="1" truncate>
              {sec}
            </Text>
          )}
          <Flex aria-label={`${sec}: ${own.length} requirements`} gap={own.length > 40 ? 0 : '1px'} h={anyMark ? '3' : '2'} align="flex-start">
            {own.map((r) => (
              <Tooltip
                key={r.id}
                openDelay={120}
                closeDelay={0}
                content={
                  <Box maxW="18rem">
                    <Text fontFamily="mono" fontSize="xs" fontWeight="600">
                      {r.id}
                      <Text as="span" fontWeight="400" opacity={0.7}>
                        {' '}· {sec}
                        {marks[r.id] ? ` · ${marks[r.id]}` : ''}
                      </Text>
                    </Text>
                    <Text fontSize="xs">{r.text}</Text>
                  </Box>
                }
              >
                <Slice
                  r={r}
                  mark={marks[r.id]}
                  conflict={conflicted?.has(r.id)}
                  active={highlight === r.id}
                  onClick={
                    linkBase
                      ? (e) => {
                          e.stopPropagation()
                          e.preventDefault()
                          navigate(`${linkBase}${linkBase.includes('?') ? '&' : '?'}req=${r.id}`)
                        }
                      : undefined
                  }
                />
              </Tooltip>
            ))}
          </Flex>
          <Text fontSize="2xs" color="fg.subtle" lineHeight="1" fontFamily="mono" textAlign="right">
            {own.length}
          </Text>
        </Fragment>
      ))}
    </Box>
  )
}

const HATCH = 'repeating-linear-gradient(135deg, {colors.inferred.solid} 0 1.5px, transparent 1.5px 3.5px)'

function Slice({
  r,
  mark,
  conflict,
  active,
  onClick,
  ...trigger
}: {
  r: Requirement
  mark?: DiffMark
  conflict?: boolean
  active?: boolean
  onClick?: (e: React.MouseEvent) => void
} & Omit<React.ComponentProps<typeof Flex>, 'onClick'>) {
  const inferred = r.source.kind === 'inferred'
  const fill = r.check === 'verified' ? 'verified.emphasized' : r.check === 'drift' ? 'drift.solid' : 'untested.solid'
  const tick = active ? 'fg' : conflict ? 'conflict.solid' : mark === 'added' ? 'added.solid' : mark === 'modified' ? 'modified.solid' : null
  return (
    <Flex
      {...trigger}
      as="span"
      role={onClick ? 'link' : undefined}
      aria-label={`${r.id}: ${r.text}`}
      onClick={onClick}
      cursor={onClick ? 'pointer' : undefined}
      direction="column"
      gap="2px"
      flex="1"
      minW="0"
      maxW="4"
      h="full"
      _hover={onClick ? { filter: 'brightness(1.35)' } : undefined}
    >
      <Box h="2" borderRadius="1px" bg={inferred ? 'transparent' : fill} bgImage={inferred ? HATCH : undefined} />
      {tick && <Box h="2px" borderRadius="full" bg={tick} />}
    </Flex>
  )
}

/** Legend for the strips: shown once, next to the map. */
export function CellLegend() {
  const item = (cell: React.ReactNode, label: string) => (
    <HStack gap="2">
      {cell}
      <Text fontSize="xs" color="fg.muted">
        {label}
      </Text>
    </HStack>
  )
  const box = (props: React.ComponentProps<typeof Box>) => (
    <Box as="span" display="inline-block" w="2" h="2" borderRadius="1px" flexShrink={0} {...props} />
  )
  const tick = (color: string) => (
    <Box as="span" display="inline-flex" flexDirection="column" gap="2px" flexShrink={0}>
      {box({ bg: 'fg.subtle' })}
      <Box as="span" display="block" w="2" h="2px" borderRadius="full" bg={color} />
    </Box>
  )
  return (
    <Box display="grid" gridTemplateColumns="1fr 1fr" gap="1.5" columnGap="4">
      {item(box({ bg: 'verified.emphasized' }), 'Verified by a test')}
      {item(box({ bg: 'untested.solid' }), 'No test')}
      {item(box({ bg: 'drift.solid' }), 'Code drifted')}
      {item(box({ bgImage: HATCH }), 'Inferred, unconfirmed')}
      {item(tick('added.solid'), 'Added by change')}
      {item(tick('modified.solid'), 'Modified by change')}
      {item(tick('conflict.solid'), 'In conflict')}
    </Box>
  )
}
