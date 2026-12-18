import { Box, Flex, HStack, Stack, Text } from '@chakra-ui/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Tooltip } from '../../components/ui/tooltip'
import { explainedShare, isMeaningfulLine, lineOwners } from '../../domain/model'
import type { Module, SourceFile } from '../../domain/types'
import { fileByPath } from '../../mocks/code'
import type { ProjectView } from '../../store/view'
import { Eyebrow, ReqText } from '../../ui/primitives'

/**
 * The module's code read through its requirements: every range is labelled with the requirement
 * it implements; meaningful lines no requirement explains are marked — that is where intent is missing.
 */
export function CodeView({ module, files, view }: { module: Module; files: SourceFile[]; view: ProjectView }) {
  const [params, setParams] = useSearchParams()
  const path = params.get('file') ?? files[0]?.path
  const file = files.find((f) => f.path === path) ?? files[0]
  const highlight = params.get('req')

  const setFile = (p: string) => {
    const next = new URLSearchParams(params)
    next.set('file', p)
    next.delete('line')
    setParams(next, { replace: true })
  }

  return (
    <Flex flex="1" minH="0" direction={{ base: 'column', lg: 'row' }}>
      <Box w={{ lg: '17rem' }} flexShrink={0} borderRightWidth={{ lg: '1px' }} borderColor="border" p="3" overflowY="auto">
        <Eyebrow px="2" mb="2">
          files
        </Eyebrow>
        <Stack gap="0.5">
          {files.map((f) => {
            const s = explainedShare([f], view.requirements, fileByPath)
            const pct = s.total ? Math.round((s.explained / s.total) * 100) : 0
            const active = f.path === file?.path
            return (
              <Box
                as="button"
                key={f.path}
                onClick={() => setFile(f.path)}
                textAlign="left"
                px="2"
                py="1.5"
                borderRadius="l2"
                bg={active ? 'bg.muted' : undefined}
                _hover={{ bg: 'bg.muted' }}
              >
                <HStack justify="space-between" gap="2">
                  <Text textStyle="monoSm" color={active ? 'fg' : 'fg.muted'} truncate>
                    {f.path.replace(`${module.path}/`, '')}
                  </Text>
                  <Text textStyle="monoSm" color={pct < 70 ? 'drift.fg' : 'fg.subtle'} flexShrink={0}>
                    {pct}%
                  </Text>
                </HStack>
                <Box mt="1" h="2px" bg="bg.emphasized" borderRadius="full" overflow="hidden">
                  <Box h="full" w={`${pct}%`} bg={pct < 70 ? 'drift.solid' : 'verified.solid'} opacity={0.7} />
                </Box>
              </Box>
            )
          })}
        </Stack>
        <Text fontSize="xs" color="fg.subtle" px="2" mt="4" lineHeight="1.5">
          % of meaningful lines that some requirement explains. Imports, blank lines and brackets do not count.
        </Text>
      </Box>
      <Box flex="1" minW="0" overflow="auto" p={{ base: '3', md: '5' }}>
        {file && <AnnotatedFile file={file} view={view} highlight={highlight} />}
      </Box>
    </Flex>
  )
}

const PALETTE = ['cyan', 'purple', 'pink', 'blue', 'orange', 'teal']

function AnnotatedFile({ file, view, highlight }: { file: SourceFile; view: ProjectView; highlight: string | null }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [hover, setHover] = useState<string | null>(null)
  const owners = useMemo(() => lineOwners(file, view.requirements, fileByPath), [file, view.requirements])
  const lines = file.content.split('\n')
  const ids = [...new Set(owners.flat())]
  const color = (id: string) => PALETTE[ids.indexOf(id) % PALETTE.length]
  const lit = hover ?? highlight
  // Opened by a link to a place in the file: bring that line, or the requirement's first line, into view.
  const line = Number(params.get('line')) || null
  const target = line ?? owners.findIndex((own) => !!highlight && own.includes(highlight)) + 1
  const targetRow = useRef<HTMLTableRowElement>(null)
  useEffect(() => {
    targetRow.current?.scrollIntoView({ block: 'center' })
  }, [file.path, target])

  const open = (id: string) => {
    const next = new URLSearchParams(params)
    next.delete('view')
    next.delete('file')
    next.delete('line')
    next.set('req', id)
    navigate({ search: `?${next}` })
  }

  return (
    <Box layerStyle="code" overflow="hidden" minW="fit-content">
      <HStack px="3" py="2" borderBottomWidth="1px" borderColor="border" justify="space-between">
        <Text textStyle="monoSm">{file.path}</Text>
        <HStack gap="3" fontSize="xs" color="fg.subtle">
          <HStack gap="1.5">
            <Box w="2" h="3" bg="cyan.solid" borderRadius="1px" />
            <Text>implements a requirement</Text>
          </HStack>
          <HStack gap="1.5">
            <Box w="2" h="3" borderRadius="1px" bgImage="repeating-linear-gradient(-45deg, var(--chakra-colors-drift-solid) 0 2px, transparent 2px 4px)" />
            <Text>no requirement explains it</Text>
          </HStack>
        </HStack>
      </HStack>
      <Box as="table" textStyle="monoSm" lineHeight="1.75" css={{ borderCollapse: 'collapse' }} w="full">
        <tbody>
          {lines.map((l, i) => {
            const own = owners[i]
            const starts = own.filter((id) => !owners[i - 1]?.includes(id))
            const unexplained = !own.length && isMeaningfulLine(l)
            const isLit = !!lit && own.includes(lit)
            return (
              <Box
                as="tr"
                key={i}
                ref={i + 1 === target ? targetRow : undefined}
                bg={isLit || i + 1 === line ? 'bg.selected' : undefined}
                boxShadow={i + 1 === line ? 'inset 2px 0 0 var(--chakra-colors-brand-solid)' : undefined}
                onMouseEnter={() => own.length && setHover(own[0])}
                onMouseLeave={() => setHover(null)}
              >
                <Box as="td" w="11" pl="3" pr="2" textAlign="right" color="fg.subtle" opacity={0.6} userSelect="none">
                  {i + 1}
                </Box>
                <Box as="td" w="3" pr="2">
                  <HStack gap="0.5" h="1lh">
                    {own.map((id) => (
                      <Box
                        key={id}
                        w="3px"
                        h="full"
                        colorPalette={color(id)}
                        bg="colorPalette.solid"
                        opacity={!lit || lit === id ? 1 : 0.3}
                      />
                    ))}
                    {unexplained && (
                      <Box
                        w="3px"
                        h="full"
                        bgImage="repeating-linear-gradient(-45deg, var(--chakra-colors-drift-solid) 0 2px, transparent 2px 4px)"
                      />
                    )}
                  </HStack>
                </Box>
                <Box as="td" pr="4" whiteSpace="pre" color={own.length ? 'fg' : 'fg.muted'}>
                  {l || ' '}
                </Box>
                <Box as="td" w="1" pr="3" whiteSpace="nowrap" textAlign="right">
                  <HStack gap="1" justify="flex-end">
                    {starts.map((id) => {
                      const r = view.requirements.find((x) => x.id === id)!
                      return (
                        <Tooltip key={id} openDelay={150} content={<ReqText text={r.text} fontSize="xs" maxW="18rem" />}>
                          <Box
                            as="button"
                            onClick={() => open(id)}
                            colorPalette={color(id)}
                            fontSize="2xs"
                            px="1.5"
                            borderRadius="l1"
                            bg="colorPalette.subtle"
                            color="colorPalette.fg"
                            borderWidth="1px"
                            borderColor={lit === id ? 'colorPalette.solid' : 'colorPalette.muted'}
                          >
                            {id}
                          </Box>
                        </Tooltip>
                      )
                    })}
                  </HStack>
                </Box>
              </Box>
            )
          })}
        </tbody>
      </Box>
    </Box>
  )
}
