import { Box, Button, Flex, HStack, Stack, Text } from '@chakra-ui/react'
import { ArrowRight, FileCode2, GitBranch, Inbox, ListTree } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { latest } from '../../domain/merge'
import {
  changedInOrder,
  changeFootprint,
  explainedShare,
  moduleEdges,
  type ModuleEdge,
} from '../../domain/model'
import type { ModuleId } from '../../domain/types'
import { FILES, fileByPath } from '../../mocks/code'
import { moduleById, MODULES } from '../../mocks/project'
import { reqKey, useUi } from '../../store/ui'
import { useProjectView } from '../../store/view'
import { DiffCounts, Eyebrow, Kbd, Person } from '../../ui/primitives'
import { ViewSwitch } from '../../ui/ViewSwitch'
import { CodeView } from './CodeView'
import { ModuleMap } from './ModuleMap'
import { RequirementDetail } from './RequirementDetail'
import { RequirementList } from './RequirementList'

/**
 * Zoom level 2: one module. What it promises (requirements), where that is in the code,
 * who it relies on and who relies on it. With `?on=next` or `?on=PR-43` it becomes zoom level 3: the module's diff.
 */
export function ModulePage() {
  const { moduleId } = useParams()
  const [params, setParams] = useSearchParams()
  const view = useProjectView()
  const module = moduleById[moduleId as ModuleId]
  const mainView = useUi((s) => s.mainView)
  const setMainView = useUi((s) => s.setMainView)
  // `?view=` wins; a link to one requirement opens it to read; otherwise the module opens the way Requirements was looked at.
  const asked = params.get('view')
  const shown =
    asked === 'code' || asked === 'map' || asked === 'list' ? asked : params.has('req') ? 'list' : mainView
  useEffect(() => {
    if (asked === 'map' || asked === 'list') setMainView(asked)
  }, [asked, setMainView])
  const own = useMemo(
    () => (module ? view.requirements.filter((r) => r.module === module.id) : []),
    [view.requirements, module],
  )
  const edges = useMemo(() => moduleEdges(view.requirements), [view.requirements])
  const setLastModule = useUi((s) => s.setLastModule)
  const rememberReq = useUi((s) => s.rememberReq)
  const branch = view.change?.id
  const remembered = useUi((s) => (module ? s.lastReq[reqKey(module.id, branch)] : undefined))
  // On a branch you came to see the change: its requirements are listed first, conflicts before the rest.
  const changed = useMemo(
    () => (module ? changedInOrder(module, own, view.marks, view.conflicted) : []),
    [module, own, view.marks, view.conflicted],
  )
  // Selection: the URL wins; then the requirement you last looked at here on this branch;
  // then, on a branch, the first one the change touches; then the first one.
  // The map starts with nothing selected, so every arrow is visible.
  const picked = own.find((r) => r.id === params.get('req'))
  const selected =
    shown === 'map' ? picked : (picked ?? own.find((r) => r.id === remembered) ?? changed[0] ?? own[0])
  useEffect(() => {
    if (module) setLastModule(module.id)
  }, [module, setLastModule])
  useEffect(() => {
    if (module && selected) rememberReq(module.id, selected.id, branch)
  }, [module, selected, branch, rememberReq])
  if (!module) return <Navigate to="/" replace />

  const files = FILES.filter((f) => f.module === module.id)
  const share = explainedShare(files, view.requirements, fileByPath)
  const show = (v: 'list' | 'map' | 'code') => {
    const next = new URLSearchParams(params)
    next.set('view', v)
    // The requirement you are on stays selected across list and map.
    if (v !== 'code' && selected) next.set('req', selected.id)
    setParams(next)
  }

  return (
    <Flex direction="column" h={{ lg: 'calc(100dvh - 6.25rem - 2px)' }}>
      <Box
        px={{ base: '4', md: '6' }}
        pt="5"
        pb="0"
        borderBottomWidth="1px"
        borderColor="border"
        flexShrink={0}
      >
        <Flex gap="6" justify="space-between" align="flex-start" wrap="wrap">
          <Box minW="0" flex="1">
            <HStack gap="2" mb="1.5" color="fg.subtle">
              <Eyebrow>{module.path}</Eyebrow>
              <Text fontSize="xs">·</Text>
              <Person name={module.owner} fontSize="xs" />
            </HStack>
            <Text as="h1" textStyle="h1">
              {module.name}
            </Text>
            <Text color="fg.muted" textStyle="body" mt="1" maxW="40rem">
              {module.summary}
            </Text>
          </Box>
          <HStack gap="6" align="flex-start">
            <Dependencies module={module.id} edges={edges} />
            <MiniMap current={module.id} />
          </HStack>
        </Flex>

        {view.change && <BranchBanner moduleId={module.id} />}

        <HStack gap="0" mt="4" role="tablist">
          <Tab
            active={shown !== 'code'}
            onClick={() => shown === 'code' && show(mainView)}
            icon={<ListTree size={14} />}
          >
            Requirements <Count>{own.length}</Count>
          </Tab>
          <Tab active={shown === 'code'} onClick={() => show('code')} icon={<FileCode2 size={14} />}>
            Code{' '}
            <Count>
              {files.length} files · {share.total ? Math.round((share.explained / share.total) * 100) : 0}%
              explained
            </Count>
          </Tab>
          <Box flex="1" />
          {shown !== 'code' && (
            <ViewSwitch list={shown === 'list'} onChange={(list) => show(list ? 'list' : 'map')} />
          )}
        </HStack>
      </Box>

      {shown === 'map' ? (
        <ModuleMap key={module.id} module={module} view={view} selected={selected?.id} changed={changed} />
      ) : shown === 'list' ? (
        <Flex flex="1" minH="0" direction={{ base: 'column', lg: 'row' }}>
          <Box
            w={{ lg: '42%' }}
            maxW={{ lg: '36rem' }}
            flexShrink={0}
            overflowY="auto"
            borderRightWidth={{ lg: '1px' }}
            borderColor="border"
          >
            <RequirementList
              modules={[module]}
              requirements={own}
              view={view}
              selected={selected?.id}
              changed={changed}
              label={`${module.name} requirements`}
              escTo="all requirements"
            />
          </Box>
          <Box flex="1" minW="0" overflowY="auto">
            {selected && <RequirementDetail key={selected.id} req={selected} view={view} />}
          </Box>
        </Flex>
      ) : (
        <CodeView module={module} files={files} view={view} />
      )}
    </Flex>
  )
}

function Tab({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <HStack
      as="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      gap="2"
      px="3"
      h="10"
      fontSize="sm"
      fontWeight="500"
      color={active ? 'fg' : 'fg.muted'}
      borderBottomWidth="2px"
      borderColor={active ? 'brand.solid' : 'transparent'}
      mb="-1px"
      _hover={{ color: 'fg' }}
    >
      {icon}
      {children}
    </HStack>
  )
}

const Count = ({ children }: { children: React.ReactNode }) => (
  <Text as="span" fontFamily="mono" fontSize="xs" color="fg.subtle" fontWeight="400">
    {children}
  </Text>
)

/** Who this module relies on and who relies on it — each with the number of requirements behind the link. */
function Dependencies({ module, edges }: { module: ModuleId; edges: ModuleEdge[] }) {
  const [params] = useSearchParams()
  const on = params.get('on')
  const out = edges.filter((e) => e.from === module)
  const inc = edges.filter((e) => e.to === module)
  const row = (label: string, list: ModuleEdge[], pick: (e: ModuleEdge) => ModuleId) => (
    <HStack gap="2" align="baseline">
      <Text fontSize="xs" color="fg.subtle" w="5.5rem" flexShrink={0}>
        {label}
      </Text>
      <HStack gap="1.5" wrap="wrap">
        {!list.length && (
          <Text fontSize="xs" color="fg.subtle">
            nothing
          </Text>
        )}
        {list.map((e) => {
          const m = moduleById[pick(e)]
          return (
            <Text
              key={m.id}
              asChild
              fontSize="xs"
              px="1.5"
              borderRadius="l1"
              borderWidth="1px"
              borderColor="border"
              color="fg.muted"
              _hover={{ color: 'fg', borderColor: 'border.emphasized' }}
              title={e.because.map((b) => `${b.from} → ${b.to}`).join('\n')}
            >
              <Link to={`/m/${m.id}${on ? `?on=${on}` : ''}`}>
                {m.name}{' '}
                <Text as="span" fontFamily="mono" color="fg.subtle">
                  {e.because.length}
                </Text>
              </Link>
            </Text>
          )
        })}
      </HStack>
    </HStack>
  )
  return (
    <Stack gap="1.5" display={{ base: 'none', md: 'flex' }} pt="1">
      {row('Relies on', out, (e) => e.to)}
      {row('Relied on by', inc, (e) => e.from)}
    </Stack>
  )
}

/** Where this module sits on the architecture map. Click a dot to move sideways. */
function MiniMap({ current }: { current: ModuleId }) {
  const [params] = useSearchParams()
  const on = params.get('on')
  const fp = useProjectView().change
  const touched = fp ? changeFootprint(fp) : null
  return (
    <Box
      display={{ base: 'none', md: 'grid' }}
      gridTemplateColumns="repeat(3, 1.5rem)"
      gridTemplateRows="repeat(3, 1rem)"
      gap="1"
      p="1.5"
      borderRadius="l2"
      borderWidth="1px"
      borderColor="border"
      aria-label="Position on the map"
    >
      {MODULES.map((m) => (
        <Box
          key={m.id}
          asChild
          gridColumn={m.pos.col + 1}
          gridRow={m.pos.row + 1}
          borderRadius="1px"
          bg={m.id === current ? 'brand.solid' : touched?.has(m.id) ? 'fg.subtle' : 'bg.emphasized'}
          _hover={{ bg: m.id === current ? 'brand.solid' : 'fg.muted' }}
        >
          <Link to={`/m/${m.id}${on ? `?on=${on}` : ''}`} title={m.name} aria-label={m.name} />
        </Box>
      ))}
    </Box>
  )
}

/** On the next merge or a PR: this module's part of it, and the way to where it is decided. */
function BranchBanner({ moduleId }: { moduleId: ModuleId }) {
  const view = useProjectView()
  const c = view.change!
  const f = changeFootprint(c).get(moduleId)
  const pr = view.pr
  const phase = pr ? latest(pr).phase : undefined
  const name = pr ? pr.id : 'Picked requests'
  return (
    <HStack
      mt="4"
      px="3"
      py="2"
      borderRadius="l2"
      bg="modified.subtle"
      borderWidth="1px"
      borderColor="modified.muted"
      gap="3"
      wrap="wrap"
    >
      {pr ? <GitBranch size={14} /> : <Inbox size={14} />}
      <Text fontSize="sm">
        {pr ? (
          <>
            On{' '}
            <Text as="span" fontFamily="mono">
              {pr.branch}
            </Text>
          </>
        ) : (
          'Main with the picked requests applied, no code yet'
        )}
        {f ? (
          <>
            {' '}
            — {pr ? `${name} changes` : 'it changes'} this module: <DiffCounts {...f} />
            {f.conflicts > 0 && (
              <Text as="span" color="conflict.fg">
                {' '}
                · {f.conflicts} conflict with main
              </Text>
            )}
            {f.unexplained > 0 && (
              <Text as="span" color="drift.fg">
                {' '}
                · {f.unexplained} code change nobody asked for
              </Text>
            )}
            {phase && phase !== 'ready' && (
              <Text as="span" color="fg.muted">
                {' '}
                · agents at work
              </Text>
            )}
          </>
        ) : (
          <> — {pr ? `${name} does` : 'it does'} not change this module.</>
        )}
      </Text>
      <Box flex="1" />
      {f && (
        <HStack gap="1" fontSize="xs" color="fg.subtle" display={{ base: 'none', md: 'flex' }}>
          <Kbd>n</Kbd>
          <Text>next change</Text>
        </HStack>
      )}
      <Button size="xs" asChild>
        <Link to={pr ? `/pr/${pr.id}` : '/inbox'}>
          {pr ? `Open ${pr.id}` : 'Open Inbox'} <ArrowRight size={12} />
        </Link>
      </Button>
    </HStack>
  )
}
