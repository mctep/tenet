import { Box, HStack, Text } from '@chakra-ui/react'
import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import type { Module, Requirement } from '../../domain/types'
import type { ProjectView } from '../../store/view'
import { useWorkspace } from '../../store/workspace'
import { SentenceDiff } from '../../ui/Diff'
import { CheckTag, Kbd, ReqText, SourceMark } from '../../ui/primitives'

/**
 * Requirements by section. j/k or ↑/↓ move the selection; the detail follows.
 * On a branch, n/p walk through what the change touches, skipping everything else.
 */
export function RequirementList({
  module,
  requirements,
  view,
  selected,
  changed = [],
}: {
  module: Module
  requirements: Requirement[]
  view: ProjectView
  selected?: string
  /** Requirements the change touches, in reading order (see `changedInOrder`). */
  changed?: Requirement[]
}) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const justMerged = useWorkspace((s) => s.justMerged)
  const ordered = module.sections.flatMap((s) => requirements.filter((r) => r.section === s))
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({})

  const select = (id: string) => {
    const next = new URLSearchParams(params)
    next.set('req', id)
    navigate({ search: `?${next}` }, { replace: true })
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, [role=dialog]') || e.metaKey || e.ctrlKey) return
      if ((e.key === 'n' || e.key === 'p') && changed.length) {
        e.preventDefault()
        const i = changed.findIndex((r) => r.id === selected)
        const step = e.key === 'n' ? 1 : -1
        // Not on a change yet: n starts from the first one, p from the last.
        const next = i < 0 ? changed[step > 0 ? 0 : changed.length - 1] : changed[(i + step + changed.length) % changed.length]
        select(next.id)
        return
      }
      const down = e.key === 'ArrowDown'
      const up = e.key === 'ArrowUp'
      if (!down && !up) return
      e.preventDefault()
      const i = ordered.findIndex((r) => r.id === selected)
      const next = ordered[Math.min(Math.max(i + (down ? 1 : -1), 0), ordered.length - 1)]
      if (next) select(next.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (selected) rowRefs.current[selected]?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  return (
    <Box role="listbox" aria-label={`${module.name} requirements`} pb="6">
      {module.sections.map((sec) => {
        const own = ordered.filter((r) => r.section === sec)
        if (!own.length) return null
        return (
          <Box key={sec}>
            <HStack
              px={{ base: '4', md: '6' }}
              pt="4"
              pb="1.5"
              justify="space-between"
              position="sticky"
              top="0"
              bg="bg.panel"
              zIndex={1}
            >
              <Text textStyle="eyebrow" color="fg.subtle">
                {sec}
              </Text>
              <Text textStyle="monoSm" color="fg.subtle">
                {own.length}
              </Text>
            </HStack>
            {own.map((r) => {
              const mark = view.marks[r.id]
              const conflict = view.conflicted.has(r.id)
              const active = r.id === selected
              const bar = conflict ? 'conflict.solid' : mark === 'added' ? 'added.solid' : mark === 'modified' ? 'modified.solid' : 'transparent'
              return (
                <HStack
                  key={r.id}
                  ref={(el) => {
                    rowRefs.current[r.id] = el
                  }}
                  role="option"
                  aria-selected={active}
                  onClick={() => select(r.id)}
                  align="flex-start"
                  gap="3"
                  px={{ base: '4', md: '6' }}
                  py="2.5"
                  cursor="pointer"
                  bg={active ? 'bg.selected' : justMerged?.ids.includes(r.id) ? 'added.subtle' : undefined}
                  boxShadow={`inset 2px 0 0 var(--chakra-colors-${bar.replace('.', '-')})`}
                  _hover={{ bg: active ? 'bg.selected' : 'bg.subtle' }}
                >
                  <Box pt="1" flexShrink={0}>
                    <SourceMark kind={r.source.kind} />
                  </Box>
                  <Box flex="1" minW="0">
                    <HStack gap="2" mb="0.5">
                      <Text textStyle="monoSm" color={active ? 'fg' : 'fg.subtle'}>
                        {r.id}
                      </Text>
                      {mark && (
                        <Text fontSize="2xs" fontFamily="mono" color={mark === 'added' ? 'added.fg' : 'modified.fg'}>
                          {mark}
                        </Text>
                      )}
                      {conflict && (
                        <Text fontSize="2xs" fontFamily="mono" color="conflict.fg">
                          conflict
                        </Text>
                      )}
                    </HStack>
                    {mark === 'modified' && view.before[r.id] ? (
                      <Text fontSize="sm" lineHeight="1.5" color="fg">
                        <SentenceDiff before={view.before[r.id]} after={r.text} />
                      </Text>
                    ) : (
                      <ReqText text={r.text} fontSize="sm" lineHeight="1.5" color={active ? 'fg' : 'fg.muted'} lineClamp={active ? undefined : 2} />
                    )}
                  </Box>
                  {r.check !== 'verified' && (
                    <Box pt="0.5" flexShrink={0}>
                      <CheckTag check={r.check} />
                    </Box>
                  )}
                </HStack>
              )
            })}
          </Box>
        )
      })}
      <HStack px={{ base: '4', md: '6' }} pt="5" gap="3" color="fg.subtle" fontSize="xs">
        <HStack gap="1">
          <Kbd>↑↓</Kbd>
          <Text>move</Text>
        </HStack>
        {changed.length > 0 && (
          <HStack gap="1">
            <Kbd>n</Kbd>
            <Kbd>p</Kbd>
            <Text>
              next change
              {changed.some((r) => r.id === selected) &&
                ` · ${changed.findIndex((r) => r.id === selected) + 1}/${changed.length}`}
            </Text>
          </HStack>
        )}
        <HStack gap="1">
          <Kbd>esc</Kbd>
          <Text>back to map</Text>
        </HStack>
      </HStack>
    </Box>
  )
}
