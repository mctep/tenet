import { Box, Dialog, HStack, Input, Portal, Text } from '@chakra-ui/react'
import { CornerDownLeft, FileCode2, GitPullRequestArrow, Layers, Search } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { FILES } from '../mocks/code'
import { MODULES } from '../mocks/project'
import { useUi } from '../store/ui'
import { useWorkspace } from '../store/workspace'
import { CheckTag } from '../ui/primitives'

interface Entry {
  key: string
  group: string
  icon: ReactNode
  title: string
  detail?: string
  right?: ReactNode
  to: string
}

/** ⌘K: jump to a requirement, module, file or change. Matches ids, words and paths. */
export function CommandPalette() {
  const { paletteOpen, setPaletteOpen } = useUi()
  const navigate = useNavigate()
  const requirements = useWorkspace((s) => s.requirements)
  const prs = useWorkspace((s) => s.prs)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen(!useUi.getState().paletteOpen)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setPaletteOpen])

  const entries = useMemo<Entry[]>(() => {
    const all: Entry[] = [
      ...MODULES.map((m) => ({
        key: m.id,
        group: 'Modules',
        icon: <Layers size={14} />,
        title: m.name,
        detail: `${m.path} ${m.summary}`,
        to: `/m/${m.id}`,
      })),
      ...requirements.map((r) => ({
        key: r.id,
        group: 'Requirements',
        icon: (
          <Text textStyle="monoSm" color="fg.subtle" w="12">
            {r.id}
          </Text>
        ),
        title: r.text,
        detail: [r.section, r.module, ...r.code.map((c) => c.file)].join(' '),
        right: r.check !== 'verified' ? <CheckTag check={r.check} hint={false} /> : undefined,
        to: `/m/${r.module}?req=${r.id}`,
      })),
      ...FILES.map((f) => ({
        key: f.path,
        group: 'Files',
        icon: <FileCode2 size={14} />,
        title: f.path,
        to: `/m/${f.module}?view=code&file=${encodeURIComponent(f.path)}`,
      })),
      {
        key: 'next',
        group: 'Changes',
        icon: <GitPullRequestArrow size={14} />,
        title: 'Requests',
        detail: 'queue waiting requirements findings',
        to: '/requests',
      },
      ...prs
        .filter((p) => p.status === 'open')
        .map((p) => ({
          key: p.id,
          group: 'Changes',
          icon: <GitPullRequestArrow size={14} />,
          title: `${p.id} ${p.title}`,
          detail: p.branch,
          to: `/pr/${p.id}`,
        })),
    ]
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return all.filter((e) => e.group !== 'Files').slice(0, 14)
    return all
      .filter((e) => words.every((w) => `${e.key} ${e.title} ${e.detail ?? ''}`.toLowerCase().includes(w)))
      .slice(0, 30)
  }, [q, requirements, prs])

  const go = (e?: Entry) => {
    if (!e) return
    navigate(e.to)
    setPaletteOpen(false)
    setQ('')
  }

  let lastGroup = ''
  return (
    <Dialog.Root open={paletteOpen} onOpenChange={(e) => setPaletteOpen(e.open)} placement="top" size="lg">
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content mt="12vh" overflow="hidden" bg="bg.panel" boxShadow="pop">
            <HStack px="4" borderBottomWidth="1px" borderColor="border">
              <Search size={16} opacity={0.5} />
              <Input
                autoFocus
                variant="flushed"
                border="none"
                h="12"
                placeholder="Requirements, modules, files…  try “hold” or “reveal.ts”"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setActive(0)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setActive((a) => Math.min(a + 1, entries.length - 1))
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    setActive((a) => Math.max(a - 1, 0))
                  }
                  if (e.key === 'Enter') go(entries[active])
                }}
              />
            </HStack>
            <Box maxH="60vh" overflowY="auto" py="2">
              {!entries.length && (
                <Text px="4" py="6" color="fg.muted" textAlign="center">
                  Nothing matches “{q}”.
                </Text>
              )}
              {entries.map((e, i) => {
                const header = e.group !== lastGroup ? e.group : null
                lastGroup = e.group
                return (
                  <Box key={`${e.group}-${e.key}`}>
                    {header && (
                      <Text textStyle="eyebrow" color="fg.subtle" px="4" pt="2" pb="1">
                        {header}
                      </Text>
                    )}
                    <HStack
                      px="4"
                      py="2"
                      gap="3"
                      cursor="pointer"
                      bg={i === active ? 'bg.muted' : undefined}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(e)}
                    >
                      <Box color="fg.subtle" flexShrink={0}>
                        {e.icon}
                      </Box>
                      <Text flex="1" fontSize="sm" truncate>
                        {e.title}
                      </Text>
                      {e.right}
                      {i === active && <CornerDownLeft size={13} opacity={0.5} />}
                    </HStack>
                  </Box>
                )
              })}
            </Box>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
