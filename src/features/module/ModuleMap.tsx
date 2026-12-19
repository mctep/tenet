import { Box, HStack, Stack, Text } from '@chakra-ui/react'
import { ArrowRight } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import type { Module, ModuleId, Requirement } from '../../domain/types'
import { MODULES } from '../../mocks/project'
import type { ProjectView } from '../../store/view'
import { SentenceDiff } from '../../ui/Diff'
import { CheckTag, Eyebrow, Kbd, ReqText, SourceMark, useBranchLink } from '../../ui/primitives'
import { useSettled } from '../../ui/useSettled'
import { useRequirementKeys } from './useRequirementKeys'

type Rect = { x: number; y: number; w: number; h: number }
/** `from` relies on `to`. `side` says where the other end is: in a module on the left, on the right, or in this one. */
interface Edge {
  from: string
  to: string
  side: 'in' | 'out' | 'inner'
}

/**
 * One module as a map: its requirements, framed by section, with an arrow for each one that relies on another.
 * Other modules stand on the sides: on the left those that rely on this one, on the right those it relies on,
 * each with just the requirements the arrows touch. One column in the middle, so no arrow has to pass behind a card.
 */
export function ModuleMap({
  module,
  view,
  selected,
  changed,
}: {
  module: Module
  view: ProjectView
  selected?: string
  changed: Requirement[]
}) {
  const { requirements, marks, conflicted } = view
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const link = useBranchLink()
  const [hover, setHover] = useSettled<string[]>()

  const ordered = useMemo(
    () =>
      module.sections.flatMap((s) => requirements.filter((r) => r.module === module.id && r.section === s)),
    [module, requirements],
  )
  const { edges, left, right } = useMemo(
    () => connect(module.id, requirements, ordered),
    [module, requirements, ordered],
  )

  const select = (id: string | null) => {
    const next = new URLSearchParams(params)
    next.set('view', 'map')
    if (id) next.set('req', id)
    else next.delete('req')
    setParams(next, { replace: true })
  }
  const href = (id: string) => link(`/m/${module.id}`, { req: id })
  useRequirementKeys({ ordered, changed, selected, select, onOpen: (id) => navigate(href(id)) })

  useEffect(() => {
    if (!selected) return
    nodes.current.get(selected)?.scrollIntoView({ block: 'nearest' })
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || (e.target as HTMLElement).closest('input, textarea, [role=dialog]')) return
      e.preventDefault()
      select(null)
    }
    // Before the shell's own Esc, which would leave the module.
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected])

  const box = useRef<HTMLDivElement>(null)
  const nodes = useRef(new Map<string, HTMLElement>())
  const [rects, setRects] = useState<Record<string, Rect>>({})
  const node = (key: string) => (el: HTMLElement | null) => {
    if (el) nodes.current.set(key, el)
    else nodes.current.delete(key)
  }
  const measure = useCallback(() => {
    const root = box.current?.getBoundingClientRect()
    if (!root) return
    const next: Record<string, Rect> = {}
    for (const [key, el] of nodes.current) {
      const r = el.getBoundingClientRect()
      next[key] = { x: r.left - root.left, y: r.top - root.top, w: r.width, h: r.height }
    }
    setRects(next)
  }, [])
  useLayoutEffect(() => {
    measure()
    const ro = new ResizeObserver(measure)
    if (box.current) ro.observe(box.current)
    return () => ro.disconnect()
  }, [measure, requirements, module, selected])

  const focus = selected ? [selected] : hover
  const isLit = (e: Edge) => !!focus && (focus.includes(e.from) || focus.includes(e.to))
  const related = (id: string) =>
    !focus || focus.includes(id) || edges.some((e) => isLit(e) && (e.from === id || e.to === id))

  const outside = (side: 'in' | 'out', groups: Outside[], empty: string) => (
    <Stack gap="4" justify="center">
      <Eyebrow bg="bg.panel" w="fit-content" pe="2">
        {side === 'in' ? `rely on ${module.name}` : `${module.name} relies on`}
      </Eyebrow>
      {!groups.length && (
        <Text fontSize="sm" color="fg.subtle">
          {empty}
        </Text>
      )}
      {groups.map(({ module: m, reqs }) => (
        <Box
          key={m.id}
          layerStyle="card"
          bg="bg.subtle"
          overflow="hidden"
          opacity={reqs.some((r) => related(r.id)) ? 1 : 0.42}
          transition="opacity 150ms"
          onMouseEnter={() => setHover(reqs.map((r) => r.id))}
          onMouseLeave={() => setHover(null)}
        >
          <HStack
            asChild
            className="group"
            px="3"
            py="2"
            gap="2"
            borderBottomWidth="1px"
            borderColor="border"
          >
            <Link to={link(`/m/${m.id}`, { view: 'map' })} title={`Open ${m.name}`}>
              <Text fontSize="sm" fontWeight="600" _groupHover={{ color: 'brand.fg' }}>
                {m.name}
              </Text>
              <Box flex="1" />
              <Box color="fg.subtle" _groupHover={{ color: 'brand.fg' }}>
                <ArrowRight size={13} />
              </Box>
            </Link>
          </HStack>
          {reqs.map((r) => (
            <Box
              key={r.id}
              asChild
              display="block"
              px="3"
              py="1.5"
              _hover={{ bg: 'bg.muted' }}
              bg={focus && related(r.id) ? 'bg.selected' : undefined}
            >
              <Link to={link(`/m/${m.id}`, { view: 'map', req: r.id })} ref={node(`${side}:${r.id}`)}>
                <Text textStyle="monoSm" color="fg.subtle">
                  {r.id}
                </Text>
                <Text fontSize="xs" color="fg.muted" lineClamp={2}>
                  {r.text.replaceAll('`', '')}
                </Text>
              </Link>
            </Box>
          ))}
        </Box>
      ))}
    </Stack>
  )

  return (
    <Box
      flex="1"
      minH="0"
      overflow="auto"
      bgImage="radial-gradient(circle, {colors.border} 0.75px, transparent 0.75px)"
      bgSize="18px 18px"
      bgAttachment="local"
      onClick={(e) => {
        if (selected && !(e.target as Element).closest('a, [role=option]')) select(null)
      }}
    >
      <Box
        ref={box}
        position="relative"
        minW="60rem"
        maxW="84rem"
        mx="auto"
        p={{ base: '4', md: '6' }}
        css={{
          '--edge-muted': 'var(--chakra-colors-fg-subtle)',
          '--edge-lit': 'var(--chakra-colors-fg-muted)',
          '--edge-new': 'var(--chakra-colors-added-solid)',
        }}
      >
        <Box
          display="grid"
          gridTemplateColumns="minmax(12rem, 1fr) minmax(22rem, 1.9fr) minmax(12rem, 1fr)"
          columnGap="20"
          alignItems="stretch"
        >
          {outside('in', left, 'No other module.')}
          <Stack gap="4" justify="center" role="listbox" aria-label={`${module.name} requirements map`}>
            {module.sections.map((sec) => {
              const own = ordered.filter((r) => r.section === sec)
              if (!own.length) return null
              return (
                <Box
                  key={sec}
                  borderWidth="1px"
                  borderColor="border"
                  borderRadius="l3"
                  bg="bg.subtle"
                  p="3"
                  pt="2"
                >
                  <HStack justify="space-between" mb="2" px="1">
                    <Text textStyle="eyebrow" color="fg.subtle">
                      {sec}
                    </Text>
                    <Text textStyle="monoSm" color="fg.subtle">
                      {own.length}
                    </Text>
                  </HStack>
                  <Stack gap="2.5">
                    {own.map((r) => {
                      const active = r.id === selected
                      const mark = conflicted.has(r.id) ? 'conflict' : marks[r.id]
                      const palette =
                        mark === 'conflict' ? 'conflict' : mark === 'added' ? 'added' : 'modified'
                      return (
                        <Box
                          key={r.id}
                          ref={node(r.id)}
                          role="option"
                          aria-selected={active}
                          layerStyle="card"
                          bg="bg.panel"
                          px="3"
                          py="2.5"
                          cursor="pointer"
                          scrollMargin="3rem"
                          opacity={related(r.id) ? 1 : 0.42}
                          transition="opacity 150ms, border-color 120ms"
                          borderColor={active ? 'brand.solid' : mark ? `${palette}.solid` : undefined}
                          boxShadow={active ? '0 0 0 1px var(--chakra-colors-brand-solid)' : undefined}
                          _hover={{ borderColor: active ? 'brand.solid' : 'fg.subtle' }}
                          onMouseEnter={() => setHover([r.id])}
                          onMouseLeave={() => setHover(null)}
                          onClick={() => select(r.id)}
                          onDoubleClick={() => navigate(href(r.id))}
                        >
                          <HStack gap="2" mb="1" minH="5">
                            <SourceMark kind={r.source.kind} />
                            <Text textStyle="monoSm" color={active ? 'fg' : 'fg.subtle'}>
                              {r.id}
                            </Text>
                            {mark && (
                              <Text fontSize="2xs" fontFamily="mono" color={`${palette}.fg`}>
                                {mark}
                              </Text>
                            )}
                            <Box flex="1" />
                            {r.check !== 'verified' && <CheckTag check={r.check} />}
                            {active && (
                              <HStack asChild gap="1" fontSize="xs" color="fg.muted" _hover={{ color: 'fg' }}>
                                {/* The card's own click would select it again and undo the navigation. */}
                                <Link to={href(r.id)} onClick={(e) => e.stopPropagation()}>
                                  Open <ArrowRight size={12} />
                                </Link>
                              </HStack>
                            )}
                          </HStack>
                          {marks[r.id] === 'modified' && view.before[r.id] ? (
                            <Text fontSize="sm" lineHeight="1.5">
                              <SentenceDiff before={view.before[r.id]} after={r.text} />
                            </Text>
                          ) : (
                            <ReqText text={r.text} fontSize="sm" lineHeight="1.5" />
                          )}
                        </Box>
                      )
                    })}
                  </Stack>
                </Box>
              )
            })}
          </Stack>
          {outside('out', right, 'No other module.')}
        </Box>

        <svg
          width="100%"
          height="100%"
          style={{ position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none' }}
          aria-hidden
        >
          <defs>
            {(['muted', 'lit', 'new'] as const).map((k) => (
              <marker
                key={k}
                id={`req-arrow-${k}`}
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="7"
                markerHeight="7"
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path d="M0 0L8 4L0 8z" fill={`var(--edge-${k})`} />
              </marker>
            ))}
          </defs>
          {edges.map((e) => {
            const a = rects[e.side === 'in' ? `in:${e.from}` : e.from]
            const b = rects[e.side === 'out' ? `out:${e.to}` : e.to]
            if (!a || !b) return null
            const lit = isLit(e)
            const kind = marks[e.from] === 'added' ? 'new' : lit ? 'lit' : 'muted'
            return (
              <path
                key={`${e.side}${e.from}>${e.to}`}
                d={e.side === 'inner' ? loop(a, b) : across(a, b)}
                fill="none"
                stroke={`var(--edge-${kind})`}
                strokeWidth={lit ? 1.75 : 1.25}
                strokeDasharray={lit ? undefined : '4 4'}
                markerEnd={`url(#req-arrow-${kind})`}
                opacity={focus && !lit ? 0.25 : 1}
                style={{ transition: 'opacity 150ms' }}
              />
            )
          })}
        </svg>

        <HStack justify="center" pt="6" gap="3" color="fg.subtle" fontSize="xs">
          <HStack gap="1">
            <Kbd keys="↑↓" />
            <Text>move</Text>
          </HStack>
          <HStack gap="1">
            <Kbd>↵</Kbd>
            <Text>or double-click to open</Text>
          </HStack>
          <HStack gap="1">
            <Kbd>esc</Kbd>
            <Text>{selected ? 'clear' : 'all requirements'}</Text>
          </HStack>
        </HStack>
      </Box>
    </Box>
  )
}

interface Outside {
  module: Module
  reqs: Requirement[]
}

/** Every `dependsOn` with at least one end in the module, and the requirements at the other ends, by module. */
function connect(id: ModuleId, requirements: Requirement[], ordered: Requirement[]) {
  const byId = new Map(requirements.map((r) => [r.id, r]))
  const edges: Edge[] = []
  for (const r of requirements)
    for (const dep of r.dependsOn) {
      const target = byId.get(dep)
      if (!target || (r.module !== id && target.module !== id)) continue
      edges.push({
        from: r.id,
        to: dep,
        side: r.module !== id ? 'in' : target.module !== id ? 'out' : 'inner',
      })
    }
  // Outside modules stand in the order of the requirements they connect to, so arrows cross less.
  const rank = new Map(ordered.map((r, i) => [r.id, i]))
  const group = (side: 'in' | 'out'): Outside[] => {
    const links = edges
      .filter((e) => e.side === side)
      .map((e) => (side === 'in' ? { own: e.to, ext: e.from } : { own: e.from, ext: e.to }))
    const height = (ids: string[]) => {
      const at = links.filter((l) => ids.includes(l.ext)).map((l) => rank.get(l.own) ?? 0)
      return at.reduce((a, b) => a + b, 0) / at.length
    }
    return MODULES.map((m) => ({
      module: m,
      reqs: requirements
        .filter((r) => r.module === m.id && links.some((l) => l.ext === r.id))
        .sort((a, b) => height([a.id]) - height([b.id])),
    }))
      .filter((g) => g.reqs.length)
      .sort((a, b) => height(a.reqs.map((r) => r.id)) - height(b.reqs.map((r) => r.id)))
  }
  return { edges, left: group('in'), right: group('out') }
}

/** Left to right between columns: out of the right edge, into the left one. */
function across(a: Rect, b: Rect) {
  const x1 = a.x + a.w + 2
  const x2 = b.x - 3
  const y1 = a.y + a.h / 2
  const y2 = b.y + b.h / 2
  const k = (x2 - x1) / 2
  return `M${x1},${y1} C${x1 + k},${y1} ${x2 - k},${y2} ${x2},${y2}`
}

/** Within the column: out of the right edge and back into it. Farther apart bends wider, so loops do not overlap. */
function loop(a: Rect, b: Rect) {
  const x = a.x + a.w + 3
  const down = b.y > a.y
  const y1 = a.y + a.h / 2 + (down ? 10 : -10)
  const y2 = b.y + b.h / 2 + (down ? -10 : 10)
  const k = Math.min(72, 28 + Math.abs(y2 - y1) * 0.12)
  return `M${x},${y1} C${x + k},${y1} ${x + k},${y2} ${x},${y2}`
}
