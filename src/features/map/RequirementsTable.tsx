import { Box, HStack, Stack, Text } from '@chakra-ui/react'
import { Link, useNavigate } from 'react-router'
import { groupBySection } from '../../domain/model'
import { MODULES } from '../../mocks/project'
import type { ProjectView } from '../../store/view'
import { CheckTag, Person, ReqId, SourceMark, useBranchLink } from '../../ui/primitives'

/**
 * The same program as the map, as a list: every requirement, by module and section, the way a code host
 * lists files. For reading top to bottom and for scanning states; the map is for seeing how modules lean on each other.
 */
export function RequirementsTable({ view }: { view: ProjectView }) {
  const { requirements, marks, conflicted } = view
  const link = useBranchLink()
  const navigate = useNavigate()
  const modules = [...MODULES].sort((a, b) => a.pos.row - b.pos.row || a.pos.col - b.pos.col)
  return (
    <Stack gap="5">
      {modules.map((m) => {
        const own = requirements.filter((r) => r.module === m.id)
        return (
          <Box key={m.id} layerStyle="card" overflow="hidden">
            <HStack px="4" py="2.5" gap="3" bg="bg.subtle" borderBottomWidth="1px" borderColor="border">
              <Text asChild fontWeight="600" _hover={{ color: 'brand.fg' }}>
                <Link to={link(`/m/${m.id}`)}>{m.name}</Link>
              </Text>
              <Text textStyle="monoSm" color="fg.subtle">
                {m.path}
              </Text>
              <Box flex="1" />
              <Text fontSize="xs" color="fg.subtle">
                {own.length} requirements
              </Text>
              <Person name={m.owner} showName={false} title={`Owner: ${m.owner}`} />
            </HStack>
            {groupBySection(own, m.sections, marks, conflicted).map(({ section, items }) => (
              <Box key={section}>
                <Text px="4" pt="2.5" pb="1" fontSize="2xs" color="fg.subtle" textTransform="uppercase" letterSpacing="caps">
                  {section}
                </Text>
                {items.map((r) => {
                  const mark = conflicted?.has(r.id) ? 'conflict' : marks[r.id]
                  return (
                    <HStack
                      key={r.id}
                      px="4"
                      py="2"
                      gap="3"
                      align="baseline"
                      cursor="pointer"
                      _hover={{ bg: 'bg.subtle' }}
                      onClick={() => navigate(link(`/m/${m.id}`, { req: r.id }))}
                    >
                      <Box w="4.5rem" flexShrink={0}>
                        <ReqId id={r.id} onClick={(e) => e.stopPropagation()} />
                      </Box>
                      <SourceMark kind={r.source.kind} />
                      <Text fontSize="sm" flex="1" minW="0">
                        {r.text}
                      </Text>
                      {mark && (
                        <Text
                          fontSize="2xs"
                          fontFamily="mono"
                          textTransform="uppercase"
                          letterSpacing="caps"
                          color={mark === 'conflict' ? 'conflict.fg' : mark === 'added' ? 'added.fg' : 'modified.fg'}
                        >
                          {mark}
                        </Text>
                      )}
                      <CheckTag check={r.check} />
                    </HStack>
                  )
                })}
              </Box>
            ))}
          </Box>
        )
      })}
    </Stack>
  )
}
