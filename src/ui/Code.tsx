import { Box, HStack, Text } from '@chakra-ui/react'
import { Link } from 'react-router'
import { resolveRef } from '../domain/model'
import type { CodeRef } from '../domain/types'
import { fileByPath } from '../mocks/code'

/** A few lines of a file around a requirement's code, the linked range highlighted. */
export function CodeExcerpt({ codeRef, context = 1, to }: { codeRef: CodeRef; context?: number; to?: string }) {
  const res = resolveRef(codeRef, fileByPath)
  const file = fileByPath[codeRef.file]
  if (!res || !file)
    return (
      <Text fontSize="xs" color="conflict.fg">
        Broken link: {codeRef.file} “{codeRef.anchor}”
      </Text>
    )
  const lines = file.content.split('\n')
  const from = Math.max(1, res.start - context)
  const to_ = Math.min(lines.length, res.end + context)
  return (
    <Box layerStyle="code" overflow="hidden">
      <HStack px="3" py="1.5" borderBottomWidth="1px" borderColor="border" justify="space-between" gap="3">
        {to ? (
          <Text asChild textStyle="monoSm" color="fg.muted" truncate _hover={{ color: 'fg' }}>
            <Link to={to}>{codeRef.file}</Link>
          </Text>
        ) : (
          <Text textStyle="monoSm" color="fg.muted" truncate>
            {codeRef.file}
          </Text>
        )}
        <Text textStyle="monoSm" color="fg.subtle" flexShrink={0}>
          L{res.start}
          {res.end > res.start ? `–${res.end}` : ''}
        </Text>
      </HStack>
      <Box overflowX="auto">
      <Box as="table" w="full" textStyle="monoSm" lineHeight="1.7" css={{ borderCollapse: 'collapse' }}>
        <tbody>
          {lines.slice(from - 1, to_).map((l, i) => {
            const n = from + i
            const inRange = n >= res.start && n <= res.end
            return (
              <Box as="tr" key={n} bg={inRange ? 'bg.selected' : undefined}>
                <Box
                  as="td"
                  w="10"
                  pl="2"
                  pr="3"
                  textAlign="right"
                  color="fg.subtle"
                  userSelect="none"
                  opacity={0.7}
                  borderLeftWidth="2px"
                  borderColor={inRange ? 'brand.solid' : 'transparent'}
                >
                  {n}
                </Box>
                <Box as="td" pr="3" whiteSpace="pre" color={inRange ? 'fg' : 'fg.subtle'}>
                  {l}
                </Box>
              </Box>
            )
          })}
        </tbody>
      </Box>
      </Box>
    </Box>
  )
}
