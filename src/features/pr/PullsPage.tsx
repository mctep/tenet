import { Box, Button, HStack, Stack, Text } from '@chakra-ui/react'
import { CircleCheck, CircleX, GitMerge, GitPullRequest } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { latest } from '../../domain/merge'
import type { PullRequest } from '../../domain/types'
import { DESCRIBE_PRS, PROJECT } from '../../mocks/project'
import { useWorkspace } from '../../store/workspace'
import { ago } from '../../ui/format'
import { Eyebrow } from '../../ui/primitives'
import { PrStatus } from '../../ui/PrStatus'

/**
 * Pull requests, as on a code host: open ones wait for a person's decision, merged ones are how main got
 * to be what it is. Each was made from picked requests; agents wrote its code.
 */
export function PullsPage() {
  const prs = useWorkspace((s) => s.prs)
  const [params, setParams] = useSearchParams()
  const state = params.get('state') === 'merged' ? 'merged' : 'open'
  const open = prs.filter((p) => p.status === 'open').toReversed()
  const merged = prs.filter((p) => p.status === 'merged').toReversed()
  const mergedCount = merged.length + DESCRIBE_PRS.length

  return (
    <Box px={{ base: '4', md: '8' }} py="6" maxW="64rem">
      <Eyebrow mb="2">
        {PROJECT.repo} · into {PROJECT.main}
      </Eyebrow>
      <Text as="h1" textStyle="h1">
        Pull requests
      </Text>
      <Text color="fg.muted" textStyle="body" mt="1" maxW="44rem">
        Each one is made from requests you picked. Agents write the code and run the checks; you merge it or
        change its requirements.
      </Text>

      <Box layerStyle="card" overflow="hidden" mt="6">
        <HStack
          px="4"
          py="2.5"
          gap="4"
          bg="bg.subtle"
          borderBottomWidth="1px"
          borderColor="border"
          role="tablist"
        >
          {(
            [
              ['open', <GitPullRequest key="o" size={14} />, `${open.length} Open`],
              ['merged', <GitMerge key="m" size={14} />, `${mergedCount} Merged`],
            ] as const
          ).map(([id, icon, label]) => (
            <HStack
              key={id}
              as="button"
              role="tab"
              aria-selected={state === id}
              gap="1.5"
              fontSize="sm"
              color={state === id ? 'fg' : 'fg.muted'}
              fontWeight={state === id ? '600' : '400'}
              _hover={{ color: 'fg' }}
              onClick={() => setParams(id === 'open' ? {} : { state: id })}
            >
              {icon}
              <Text>{label}</Text>
            </HStack>
          ))}
        </HStack>

        {state === 'open' ? (
          open.length ? (
            <Stack gap="0">
              {open.map((pr) => (
                <PrRow key={pr.id} pr={pr} />
              ))}
            </Stack>
          ) : (
            <Box px="4" py="10" textAlign="center">
              <Text fontWeight="600">No open pull requests</Text>
              <Text fontSize="sm" color="fg.muted" mt="1">
                Pick requests and create one: agents write the code for what you picked.
              </Text>
              <Button size="sm" mt="4" asChild>
                <Link to="/inbox">Go to Inbox</Link>
              </Button>
            </Box>
          )
        ) : (
          <Stack gap="0">
            {merged.map((pr) => (
              <PrRow key={pr.id} pr={pr} />
            ))}
            {DESCRIBE_PRS.map((pr) => (
              <Row
                key={pr.id}
                icon={<GitMerge size={16} />}
                iconColor="modified.fg"
                title={pr.title}
                meta={`${pr.id} by ${pr.agent} merged ${ago(pr.at)} by ${pr.mergedBy} · described code already on main, no code changed`}
              />
            ))}
          </Stack>
        )}
      </Box>
    </Box>
  )
}

function PrRow({ pr }: { pr: PullRequest }) {
  const rev = latest(pr)
  const checks = rev.result.checks
  const passed = checks.filter((c) => c.status !== 'fail').length
  const failed = checks.length - passed
  const isOpen = pr.status === 'open'
  return (
    <Row
      to={isOpen ? `/pr/${pr.id}` : undefined}
      icon={isOpen ? <GitPullRequest size={16} /> : <GitMerge size={16} />}
      iconColor={isOpen ? 'verified.fg' : 'modified.fg'}
      title={pr.title}
      badge={isOpen ? <PrStatus pr={pr} /> : undefined}
      meta={`${pr.id} ${isOpen ? 'opened' : 'merged'} ${ago(pr.createdAt)} by ${pr.createdBy} · revision ${rev.n} · ${pr.proposals.length} requirement changes`}
      right={
        isOpen && rev.phase === 'ready' ? (
          <HStack
            gap="1"
            fontSize="xs"
            color={failed ? 'conflict.fg' : 'verified.fg'}
            title={`${passed} of ${checks.length} checks passed`}
          >
            {failed ? <CircleX size={13} /> : <CircleCheck size={13} />}
            <Text fontFamily="mono">
              {passed}/{checks.length}
            </Text>
          </HStack>
        ) : undefined
      }
    />
  )
}

function Row({
  to,
  icon,
  iconColor,
  title,
  badge,
  meta,
  right,
}: {
  to?: string
  icon: React.ReactNode
  iconColor: string
  title: string
  badge?: React.ReactNode
  meta: string
  right?: React.ReactNode
}) {
  return (
    <HStack
      px="4"
      py="3"
      gap="3"
      align="flex-start"
      borderTopWidth="1px"
      borderColor="border"
      _first={{ borderTopWidth: 0 }}
      _hover={to ? { bg: 'bg.subtle' } : undefined}
    >
      <Box color={iconColor} mt="0.5">
        {icon}
      </Box>
      <Box flex="1" minW="0">
        <HStack gap="2" wrap="wrap">
          {to ? (
            <Text asChild fontWeight="600" _hover={{ color: 'brand.fg' }}>
              <Link to={to}>{title}</Link>
            </Text>
          ) : (
            <Text fontWeight="600">{title}</Text>
          )}
          {badge}
        </HStack>
        <Text fontSize="xs" color="fg.subtle" mt="0.5">
          {meta}
        </Text>
      </Box>
      {right}
    </HStack>
  )
}
