import { Box, Flex, HStack, Text } from '@chakra-ui/react'
import { ChevronRight, GitBranch, GitPullRequest, Inbox, ListTree, Search } from 'lucide-react'
import { useEffect } from 'react'
import { Link, Outlet, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { ColorModeButton } from '../components/ui/color-mode'
import { Toaster } from '../components/ui/toaster'
import { moduleById, PROJECT } from '../mocks/project'
import { useUi } from '../store/ui'
import { NEXT } from '../store/view'
import { useOpenPrs, useQueue } from '../store/workspace'
import type { ModuleId } from '../domain/types'
import { Kbd } from '../ui/primitives'
import { CommandPalette } from './CommandPalette'
import { Logo } from './Logo'

/**
 * No sidebar of sections: the app is one project seen at different zoom levels.
 * The top bar shows where you are (map › module › change) and which branch you are looking at.
 */
export function AppShell() {
  useEscapeZoomsOut()
  return (
    <Flex direction="column" minH="100dvh">
      <TopBar />
      <RepoTabs />
      <Box as="main" flex="1" minW="0" px={{ base: '2', md: '3' }} pb="3">
        <Box layerStyle="panel" minH="calc(100dvh - 6.25rem)" overflow="clip">
          <Outlet />
        </Box>
      </Box>
      <CommandPalette />
      <Toaster />
    </Flex>
  )
}

function TopBar() {
  const setPaletteOpen = useUi((s) => s.setPaletteOpen)
  return (
    <HStack h="12" px={{ base: '2', md: '3' }} gap="3" flexShrink={0}>
      <Logo />
      <Breadcrumbs />
      <Box flex="1" />
      <HStack
        as="button"
        gap="2"
        px="2.5"
        h="8"
        borderRadius="l2"
        borderWidth="1px"
        borderColor="border"
        color="fg.subtle"
        fontSize="sm"
        _hover={{ color: 'fg', borderColor: 'border.emphasized' }}
        onClick={() => setPaletteOpen(true)}
        display={{ base: 'none', md: 'flex' }}
      >
        <Search size={14} />
        <Text>Find requirement, file…</Text>
        <Kbd>⌘K</Kbd>
      </HStack>
      <ColorModeButton size="sm" />
    </HStack>
  )
}

function Crumb({ to, children, current }: { to: string; children: React.ReactNode; current?: boolean }) {
  return (
    <Text
      asChild
      fontSize="sm"
      fontFamily="mono"
      color={current ? 'fg' : 'fg.muted'}
      fontWeight={current ? '600' : '400'}
      _hover={{ color: 'fg' }}
      whiteSpace="nowrap"
    >
      <Link to={to} aria-current={current ? 'page' : undefined}>
        {children}
      </Link>
    </Text>
  )
}

/** kardz › Risk, kardz › next merge, kardz › PR-43 — each crumb is a zoom level. Esc goes one up. */
function Breadcrumbs() {
  const { moduleId, prId } = useParams()
  const [params] = useSearchParams()
  const on = params.get('on')
  const module = moduleById[moduleId as ModuleId]
  const q = on ? `?on=${on}` : ''
  const sep = <ChevronRight size={14} opacity={0.35} />
  return (
    <HStack as="nav" aria-label="Zoom level" gap="1.5" minW="0" overflow="hidden">
      <Text color="fg.subtle" opacity={0.6}>
        /
      </Text>
      <Crumb to={`/${q}`} current={!module && !prId}>
        {PROJECT.name}
      </Crumb>
      {module && (
        <>
          {sep}
          <Crumb to={`/m/${module.id}${q}`} current>
            {module.name}
          </Crumb>
        </>
      )}
      {prId && (
        <>
          {sep}
          <Crumb to={`/pr/${prId}`} current>
            {prId}
          </Crumb>
        </>
      )}
    </HStack>
  )
}

/**
 * Repository tabs, as on a code host: Requirements is main as it is (list or map), Inbox is what people asked for
 * and what was found in the code, waiting to be picked, Pull requests is what agents built from the picks.
 */
function RepoTabs() {
  const location = useLocation()
  const q = useQueue()
  const open = useOpenPrs()
  const path = location.pathname
  const waiting = new Set(q.all.map((p) => p.reqId)).size
  const tabs = [
    { to: '/', label: 'Requirements', icon: <ListTree size={15} />, active: path === '/' || path.startsWith('/m/'), count: null },
    { to: '/inbox', label: 'Inbox', icon: <Inbox size={15} />, active: path === '/inbox', count: waiting },
    {
      to: '/pulls',
      label: 'Pull requests',
      icon: <GitPullRequest size={15} />,
      active: path === '/pulls' || path.startsWith('/pr/'),
      count: open.length,
    },
  ]
  return (
    <HStack px={{ base: '3', md: '4' }} gap="1" h="10" flexShrink={0} align="stretch">
      <HStack as="nav" aria-label="Repository" gap="1" align="stretch">
        {tabs.map((t) => (
          <HStack
            key={t.to}
            asChild
            gap="2"
            px="2.5"
            fontSize="sm"
            color={t.active ? 'fg' : 'fg.muted'}
            fontWeight={t.active ? '600' : '400'}
            borderBottomWidth="2px"
            borderColor={t.active ? 'brand.solid' : 'transparent'}
            _hover={{ color: 'fg', borderColor: t.active ? 'brand.solid' : 'border.emphasized' }}
          >
            <Link to={t.to} aria-current={t.active ? 'page' : undefined}>
              <Box color={t.active ? 'fg' : 'fg.subtle'}>{t.icon}</Box>
              {t.label}
              {t.count ? (
                <Text
                  as="span"
                  fontSize="xs"
                  fontWeight="500"
                  px="1.5"
                  minW="5"
                  textAlign="center"
                  borderRadius="full"
                  bg="bg.emphasized"
                  color="fg"
                >
                  {t.count}
                </Text>
              ) : null}
            </Link>
          </HStack>
        ))}
      </HStack>
      <Box flex="1" />
      <HStack align="center">
        <BranchSwitch />
      </HStack>
    </HStack>
  )
}

/** Which version of the project you are looking at: main, main with the next merge, or main with an open PR. */
function BranchSwitch() {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const q = useQueue()
  const open = useOpenPrs()
  const onMapOrModule = location.pathname === '/' || location.pathname.startsWith('/m/')
  if (!onMapOrModule || (!open.length && !q.next.length)) return null
  const on = params.get('on')
  const pick = (id: string | null) => {
    const next = new URLSearchParams(params)
    if (id) next.set('on', id)
    else next.delete('on')
    setParams(next)
  }
  const options = [
    { id: null, label: 'main' },
    ...(q.next.length ? [{ id: NEXT, label: `picked requests · ${q.next.length}` }] : []),
    ...open.map((c) => ({ id: c.id, label: `${c.id} ${c.title}` })),
  ]
  return (
    <HStack
      gap="0"
      p="0.5"
      borderRadius="l2"
      bg="bg.muted"
      role="radiogroup"
      aria-label="Branch"
      display={{ base: 'none', sm: 'flex' }}
    >
      <Box px="2" color="fg.subtle">
        <GitBranch size={14} />
      </Box>
      {options.map((o) => {
        const active = (o.id ?? null) === (on ?? null)
        return (
          <Box
            as="button"
            key={o.label}
            role="radio"
            aria-checked={active}
            onClick={() => pick(o.id)}
            px="2.5"
            h="7"
            borderRadius="l1"
            fontSize="xs"
            fontFamily="mono"
            maxW="18rem"
            truncate
            color={active ? 'fg' : 'fg.muted'}
            bg={active ? 'bg.panel' : undefined}
            boxShadow={active ? 'panel' : undefined}
            _hover={{ color: 'fg' }}
          >
            {o.label}
          </Box>
        )
      })}
    </HStack>
  )
}

/** Esc zooms out one level unless focus is in a field or a dialog is open. */
function useEscapeZoomsOut() {
  const navigate = useNavigate()
  const location = useLocation()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, [role=dialog], [contenteditable=true]')) return
      if (useUi.getState().paletteOpen) return
      const params = new URLSearchParams(location.search)
      const parts = location.pathname.split('/').filter(Boolean)
      if (!parts.length && params.has('req')) {
        // The Requirements list: a requirement is open next to it; close it.
        params.delete('req')
        navigate({ search: `?${params}` })
      } else if (parts[0] === 'pr') navigate('/pulls')
      else if (parts[0] === 'inbox' || parts[0] === 'pulls') navigate('/')
      else if (parts[0] === 'm') {
        const on = params.get('on')
        if (useUi.getState().mainView === 'map' && params.has('req') && !params.has('view')) {
          // Opened from the module's map (or would have been): that map is one level out.
          params.set('view', 'map')
          navigate({ search: `?${params}` })
        } else navigate(on ? `/?on=${on}` : '/')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate, location])
}
