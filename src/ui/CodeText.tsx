import { Code, Text, type TextProps } from '@chakra-ui/react'
import { Fragment } from 'react'
import { Link } from 'react-router'
import { fileByPath } from '../mocks/code'
import { useBranchLink } from './primitives'

/** `symbol` in src/path/file.ts, or either of them alone. */
const MENTION = /(?:`([^`]+)`( in )?)?(src\/[\w/]+\.tsx?)|`([^`]+)`/g

/**
 * Prose that mentions code: a file path links to the file, and “`symbol` in path” to the line with the symbol.
 * `req` is kept in the link, so the requirement's own lines are lit there.
 */
export function CodeText({ text, req, ...rest }: { text: string; req?: string } & TextProps) {
  const link = useBranchLink()
  const parts: React.ReactNode[] = []
  let at = 0
  for (const m of text.matchAll(MENTION)) {
    const [whole, symbol, between = '', path, alone] = m
    parts.push(text.slice(at, m.index))
    at = m.index + whole.length
    const file = path ? fileByPath[path] : undefined
    const line = symbol && file ? file.content.split('\n').findIndex((l) => l.includes(symbol)) + 1 : 0
    const to =
      file &&
      link(`/m/${file.module}`, {
        view: 'code',
        file: path,
        ...(req && { req }),
        ...(line && { line: String(line) }),
      })
    const chip = (symbol ?? alone) && (
      <Code size="sm" variant="surface" colorPalette="gray" fontSize="0.88em" px="1" py="0">
        {symbol ?? alone}
      </Code>
    )
    parts.push(
      to ? (
        <Text
          asChild
          color="fg"
          textDecoration="underline"
          textDecorationColor="border.emphasized"
          textUnderlineOffset="3px"
          _hover={{ color: 'brand.fg', textDecorationColor: 'currentColor' }}
        >
          <Link
            to={to}
            title={line ? `Open ${path}, line ${line}` : `Open ${path}`}
            onClick={(e) => e.stopPropagation()}
          >
            {chip}
            {between}
            {path}
          </Link>
        </Text>
      ) : (
        <>
          {chip}
          {between}
          {path}
        </>
      ),
    )
  }
  parts.push(text.slice(at))
  return (
    <Text {...rest}>
      {parts.map((p, i) => (
        <Fragment key={i}>{p}</Fragment>
      ))}
    </Text>
  )
}
