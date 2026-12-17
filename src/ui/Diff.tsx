import { Box, chakra, HStack, Text } from '@chakra-ui/react'
import { wordDiff } from '../domain/text'
import type { Hunk } from '../domain/types'

/** Word-level diff of a requirement sentence: struck-through deletions, highlighted additions. */
export function SentenceDiff({ before, after }: { before?: string; after?: string }) {
  if (!before)
    return (
      <chakra.span bg="added.subtle" color="fg" px="0.5" borderRadius="l1">
        {after}
      </chakra.span>
    )
  if (!after)
    return (
      <chakra.span color="removed.fg" textDecoration="line-through">
        {before}
      </chakra.span>
    )
  return (
    <>
      {wordDiff(before, after).map((t, i) =>
        t.op === 'same' ? (
          <span key={i}>{t.text}</span>
        ) : t.op === 'add' ? (
          <chakra.ins key={i} textDecoration="none" bg="added.muted" color="fg" borderRadius="l1" px="0.5">
            {t.text}
          </chakra.ins>
        ) : (
          <chakra.del
            key={i}
            color="removed.fg"
            bg="removed.subtle"
            borderRadius="l1"
            px="0.5"
            textDecorationThickness="1px"
          >
            {t.text}
          </chakra.del>
        ),
      )}
    </>
  )
}

/** Old and new line numbers for each line of a hunk, from its `@@ -a +b @@` header. */
function lineNumbers(hunk: Hunk): [number | '', number | ''][] {
  let o = Number(/-(\d+)/.exec(hunk.header)?.[1] ?? 1)
  let n = Number(/\+(\d+)/.exec(hunk.header)?.[1] ?? 1)
  return hunk.lines.map((l) => [l.t === '+' ? '' : o++, l.t === '-' ? '' : n++])
}

/** Unified diff of one hunk. */
export function HunkView({ hunk, dim, label }: { hunk: Hunk; dim?: boolean; label?: React.ReactNode }) {
  const numbers = lineNumbers(hunk)
  return (
    <Box layerStyle="code" overflow="hidden" opacity={dim ? 0.55 : 1} transition="opacity 150ms">
      <HStack px="3" py="1.5" borderBottomWidth="1px" borderColor="border" gap="3">
        <Text textStyle="monoSm" color="fg" truncate>
          {hunk.file}
        </Text>
        <Text textStyle="monoSm" color="fg.subtle" truncate flex="1">
          {hunk.header}
        </Text>
        {label}
      </HStack>
      <Box overflowX="auto">
      <Box as="table" w="full" textStyle="monoSm" lineHeight="1.7" css={{ borderCollapse: 'collapse' }}>
        <tbody>
          {hunk.lines.map((l, i) => {
            const [o, n] = numbers[i]
            const palette = l.t === '+' ? 'added' : l.t === '-' ? 'removed' : undefined
            return (
              <Box as="tr" key={i} bg={palette ? `${palette}.subtle` : undefined}>
                <Box as="td" w="9" px="2" textAlign="right" color="fg.subtle" userSelect="none" opacity={0.7}>
                  {o}
                </Box>
                <Box as="td" w="9" px="2" textAlign="right" color="fg.subtle" userSelect="none" opacity={0.7}>
                  {n}
                </Box>
                <Box as="td" w="4" color={palette ? `${palette}.fg` : 'fg.subtle'} userSelect="none">
                  {l.t === ' ' ? '' : l.t}
                </Box>
                <Box as="td" pr="3" whiteSpace="pre" color={palette ? 'fg' : 'fg.muted'}>
                  {l.s}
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
