import { Box, HStack, IconButton, Text } from '@chakra-ui/react'
import { AlertTriangle, ArrowRight, CircleDashed, Swords, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { changeFootprint, explainedShare, moduleEdges, moduleHealth, type ModuleEdge } from '../../domain/model'
import type { Module, ModuleId } from '../../domain/types'
import { FILES, fileByPath } from '../../mocks/code'
import { moduleById, MODULES } from '../../mocks/project'
import { useUi } from '../../store/ui'
import type { ProjectView } from '../../store/view'
import { DiffCounts, Person } from '../../ui/primitives'
import { ReqCells } from '../../ui/ReqCells'

type Rect = { x: number; y: number; w: number; h: number }

/**
 * Architecture map. Modules sit in dependency layers (top relies on bottom); edges are derived from
 * requirements that rely on requirements in another module, so every line on the map has a reason
 * you can read. With a change selected, untouched modules step back and the change's footprint stays lit.
 */
export function ModuleGraph({
  view,
  focus: hoverModule,
  onFocus,
}: {
  view: ProjectView
  focus: ModuleId | null
  onFocus: (m: ModuleId | null) => void
}) {
  const { requirements, change, marks, conflicted } = view
  const edges = useMemo(() => moduleEdges(requirements), [requirements])
  const mainEdges = useMemo(
    () => (change ? new Set(moduleEdges(mainOnly(requirements, marks)).map(edgeKey)) : null),
    [change, requirements, marks],
  )
  const footprint = useMemo(() => (change ? changeFootprint(change) : null), [change])

  const box = useRef<HTMLDivElement>(null)
  const cards = useRef<Partial<Record<ModuleId, HTMLAnchorElement | null>>>({})
  const [rects, setRects] = useState<Partial<Record<ModuleId, Rect>>>({})
  const [hoverEdge, setHoverEdge] = useState<string | null>(null)
  // A click selects a module (its dependencies stay lit with arrows) and pins a line (its pairs of
  // requirements, as links). Opening a module is a double-click or Enter: a click is for looking.
  const [selected, setSelected] = useState<ModuleId | null>(null)
  const [pinnedEdge, setPinnedEdge] = useState<string | null>(null)
  const focus = selected ?? hoverModule
  const navigate = useNavigate()

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || (!selected && !pinnedEdge)) return
      e.preventDefault()
      setSelected(null)
      setPinnedEdge(null)
      ;(document.activeElement as HTMLElement | null)?.blur()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected, pinnedEdge])

  const measure = useCallback(() => {
    const root = box.current?.getBoundingClientRect()
    if (!root) return
    const next: Partial<Record<ModuleId, Rect>> = {}
    for (const m of MODULES) {
      const r = cards.current[m.id]?.getBoundingClientRect()
      if (r) next[m.id] = { x: r.left - root.left, y: r.top - root.top, w: r.width, h: r.height }
    }
    setRects(next)
  }, [])

  useLayoutEffect(() => {
    measure()
    const ro = new ResizeObserver(measure)
    if (box.current) ro.observe(box.current)
    return () => ro.disconnect()
  }, [measure, requirements])

  const q = change ? `?on=${change.id}` : ''

  // Arrow keys move between modules by position on the map. Listens on the window, so the keys work
  // right after the page opens: the first press focuses the hovered module, or the top one.
  // Coming back from a module (Esc, breadcrumb, Back): put focus on that module's card.
  // Programmatic focus shows a ring only after keyboard use, so a mouse user sees nothing change.
  useEffect(() => {
    const last = useUi.getState().lastModule
    if (last) cards.current[last]?.focus({ preventScroll: false })
  }, [])

  const hovered = useRef(hoverModule)
  hovered.current = hoverModule
  const selectedRef = useRef(selected)
  selectedRef.current = selected
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const dir = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key]
      if (!dir || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [role=dialog], [role=radiogroup], [contenteditable=true]')) return
      e.preventDefault()
      const focused = MODULES.find((m) => cards.current[m.id] === document.activeElement)
      if (!focused) {
        cards.current[selectedRef.current ?? hovered.current ?? MODULES[0].id]?.focus()
        return
      }
      const candidates = MODULES.filter((m) => {
        const dx = m.pos.col - focused.pos.col
        const dy = m.pos.row - focused.pos.row
        return dir[0] ? Math.sign(dx) === dir[0] : Math.sign(dy) === dir[1]
      })
      const dist = (m: Module) =>
        Math.abs(m.pos.col - focused.pos.col) * (dir[0] ? 1 : 3) + Math.abs(m.pos.row - focused.pos.row) * (dir[1] ? 1 : 3)
      const next = candidates.sort((a, b) => dist(a) - dist(b))[0]
      if (next) cards.current[next.id]?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const related = (m: ModuleId) =>
    focus === null || m === focus || edges.some((e) => (e.from === focus && e.to === m) || (e.to === focus && e.from === m))

  return (
    <Box
      ref={box}
      position="relative"
      onClick={(e) => {
        const t = e.target as Element
        if (t.closest('a, [data-edge], [data-edge-panel]')) return
        setSelected(null)
        setPinnedEdge(null)
        ;(document.activeElement as HTMLElement | null)?.blur()
      }}
      css={{
        '--edge-muted': 'var(--chakra-colors-fg-subtle)',
        '--edge-lit': 'var(--chakra-colors-fg-muted)',
        '--edge-new': 'var(--chakra-colors-added-solid)',
      }}
    >
      <svg
        width="100%"
        height="100%"
        style={{ position: 'absolute', inset: 0, overflow: 'visible', pointerEvents: 'none' }}
        aria-hidden
      >
        <defs>
          {(['lit', 'new'] as const).map((k) => (
            <marker key={k} id={`arrow-${k}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L8 4L0 8z" fill={`var(--edge-${k})`} />
            </marker>
          ))}
        </defs>
        {edges.map((e) => {
          const a = rects[e.from]
          const b = rects[e.to]
          if (!a || !b) return null
          const key = edgeKey(e)
          // Two modules relying on each other: one line, a head at each end. Drawn once, from the lower key.
          const back = reverseOf(edges, e)
          if (back && edgeKey(back) < key) return null
          const isNew = !!mainEdges && (!mainEdges.has(key) || (!!back && !mainEdges.has(edgeKey(back))))
          const lit = focus ? e.from === focus || e.to === focus : isNew
          const dimmed = (focus && !lit) || (change && !isNew && !touches(footprint, e))
          const kind = isNew ? 'new' : lit ? 'lit' : 'muted'
          const d = edgePath(a, b)
          return (
            <g
              key={key}
              data-edge
              style={{ pointerEvents: 'auto', cursor: 'pointer' }}
              onMouseEnter={() => setHoverEdge(key)}
              onMouseLeave={() => setHoverEdge(null)}
              onClick={() => setPinnedEdge(pinnedEdge === key ? null : key)}
            >
              <path d={d} stroke="transparent" strokeWidth={14} fill="none" />
              <path
                d={d}
                fill="none"
                stroke={`var(--edge-${kind})`}
                strokeWidth={lit || hoverEdge === key || pinnedEdge === key ? 1.75 : 1.25}
                strokeDasharray={lit || hoverEdge === key || pinnedEdge === key ? undefined : '4 4'}
                // Direction only matters once you ask about one module: then it says who relies on whom.
                markerEnd={focus && lit ? `url(#arrow-${kind})` : undefined}
                markerStart={focus && lit && back ? `url(#arrow-${kind})` : undefined}
                opacity={dimmed ? 0.25 : 1}
                style={{ transition: 'opacity 150ms' }}
              />
            </g>
          )
        })}
      </svg>

      {/* Edge reason: which requirements make this dependency. Hover shows it; a click pins it with links. */}
      {(pinnedEdge ?? hoverEdge) && (() => {
        const key = pinnedEdge ?? hoverEdge
        const e = edges.find((x) => edgeKey(x) === key)
        const a = e && rects[e.from]
        const b = e && rects[e.to]
        if (!e || !a || !b) return null
        const pinned = pinnedEdge === key
        const [mx, my] = midpoint(a, b)
        const sides = [e, reverseOf(edges, e)].filter((x) => x !== undefined)
        const byId = new Map(requirements.map((r) => [r.id, r]))
        const reqLink = (id: string) => {
          const r = byId.get(id)
          return r ? `/m/${r.module}${q ? `${q}&` : '?'}req=${id}` : '#'
        }
        return (
          <Box
            data-edge-panel
            position="absolute"
            left={`${mx}px`}
            top={`${my}px`}
            transform="translate(-50%, -50%)"
            zIndex={3}
            bg="bg.panel"
            borderWidth="1px"
            borderColor="border.emphasized"
            borderRadius="l2"
            boxShadow="pop"
            px={pinned ? '3' : '2.5'}
            py={pinned ? '2.5' : '1.5'}
            w={pinned ? '24rem' : undefined}
            maxW="calc(100vw - 4rem)"
            pointerEvents={pinned ? 'auto' : 'none'}
          >
            {pinned && (
              <HStack justify="space-between" mb="1.5">
                <Text fontSize="xs" fontWeight="600">
                  {moduleById[e.from].name} {sides.length > 1 ? '↔' : '→'} {moduleById[e.to].name}
                </Text>
                <IconButton size="2xs" variant="ghost" aria-label="Close" onClick={() => setPinnedEdge(null)}>
                  <X size={12} />
                </IconButton>
              </HStack>
            )}
            {sides.map((side, i) => (
              <Box key={edgeKey(side)} mt={i ? '2' : 0}>
                <Text fontSize="2xs" color="fg.subtle" mb="0.5">
                  {moduleById[side.from].name} relies on {moduleById[side.to].name} because
                </Text>
                {side.because.map((p) =>
                  pinned ? (
                    <Box key={p.from + p.to} py="1" borderTopWidth={0}>
                      <PairLine id={p.from} text={byId.get(p.from)?.text} to={reqLink(p.from)} />
                      <Text fontSize="2xs" color="fg.subtle" ps="1" lineHeight="1.4">
                        relies on
                      </Text>
                      <PairLine id={p.to} text={byId.get(p.to)?.text} to={reqLink(p.to)} />
                    </Box>
                  ) : (
                    <Text key={p.from + p.to} textStyle="monoSm" whiteSpace="nowrap">
                      {p.from} → {p.to}
                    </Text>
                  ),
                )}
              </Box>
            ))}
            {!pinned && (
              <Text fontSize="2xs" color="fg.subtle" mt="1">
                Click to open the requirements
              </Text>
            )}
          </Box>
        )
      })()}

      <Box
        display="grid"
        gridTemplateColumns="repeat(3, minmax(0, 1fr))"
        gridTemplateRows="repeat(3, auto)"
        columnGap={{ base: '6', xl: '16' }}
        rowGap={{ base: '10', xl: '14' }}
        position="relative"
        pointerEvents="none"
      >
        {MODULES.map((m) => {
          const fp = footprint?.get(m.id)
          const own = requirements.filter((r) => r.module === m.id)
          const health = moduleHealth(requirements, m.id)
          const share = explainedShare(
            FILES.filter((f) => f.module === m.id),
            requirements,
            fileByPath,
          )
          const stepBack = (change && !fp) || !related(m.id)
          return (
            <Box
              key={m.id}
              gridColumn={m.pos.col + 1}
              gridRow={m.pos.row + 1}
              pointerEvents="auto"
              position="relative"
              display="flex"
              onMouseEnter={() => onFocus(m.id)}
              onMouseLeave={() => onFocus(null)}
            >
            <Box
              asChild
              flex="1"
              minW="0"
              layerStyle="card"
              bg="bg.panel"
              p="3.5"
              display="flex"
              flexDirection="column"
              gap="2.5"
              opacity={stepBack ? 0.42 : 1}
              borderColor={selected === m.id ? 'brand.solid' : fp ? 'border.emphasized' : undefined}
              boxShadow={selected === m.id ? '0 0 0 1px var(--chakra-colors-brand-solid)' : undefined}
              transition="opacity 150ms, border-color 120ms, transform 120ms"
              _hover={{ borderColor: selected === m.id ? 'brand.solid' : 'fg.subtle' }}
              // Keyboard focus looks like selection: one frame on the card's own border, not a second ring around it.
              _focusVisible={{ outline: 'none', borderColor: 'brand.solid', boxShadow: '0 0 0 1px var(--chakra-colors-brand-solid)' }}
              // Selection is focus: a click and the arrow keys land on the same card the same way.
              onFocus={() => {
                setSelected(m.id)
                if (selectedRef.current !== m.id) setPinnedEdge(null)
              }}
            >
             <Link
              to={`/m/${m.id}${q}`}
              ref={(el: HTMLAnchorElement | null) => {
                cards.current[m.id] = el
              }}
              aria-label={`${m.name}: ${health.total} requirements`}
              aria-pressed={selected === m.id}
              onClick={(e) => {
                // Keyboard Enter (detail 0) and modified clicks open the module as before.
                if (e.detail === 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
                e.preventDefault()
                setPinnedEdge(null)
                setSelected(m.id)
                e.currentTarget.focus()
              }}
              onDoubleClick={() => navigate(`/m/${m.id}${q}`)}
             >
              <HStack justify="space-between" align="flex-start" gap="2">
                <Box minW="0">
                  <Text fontWeight="600" fontSize="md" letterSpacing="-0.01em">
                    {m.name}
                  </Text>
                  <Text textStyle="monoSm" color="fg.subtle" truncate>
                    {m.path}
                  </Text>
                </Box>
                {fp ? (
                  <DiffCounts added={fp.added} modified={fp.modified} removed={fp.removed} />
                ) : (
                  <Person name={m.owner} showName={false} title={`Owner: ${m.owner}`} />
                )}
              </HStack>

              <Text fontSize="xs" color="fg.muted" lineClamp={2} minH="2lh">
                {m.summary}
              </Text>

              <ReqCells requirements={own} sections={m.sections} marks={marks} conflicted={conflicted} linkBase={`/m/${m.id}${q}`} />

              <HStack gap="3" fontSize="xs" color="fg.subtle" wrap="wrap">
                <Text>
                  <Text as="span" color="fg" fontWeight="500">
                    {health.total}
                  </Text>{' '}
                  reqs
                </Text>
                <Text title="Meaningful lines of code that some requirement explains">
                  <Text as="span" color="fg" fontWeight="500">
                    {share.total ? Math.round((share.explained / share.total) * 100) : 0}%
                  </Text>{' '}
                  code explained
                </Text>
                {fp && fp.conflicts > 0 && <Flag icon={<Swords size={12} />} palette="conflict" text={`${fp.conflicts} conflict`} />}
                {fp && fp.unexplained > 0 && (
                  <Flag icon={<AlertTriangle size={12} />} palette="drift" text={`${fp.unexplained} unasked code`} />
                )}
                {!change && health.drift > 0 && <Flag icon={<AlertTriangle size={12} />} palette="drift" text={`${health.drift} drift`} />}
                {!change && health.inferred > 0 && (
                  <Flag icon={<CircleDashed size={12} />} palette="inferred" text={`${health.inferred} unconfirmed`} />
                )}
              </HStack>
             </Link>
            </Box>
            {/* A click only selects; this is the visible way in (besides Enter and a double-click). */}
            {selected === m.id && (
              <Link to={`/m/${m.id}${q}`} tabIndex={-1}>
                <HStack
                  position="absolute"
                  top="100%"
                  right="0"
                  mt="1.5"
                  zIndex={1}
                  gap="1"
                  px="2"
                  py="0.5"
                  fontSize="xs"
                  color="fg.muted"
                  bg="bg.panel"
                  borderWidth="1px"
                  borderColor="border"
                  borderRadius="l2"
                  _hover={{ color: 'fg', borderColor: 'border.emphasized' }}
                >
                  Open {m.name} <ArrowRight size={12} />
                </HStack>
              </Link>
            )}
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}

function Flag({ icon, text, palette }: { icon: React.ReactNode; text: string; palette: string }) {
  return (
    <HStack gap="1" colorPalette={palette} color="colorPalette.fg" fontWeight="500">
      {icon}
      <Text>{text}</Text>
    </HStack>
  )
}

const edgeKey = (e: ModuleEdge) => `${e.from}>${e.to}`
const reverseOf = (edges: ModuleEdge[], e: ModuleEdge) => edges.find((x) => x.from === e.to && x.to === e.from)

/** The change touches the module the edge starts from: its reasons may have changed. */
function touches(fp: ReturnType<typeof changeFootprint> | null, e: ModuleEdge) {
  return !!fp && fp.has(e.from)
}

/** Main's requirements: drop the ones the change adds (modified ones keep their dependencies). */
function mainOnly(reqs: ProjectView['requirements'], marks: ProjectView['marks']) {
  return reqs.filter((r) => marks[r.id] !== 'added')
}

const center = (r: Rect) => [r.x + r.w / 2, r.y + r.h / 2] as const

/** Point where the segment from the centre of `r` towards (tx, ty) leaves the rectangle. */
function exitPoint(r: Rect, tx: number, ty: number, pad = 4): [number, number] {
  const [cx, cy] = center(r)
  const dx = tx - cx
  const dy = ty - cy
  const sx = dx ? (r.w / 2 + pad) / Math.abs(dx) : Infinity
  const sy = dy ? (r.h / 2 + pad) / Math.abs(dy) : Infinity
  const s = Math.min(sx, sy)
  return [cx + dx * s, cy + dy * s]
}

function edgePath(a: Rect, b: Rect) {
  const [ax, ay] = center(a)
  const [bx, by] = center(b)
  const [x1, y1] = exitPoint(a, bx, by)
  const [x2, y2] = exitPoint(b, ax, ay)
  // Gentle curve: bend perpendicular to the line, proportional to its length.
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  const len = Math.hypot(x2 - x1, y2 - y1)
  const k = Math.min(24, len * 0.08)
  const nx = -(y2 - y1) / (len || 1)
  const ny = (x2 - x1) / (len || 1)
  return `M${x1},${y1} Q${mx + nx * k},${my + ny * k} ${x2},${y2}`
}

/** One requirement of a dependency pair: id and sentence, both a way into the module at that requirement. */
function PairLine({ id, text, to }: { id: string; text?: string; to: string }) {
  return (
    <Link to={to}>
      <HStack
        gap="2"
        align="baseline"
        px="1"
        py="0.5"
        borderRadius="l1"
        _hover={{ bg: 'bg.muted' }}
      >
        <Text textStyle="monoSm" color="brand.fg" flexShrink={0}>
          {id}
        </Text>
        <Text fontSize="xs" lineClamp={2}>
          {text}
        </Text>
      </HStack>
    </Link>
  )
}

function midpoint(a: Rect, b: Rect): [number, number] {
  const [ax, ay] = center(a)
  const [bx, by] = center(b)
  const [x1, y1] = exitPoint(a, bx, by)
  const [x2, y2] = exitPoint(b, ax, ay)
  return [(x1 + x2) / 2, (y1 + y2) / 2]
}
