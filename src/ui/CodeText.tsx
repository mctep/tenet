import { Code, Text, type TextProps } from '@chakra-ui/react'
import { Fragment } from 'react'
import { Link } from 'react-router'
import { fileByPath } from '../mocks/code'
import { useBranchLink } from './primitives'

/** `symbol` in src/path/file.ts, or either of them alone. */
const MENTION = /(?:`([^`]+)`( in )?)?(src\/[\w/]+\.tsx?)|`([^`]+)`/g

/** The chip is a box of its own, so the link's underline and hover colour have to be passed into it. */
const LINKED = {
  color: 'inherit',
  textDecoration: 'inherit',
  textUnderlineOffset: 'inherit',
} as const

/**
 * Prose that mentions code: a file path links to the file, and the `symbol` in “`symbol` in path” to its line there.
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
    const href = (extra: Record<string, string> = {}) =>
      file && link(`/m/${file.module}`, { view: 'code', file: path, ...(req && { req }), ...extra })
    const name = symbol ?? alone
    if (name)
      parts.push(
        <CodeLink to={line ? href({ line: String(line) }) : undefined} title={`Open ${path}, line ${line}`}>
          <Code
            size="sm"
            variant="surface"
            colorPalette="gray"
            fontSize="0.88em"
            px="1"
            py="0"
            {...(line && LINKED)}
          >
            {name}
          </Code>
        </CodeLink>,
      )
    parts.push(between)
    if (path)
      parts.push(
        <CodeLink to={href()} title={`Open ${path}`}>
          {path}
        </CodeLink>,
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

/** Plain text when there is nothing to open. */
function CodeLink({ to, title, children }: { to?: string; title: string; children: React.ReactNode }) {
  if (!to) return <>{children}</>
  return (
    <Text
      asChild
      color="fg"
      textDecoration="underline"
      textDecorationColor="border.emphasized"
      textUnderlineOffset="3px"
      _hover={{ color: 'brand.fg', textDecorationColor: 'currentColor' }}
    >
      <Link to={to} title={title} onClick={(e) => e.stopPropagation()}>
        {children}
      </Link>
    </Text>
  )
}
