import { HStack, Spinner, Text } from '@chakra-ui/react'
import { canMerge, latest } from '../domain/merge'
import type { PullRequest } from '../domain/types'

/** Where an open pull request stands: agents at work, ready to merge, or waiting for a person. */
export function PrStatus({ pr }: { pr: PullRequest }) {
  const rev = latest(pr)
  if (rev.phase !== 'ready')
    return (
      <HStack gap="1.5" fontSize="xs" color="fg.muted">
        <Spinner size="xs" />
        <Text>{rev.phase === 'writing' ? 'agents writing' : 'checks running'}</Text>
      </HStack>
    )
  return canMerge(pr) ? (
    <Text fontSize="xs" color="verified.fg">
      ready to merge
    </Text>
  ) : (
    <Text fontSize="xs" color="conflict.fg">
      needs a decision
    </Text>
  )
}
