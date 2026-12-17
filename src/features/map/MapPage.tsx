import { Box, Button, Flex, HStack, Stack, Text } from '@chakra-ui/react'
import { AlertTriangle, ArrowRight, CircleDashed, GitPullRequestArrow, List, Network, Swords } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { latest } from '../../domain/merge'
import { changeFootprint } from '../../domain/model'
import type { ModuleId, PullRequest } from '../../domain/types'
import { moduleById, MODULES, PROJECT } from '../../mocks/project'
import { ASKS } from '../../mocks/queue'
import { NEXT, useProjectView, type ProjectView } from '../../store/view'
import { useOpenPrs, useQueue, useWorkspace } from '../../store/workspace'
import { ago } from '../../ui/format'
import { CheckTag, DiffCounts, Eyebrow, Kbd, Person, ReqId, SourceMark } from '../../ui/primitives'
import { PrStatus } from '../../ui/PrStatus'
import { CellLegend } from '../../ui/ReqCells'
import { ModuleGraph } from './ModuleGraph'
import { RequirementsTable } from './RequirementsTable'

/** Zoom level 1: the whole program in one screen, without reading code. */
export function MapPage() {
  const view = useProjectView()
  const [focus, setFocus] = useState<ModuleId | null>(null)
  const total = view.requirements.length
  const [params, setParams] = useSearchParams()
  const list = params.get('view') === 'list'
  const setList = (on: boolean) => {
    const next = new URLSearchParams(params)
    if (on) next.set('view', 'list')
    else next.delete('view')
    setParams(next)
  }

  return (
    <Flex direction={{ base: 'column', xl: 'row' }} minH="inherit">
      <Box
        flex="1"
        minW="0"
        p={{ base: '4', md: '6', xl: '8' }}
        bgImage={list ? undefined : 'radial-gradient(circle, {colors.border} 0.75px, transparent 0.75px)'}
        bgSize="18px 18px"
      >
        <Eyebrow mb="2">
          {PROJECT.repo} · {view.pr ? view.pr.branch : view.change ? 'main + picked requests' : PROJECT.main}
        </Eyebrow>
        <HStack justify="space-between" align="flex-end" mb="7" gap="4" wrap="wrap">
          <Box>
            <Text as="h1" textStyle="h1">
              {view.pr ? view.pr.title : view.change ? 'Picked requests, before any code' : 'How kardz works'}
            </Text>
            <Text color="fg.muted" textStyle="body" mt="1" maxW="44rem">
              {view.change
                ? 'Modules it touches stay lit. Green lines are dependencies it creates.'
                : list
                  ? `${MODULES.length} modules, ${total} requirements, by module and section.`
                  : `${MODULES.length} modules, ${total} requirements. Lines join modules whose requirements rely on each other. Click a module to see which way; click a line to see which requirements.`}
            </Text>
          </Box>
          <HStack gap="3">
          {!list && (
          <HStack
            gap="3"
            color="fg.subtle"
            fontSize="xs"
            display={{ base: 'none', md: 'flex' }}
            bg="bg"
            borderWidth="1px"
            borderColor="border"
            borderRadius="l2"
            px="2.5"
            py="1.5"
          >
            <HStack gap="1">
              <Kbd>←↑↓→</Kbd>
              <Text>move</Text>
            </HStack>
            <HStack gap="1">
              <Kbd>↵</Kbd>
              <Text>or double-click to open</Text>
            </HStack>
          </HStack>
          )}
          <ViewSwitch list={list} onChange={setList} />
          </HStack>
        </HStack>
        {list ? <RequirementsTable view={view} /> : <ModuleGraph view={view} focus={focus} onFocus={setFocus} />}
      </Box>

      <Box
        as="aside"
        w={{ xl: '23rem' }}
        flexShrink={0}
        borderLeftWidth={{ xl: '1px' }}
        borderTopWidth={{ base: '1px', xl: 0 }}
        borderColor="border"
        bg="bg.subtle"
        p={{ base: '4', md: '6' }}
      >
        {view.change ? <ChangePanel view={view} /> : <MainPanel />}
        <Box mt="8">
          <Eyebrow mb="3">reading the cells</Eyebrow>
          <CellLegend />
        </Box>
      </Box>
    </Flex>
  )
}

/** Map or list: the same main, seen as modules leaning on each other or as requirements to read. */
function ViewSwitch({ list, onChange }: { list: boolean; onChange: (list: boolean) => void }) {
  const item = (on: boolean, icon: React.ReactNode, label: string) => (
    <HStack
      as="button"
      role="radio"
      aria-checked={on === list}
      gap="1.5"
      px="2.5"
      h="7"
      borderRadius="l1"
      fontSize="xs"
      color={on === list ? 'fg' : 'fg.muted'}
      bg={on === list ? 'bg.panel' : undefined}
      boxShadow={on === list ? 'panel' : undefined}
      _hover={{ color: 'fg' }}
      onClick={() => onChange(on)}
    >
      {icon}
      {label}
    </HStack>
  )
  return (
    <HStack gap="0" p="0.5" borderRadius="l2" bg="bg.muted" role="radiogroup" aria-label="View">
      {item(false, <Network size={13} />, 'Map')}
      {item(true, <List size={13} />, 'List')}
    </HStack>
  )
}

/** On main: what just landed, what is in flight, what waits, and what needs a person. */
function MainPanel() {
  const requirements = useWorkspace((s) => s.requirements)
  const justMerged = useWorkspace((s) => s.justMerged)
  const prs = useOpenPrs()
  const q = useQueue()
  const [, setParams] = useSearchParams()
  const drift = requirements.filter((r) => r.check === 'drift')
  const inferred = requirements.filter((r) => r.source.kind === 'inferred')
  const untested = requirements.filter((r) => r.check === 'untested' && r.source.kind !== 'inferred')
  const asks = ASKS.map((a) => ({ a, n: q.all.filter((p) => p.origin === a.sessionId).length })).filter((x) => x.n)
  const findings = new Set(q.all.filter((p) => p.origin === 'finding').map((p) => p.reqId)).size
  const edits = q.all.filter((p) => p.origin === 'edit').length

  return (
    <Stack gap="8">
      {justMerged && (
        <Box>
          <Eyebrow mb="3">just merged</Eyebrow>
          <Box layerStyle="card" p="3">
            <Text fontWeight="500" fontSize="sm">
              {justMerged.prId} is on main
            </Text>
            <HStack gap="1" mt="2" wrap="wrap">
              {justMerged.ids.map((id) => (
                <ReqId key={id} id={id} />
              ))}
            </HStack>
          </Box>
        </Box>
      )}

      {prs.length > 0 && (
        <Box>
          <Eyebrow mb="3">open pull requests</Eyebrow>
          <Stack gap="2">
            {prs.map((pr) => (
              <PrCard key={pr.id} pr={pr} onShow={() => setParams({ on: pr.id })} />
            ))}
          </Stack>
        </Box>
      )}

      <Box>
        <Eyebrow mb="3">waiting in requests</Eyebrow>
        {!q.all.length ? (
          <Text fontSize="sm" color="fg.muted">
            Nothing waits.
          </Text>
        ) : (
          <Box layerStyle="card" p="3.5">
            <Stack gap="2">
              {asks.map(({ a, n }) => (
                <HStack key={a.sessionId} gap="2" align="flex-start">
                  <Person name={a.author} showName={false} mt="0.5" />
                  <Box flex="1" minW="0">
                    <Text fontSize="sm" fontWeight="500" truncate>
                      {a.title}
                    </Text>
                    <Text fontSize="xs" color="fg.subtle">
                      {n} requirement change{n === 1 ? '' : 's'} · session {a.sessionId} · {ago(a.at)}
                    </Text>
                  </Box>
                </HStack>
              ))}
              {findings > 0 && (
                <Text fontSize="xs" color="fg.muted">
                  + {findings} finding{findings === 1 ? '' : 's'} in main’s code
                  {edits ? `, ${edits} hand edit${edits === 1 ? '' : 's'}` : ''}
                </Text>
              )}
            </Stack>
            {q.open.length > 0 && (
              <HStack gap="1.5" mt="3" fontSize="xs" color="conflict.fg">
                <Swords size={12} />
                <Text>Picked requirements contradict main — resolve before a PR</Text>
              </HStack>
            )}
            <HStack mt="3" gap="2">
              {q.next.length > 0 && (
                <Button size="xs" variant="outline" onClick={() => setParams({ on: NEXT })}>
                  Show on map
                </Button>
              )}
              <Button size="xs" asChild>
                <Link to="/requests">
                  {q.next.length ? `${q.next.length} picked — review` : 'Pick what goes next'} <ArrowRight size={12} />
                </Link>
              </Button>
            </HStack>
          </Box>
        )}
      </Box>

      <Box>
        <Eyebrow mb="3">needs a person</Eyebrow>
        <Stack gap="4">
          <Issue
            icon={<AlertTriangle size={14} />}
            palette="drift"
            title={`${drift.length} requirement${drift.length === 1 ? '' : 's'} the code no longer does`}
            ids={drift.map((r) => r.id)}
            right={(id) => <CheckTag check={requirements.find((r) => r.id === id)!.check} />}
          />
          <Issue
            icon={<CircleDashed size={14} />}
            palette="inferred"
            title={`${inferred.length} inferred by an agent, nobody confirmed`}
            ids={inferred.map((r) => r.id)}
            right={() => <SourceMark kind="inferred" />}
          />
          <Issue
            icon={<CircleDashed size={14} />}
            palette="untested"
            title={`${untested.length} decided by people, but no test proves them`}
            ids={untested.map((r) => r.id)}
          />
        </Stack>
      </Box>
    </Stack>
  )
}

function PrCard({ pr, onShow }: { pr: PullRequest; onShow?: () => void }) {
  const rev = latest(pr)
  const fails = rev.result.checks.filter((c) => c.status === 'fail').length
  return (
    <Box layerStyle="card" p="3.5">
      <HStack justify="space-between" mb="1">
        <Text textStyle="monoSm" color="fg.subtle">
          {pr.id} · r{rev.n}
        </Text>
        <PrStatus pr={pr} />
      </HStack>
      <Text fontWeight="600" fontSize="sm">
        {pr.title}
      </Text>
      <Text fontSize="xs" color="fg.muted" mt="1">
        {pr.proposals.length} requirement changes
        {rev.phase === 'ready' && fails ? ` · ${fails} check failed` : ''}
      </Text>
      <HStack mt="3" gap="2">
        {onShow && (
          <Button size="xs" variant="outline" onClick={onShow}>
            Show on map
          </Button>
        )}
        <Button size="xs" asChild>
          <Link to={`/pr/${pr.id}`}>
            Open <ArrowRight size={12} />
          </Link>
        </Button>
      </HStack>
    </Box>
  )
}

function Issue({
  icon,
  palette,
  title,
  ids,
  right,
}: {
  icon: React.ReactNode
  palette: string
  title: string
  ids: string[]
  right?: (id: string) => React.ReactNode
}) {
  const requirements = useWorkspace((s) => s.requirements)
  if (!ids.length) return null
  return (
    <Box>
      <HStack gap="2" colorPalette={palette} color="colorPalette.fg" mb="2">
        {icon}
        <Text fontSize="sm" fontWeight="500">
          {title}
        </Text>
      </HStack>
      <Stack gap="1" pl="6">
        {ids.map((id) => {
          const r = requirements.find((x) => x.id === id)!
          return (
            <HStack key={id} gap="2" align="baseline">
              <ReqId id={id} flexShrink={0} />
              <Text fontSize="xs" color="fg.muted" lineClamp={1} flex="1">
                {r.text}
              </Text>
              {right?.(id)}
            </HStack>
          )
        })}
      </Stack>
    </Box>
  )
}

/** With the next merge or a PR on the map: where it lands, and what stands between it and main. */
function ChangePanel({ view }: { view: ProjectView }) {
  const c = view.change!
  const fp = changeFootprint(c)
  const q = useQueue()
  return (
    <Stack gap="7">
      {view.pr ? (
        <Box>
          <Eyebrow mb="3">pull request</Eyebrow>
          <PrCard pr={view.pr} />
        </Box>
      ) : (
        <Box>
          <Eyebrow mb="3">picked requests — no code yet</Eyebrow>
          <Text fontSize="sm" color="fg.muted">
            {q.next.length} picked requirement change{q.next.length === 1 ? '' : 's'}. Agents write code once you create
            the pull request.
          </Text>
        </Box>
      )}

      <Box>
        <Eyebrow mb="3">footprint</Eyebrow>
        <Stack gap="1">
          {[...fp.entries()].map(([m, f]) => (
            <HStack key={m} asChild justify="space-between" px="2.5" py="2" borderRadius="l2" _hover={{ bg: 'bg.muted' }}>
              <Link to={`/m/${m}?on=${c.id}`}>
                <Text fontSize="sm" fontWeight="500">
                  {moduleById[m].name}
                </Text>
                <HStack gap="3">
                  {f.conflicts > 0 && (
                    <HStack gap="1" color="conflict.fg" fontSize="xs">
                      <Swords size={12} />
                      <Text>{f.conflicts}</Text>
                    </HStack>
                  )}
                  {f.unexplained > 0 && (
                    <HStack gap="1" color="drift.fg" fontSize="xs">
                      <AlertTriangle size={12} />
                      <Text>{f.unexplained}</Text>
                    </HStack>
                  )}
                  <DiffCounts {...f} />
                  <ArrowRight size={12} opacity={0.5} />
                </HStack>
              </Link>
            </HStack>
          ))}
        </Stack>
      </Box>

      {!view.pr && (
        <Box>
          {c.conflicts.length > 0 && (
            <Stack gap="1.5" mb="4">
              {c.conflicts.map((x) => (
                <HStack key={x.id} gap="2" fontSize="sm" color="fg.muted">
                  <Box boxSize="1.5" borderRadius="full" bg="conflict.solid" />
                  <Text>
                    {x.ours} contradicts {x.theirs} on main
                  </Text>
                </HStack>
              ))}
            </Stack>
          )}
          <Button size="sm" asChild w="full">
            <Link to="/requests">
              <GitPullRequestArrow size={14} /> Open Requests
            </Link>
          </Button>
        </Box>
      )}
    </Stack>
  )
}
