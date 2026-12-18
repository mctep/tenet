import { HStack } from '@chakra-ui/react'
import { List, Network } from 'lucide-react'

/** List or map: the same requirements, to read one by one or to see what relies on what. */
export function ViewSwitch({ list, onChange }: { list: boolean; onChange: (list: boolean) => void }) {
  const item = (on: boolean, icon: React.ReactNode, label: string) => (
    <HStack
      as="button"
      role="radio"
      aria-checked={on === list}
      gap="1.5"
      px="2.5"
      h="7"
      borderRadius="l1"
      fontSize="xs"
      color={on === list ? 'fg' : 'fg.muted'}
      bg={on === list ? 'bg.panel' : undefined}
      boxShadow={on === list ? 'panel' : undefined}
      _hover={{ color: 'fg' }}
      onClick={() => onChange(on)}
    >
      {icon}
      {label}
    </HStack>
  )
  return (
    <HStack gap="0" p="0.5" borderRadius="l2" bg="bg.muted" role="radiogroup" aria-label="View">
      {item(true, <List size={13} />, 'List')}
      {item(false, <Network size={13} />, 'Map')}
    </HStack>
  )
}
