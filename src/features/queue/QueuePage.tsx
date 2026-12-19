import { Box, Button, Flex, HStack, Stack, Text, Textarea } from '@chakra-ui/react'
import {
  AlertTriangle,
  ArrowRight,
  CircleDashed,
  CornerDownRight,
  FlaskConicalOff,
  GitPullRequestCreate,
  Map as MapIcon,
  Pencil,
  Swords,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { toaster } from '../../components/ui/toaster'
import { needsLabel } from '../../domain/labels'
import { asChange, effective, latest, notesFor } from '../../domain/merge'
import { changeFootprint } from '../../domain/model'
import type { Proposal } from '../../domain/types'
import { moduleById, PROJECT } from '../../mocks/project'
import { ASKS, CONFLICTS } from '../../mocks/queue'
import { useOpenPrs, useQueue, useWorkspace } from '../../store/workspace'
import { SentenceDiff } from '../../ui/Diff'
import { ago } from '../../ui/format'
import { IntentHeader, IntentText } from '../../ui/Intent'
import { KindTag, SourceLine, Tick } from '../../ui/Proposal'
import { CheckTag, DiffCounts, Eyebrow, ReqId, ReqText } from '../../ui/primitives'
import { ConflictCard } from './ConflictCard'

type Queue = ReturnType<typeof useQueue>

/**
 * The next merge, assembled from requirements, before any code exists.
 * Everything that waits is checked against main as it is today: conflicts, what it relies on, what relies on it.
 * A person picks what goes next; code is written only for that, in a pull request.
 */
export function QueuePage() {
  const q = useQueue()
  const location = useLocation()
  const requirements = useWorkspace((s) => s.requirements)

  useEffect(() => {
    if (!location.hash) return
    const el = document.getElementById(location.hash.slice(1))
    el?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    el?.focus({ preventScroll: true })
  }, [location.hash])

  const asks = ASKS.map((a) => ({ ask: a, items: q.all.filter((p) => p.origin === a.sessionId) })).filter(
    (g) => g.items.length,
  )
  const edits = q.all.filter((p) => p.origin === 'edit')
  const findings = q.all.filter((p) => p.origin === 'finding')
  const drift = [...new Set(findings.filter((p) => p.kind === 'fix').map((p) => p.reqId))]
  const inferred = findings.filter((p) => p.kind === 'confirm')
  const untested = findings.filter((p) => p.kind === 'test')
  const fromAsks = asks.reduce((n, g) => n + g.items.length, 0)

  return (
    <Flex direction={{ base: 'column', lg: 'row' }} minH="inherit">
      <Box flex="1" minW="0">
        <Box px={{ base: '4', md: '8' }} pt="6" pb="5" borderBottomWidth="1px" borderColor="border">
          <Eyebrow mb="2">
            {PROJECT.repo} · waiting for {PROJECT.main}
          </Eyebrow>
          <Text as="h1" textStyle="h1">
            Inbox
          </Text>
          <Text color="fg.muted" textStyle="body" mt="1" maxW="46rem">
            New requirements and changes to old ones, from what people asked agents for, from your edits and
            from problems found in main’s code — all checked against main as it is today. Pick what goes into
            the next pull request; agents write code only for what you pick. The rest keeps waiting here.
          </Text>
          <Text fontSize="sm" color="fg.subtle" mt="3">
            {fromAsks} from {asks.length} session{asks.length === 1 ? '' : 's'} ·{' '}
            {drift.length + inferred.length + untested.length} found in main’s code
            {edits.length ? ` · ${edits.length} your edit${edits.length === 1 ? '' : 's'}` : ''}
          </Text>
        </Box>

        <Box px={{ base: '4', md: '8' }} py="6" maxW="60rem">
          {asks.map(({ ask, items }) => (
            <AskGroup key={ask.sessionId} ask={ask} items={items} q={q} />
          ))}

          {edits.length > 0 && (
            <Group
              title="Your edits on main"
              hint="Wording you changed by hand. Code catches up in the pull request."
            >
              <Stack gap="0" layerStyle="card" overflow="hidden">
                {edits.map((p) => (
                  <ProposalRow key={p.id} p={p} q={q} />
                ))}
              </Stack>
            </Group>
          )}

          {(drift.length > 0 || inferred.length > 0 || untested.length > 0) && (
            <Group
              title="Found in main’s code"
              hint="Where the code and the requirements don’t meet: they disagree, the code follows a rule nobody chose, or no test proves it does what people decided. Each is settled by a change you can pick."
            >
              <Stack gap="3">
                {drift.map((id) => (
                  <DriftFinding key={id} reqId={id} q={q} />
                ))}
                {inferred.length > 0 && (
                  <FindingList
                    icon={<CircleDashed size={14} />}
                    color="inferred.fg"
                    title="Read from main’s code by an agent, nobody confirmed"
                    hint="confirming adds a test, code stays"
                    items={inferred}
                    q={q}
                  />
                )}
                {untested.length > 0 && (
                  <FindingList
                    icon={<FlaskConicalOff size={14} />}
                    color="untested.fg"
                    title="Decided by people, no test proves the code does it"
                    hint="an agent writes a test, code stays"
                    items={untested}
                    q={q}
                  />
                )}
              </Stack>
            </Group>
          )}

          {!q.all.length && (
            <Text color="fg.muted" py="10" textAlign="center">
              Nothing waits. Every requirement on main is decided and the code does what it says.
            </Text>
          )}
          <InPullRequests />
          <Box h="4" />
          <Text fontSize="xs" color="fg.subtle">
            {requirements.length} requirements on main.
          </Text>
        </Box>
      </Box>

      <Box
        as="aside"
        w={{ lg: '20rem', xl: '22rem' }}
        flexShrink={0}
        borderLeftWidth={{ lg: '1px' }}
        borderTopWidth={{ base: '1px', lg: 0 }}
        borderColor="border"
        bg="bg.subtle"
      >
        <Box position={{ lg: 'sticky' }} top="0" p="6" maxH={{ lg: '100dvh' }} overflowY={{ lg: 'auto' }}>
          <NextPanel q={q} />
        </Box>
      </Box>
    </Flex>
  )
}

function Group({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <Box mb="10">
      <Text as="h2" textStyle="h2">
        {title}
      </Text>
      <Text fontSize="sm" color="fg.muted" mt="1" mb="4" maxW="44rem">
        {hint}
      </Text>
      {children}
    </Box>
  )
}

/** Findings of one kind, each settled by a single pick. */
function FindingList({
  icon,
  color,
  title,
  hint,
  items,
  q,
}: {
  icon: React.ReactNode
  color: string
  title: string
  hint: string
  items: Proposal[]
  q: Queue
}) {
  return (
    <Box layerStyle="card" overflow="hidden">
      <HStack px="4" py="2.5" gap="2" bg="bg.subtle" borderBottomWidth="1px" borderColor="border">
        <Box color={color}>{icon}</Box>
        <Text fontSize="sm" fontWeight="500">
          {title}
        </Text>
        <Text fontSize="xs" color="fg.subtle">
          · {hint}
        </Text>
      </HStack>
      {items.map((p) => (
        <ProposalRow key={p.id} p={p} q={q} compact />
      ))}
    </Box>
  )
}

/** One session: what a person asked for, and the requirements the agent made of it. */
function AskGroup({ ask, items, q }: { ask: (typeof ASKS)[number]; items: Proposal[]; q: Queue }) {
  const pick = useWorkspace((s) => s.pick)
  const included = new Set(q.included.map((p) => p.id))
  const all = items.every((p) => included.has(p.id))
  const some = items.some((p) => included.has(p.id))
  const [active, setActive] = useState<string | null>(null)
  return (
    <Box mb="10">
      <HStack gap="3" align="flex-start" mb="3">
        <Box flex="1" minW="0">
          <HStack gap="2" wrap="wrap">
            <Text as="h2" textStyle="h2">
              {ask.title}
            </Text>
          </HStack>
        </Box>
        <Button
          size="xs"
          variant="outline"
          flexShrink={0}
          onClick={() => items.forEach((p) => pick(p.id, !all))}
          aria-label={all ? `Unpick all from ${ask.title}` : `Pick all from ${ask.title}`}
        >
          {all ? 'Unpick all' : some ? 'Pick the rest' : `Pick all ${items.length}`}
        </Button>
      </HStack>
      <Box layerStyle="card" overflow="hidden">
        <Box px="4" pt="3.5" pb="4" bg="bg.subtle" borderBottomWidth="1px" borderColor="border">
          <IntentHeader ask={ask} />
          <IntentText
            ask={ask}
            parts={items.flatMap((p) =>
              p.source.kind === 'stated' ? [{ reqId: p.reqId, quote: p.source.quote }] : [],
            )}
            active={active}
            onActive={setActive}
            faded={new Set(items.filter((p) => !included.has(p.id)).map((p) => p.reqId))}
            onPick={(reqId) => {
              const p = items.find((x) => x.reqId === reqId)
              if (p)
                document.getElementById(`p-${p.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
            }}
          />
        </Box>
        <Stack gap="0">
          {items.map((p) => (
            <ProposalRow key={p.id} p={p} q={q} inIntent active={active === p.reqId} onActive={setActive} />
          ))}
        </Stack>
      </Box>
    </Box>
  )
}

/** One waiting requirement change: pick it, reword it, see how it sits against main. */
function ProposalRow({
  p,
  q,
  compact,
  inIntent,
  active,
  onActive,
}: {
  p: Proposal
  q: Queue
  compact?: boolean
  /** Shown under its intent: the quote is marked there, not repeated here. */
  inIntent?: boolean
  active?: boolean
  onActive?: (reqId: string | null) => void
}) {
  const requirements = useWorkspace((s) => s.requirements)
  const pick = useWorkspace((s) => s.pick)
  const setWording = useWorkspace((s) => s.setWording)
  const isIncluded = q.included.some((x) => x.id === p.id)
  const picked = q.decisions.picked.includes(p.id)
  const neededBy = isIncluded ? q.neededBy[p.id] : undefined
  const locked = isIncluded && !picked && !!neededBy
  const eff = effective(p, q.decisions, CONFLICTS)
  const notes = notesFor(p, q.all, requirements, CONFLICTS)
  const conflict = notes.find((n) => n.kind === 'conflict')?.conflict
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(eff.after)
  const reworded = eff.after !== p.after
  const canEdit = p.kind === 'added' || p.kind === 'modified'
  /** A finding to confirm: the PR that brought its description onto main. Findings come from different ones. */
  const onMain = p.kind === 'confirm' ? requirements.find((r) => r.id === p.reqId)?.source : undefined
  const describedIn = onMain?.kind === 'inferred' ? onMain.describedIn : undefined

  return (
    <Box
      id={`p-${p.id}`}
      borderTopWidth="1px"
      borderColor="border"
      _first={{ borderTopWidth: 0 }}
      scrollMarginTop="4"
      onMouseEnter={onActive ? () => onActive(p.reqId) : undefined}
      onMouseLeave={onActive ? () => onActive(null) : undefined}
      boxShadow={active ? 'inset 2px 0 0 var(--chakra-colors-modified-solid)' : undefined}
    >
      <HStack
        px="4"
        py={compact ? '2.5' : '3.5'}
        gap="3"
        align="flex-start"
        bg={isIncluded ? 'bg.selected' : undefined}
        borderStyle={p.source.kind === 'inferred' ? 'dashed' : undefined}
      >
        <Tick
          checked={isIncluded}
          locked={locked}
          onChange={() => pick(p.id, !picked)}
          label={`${isIncluded ? 'Leave out' : 'Pick'} ${p.reqId}`}
        />
        <Box flex="1" minW="0">
          <HStack gap="2" wrap="wrap" mb="1">
            {!compact && <KindTag kind={p.kind} />}
            <ReqId id={p.reqId} />
            <Text fontSize="xs" color="fg.subtle">
              {moduleById[p.module].name} · {p.section}
              {describedIn && ` · landed in ${describedIn}`}
            </Text>
            <Box flex="1" />
            <Text
              fontSize="2xs"
              fontFamily="mono"
              color="fg.subtle"
              textTransform="uppercase"
              letterSpacing="caps"
            >
              {needsLabel(p)}
            </Text>
          </HStack>

          {editing ? (
            <Box mt="1">
              <Textarea
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                autoresize
                textStyle="requirement"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save()
                  if (e.key === 'Escape') {
                    e.stopPropagation()
                    setEditing(false)
                  }
                }}
              />
              <HStack mt="2" gap="2">
                <Button size="xs" onClick={save} disabled={!draft.trim()}>
                  Save wording
                </Button>
                <Button size="xs" variant="ghost" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
                <Text fontSize="xs" color="fg.subtle">
                  ⌘↵ to save. No code yet, so rewording costs nothing.
                </Text>
              </HStack>
            </Box>
          ) : (
            <HStack align="flex-start" gap="1">
              <Box textStyle="requirement" flex="1">
                {p.before && p.before !== eff.after ? (
                  <SentenceDiff before={p.before} after={eff.after} />
                ) : reworded ? (
                  <SentenceDiff before={p.after} after={eff.after} />
                ) : (
                  <ReqText text={eff.after} as="span" />
                )}
              </Box>
              {canEdit && (
                <Button
                  size="2xs"
                  variant="ghost"
                  aria-label={`Edit wording of ${p.reqId}`}
                  onClick={() => (setDraft(eff.after), setEditing(true))}
                  color="fg.subtle"
                >
                  <Pencil size={12} />
                </Button>
              )}
            </HStack>
          )}
          {reworded && !editing && (
            <HStack gap="2" fontSize="xs" color="fg.subtle" mt="1">
              <Text>
                {q.decisions.wording[p.id] !== undefined
                  ? 'Reworded by you.'
                  : `Reworded to resolve ${conflict?.id}.`}
              </Text>
              {q.decisions.wording[p.id] !== undefined && (
                <Button
                  size="2xs"
                  variant="plain"
                  px="0"
                  h="auto"
                  color="fg.subtle"
                  textDecoration="underline"
                  onClick={() => setWording(p.id, null)}
                >
                  Undo
                </Button>
              )}
            </HStack>
          )}

          {!compact && !(inIntent && p.source.kind === 'stated') && (
            <Box mt="2.5">
              <SourceLine source={p.source} />
            </Box>
          )}

          <Stack gap="1" mt={notes.length || neededBy ? '2.5' : 0} fontSize="xs">
            {neededBy && (
              <HStack gap="1.5" color="fg.muted" align="baseline">
                <CornerDownRight size={12} />
                <Text>
                  Comes along: {neededBy.join(', ')} {neededBy.length === 1 ? 'relies' : 'rely'} on it.
                </Text>
              </HStack>
            )}
            {notes.map((n, i) =>
              n.kind === 'conflict' ? (
                !isIncluded && (
                  <HStack key={i} gap="1.5" color="conflict.fg" align="baseline">
                    <Swords size={12} />
                    <Text>
                      Contradicts <ReqId id={n.conflict.theirs} />, which landed on main{' '}
                      {ago(n.conflict.landedAt)}. Pick it to resolve.
                    </Text>
                  </HStack>
                )
              ) : n.kind === 'relies-on-inferred' ? (
                <ReliesOnInferred key={i} reqId={n.reqId} proposalId={n.proposalId} q={q} />
              ) : (
                <HStack key={i} gap="1.5" color="fg.subtle" align="baseline" wrap="wrap">
                  <Text>Relied on by</Text>
                  {n.by.map((id) => (
                    <ReqId key={id} id={id} />
                  ))}
                  <Text>— they will be checked against the new wording.</Text>
                </HStack>
              ),
            )}
          </Stack>
        </Box>
      </HStack>
      {conflict && isIncluded && (
        <Box px="4" pb="4" pt="1" bg="bg.selected">
          <ConflictCard conflict={conflict} ours={p} />
        </Box>
      )}
    </Box>
  )

  function save() {
    const text = draft.trim()
    setWording(p.id, text === p.after ? null : text)
    setEditing(false)
  }
}

function ReliesOnInferred({ reqId, proposalId, q }: { reqId: string; proposalId?: string; q: Queue }) {
  const pick = useWorkspace((s) => s.pick)
  const taken = proposalId && q.included.some((p) => p.id === proposalId)
  return (
    <HStack gap="1.5" color="inferred.fg" align="baseline">
      <Box flexShrink={0}>
        <CircleDashed size={12} />
      </Box>
      <HStack gap="1.5" align="baseline" wrap="wrap">
        <Text>
          Relies on <ReqId id={reqId} />, which an agent inferred and nobody confirmed.
        </Text>
        {proposalId &&
          (taken ? (
            <Text color="fg.subtle">Its confirmation goes in this merge.</Text>
          ) : (
            <Button size="2xs" variant="outline" onClick={() => pick(proposalId, true)}>
              Confirm {reqId} in the same pull request
            </Button>
          ))}
      </HStack>
    </HStack>
  )
}

/** Drift: the code and the requirement disagree. Two ways to settle it; pick at most one. */
function DriftFinding({ reqId, q }: { reqId: string; q: Queue }) {
  const req = useWorkspace((s) => s.requirements.find((r) => r.id === reqId))
  const pick = useWorkspace((s) => s.pick)
  if (!req) return null
  const options = q.all.filter((p) => p.reqId === reqId && p.origin === 'finding')
  return (
    <Box layerStyle="card" overflow="hidden" id={`p-drift-${reqId}`}>
      <HStack
        px="4"
        py="3"
        gap="2.5"
        align="flex-start"
        bg="drift.subtle"
        borderBottomWidth="1px"
        borderColor="drift.muted"
      >
        <Box color="drift.fg" mt="0.5">
          <AlertTriangle size={14} />
        </Box>
        <Box flex="1" minW="0">
          <HStack gap="2" wrap="wrap">
            <ReqId id={req.id} />
            <Text fontSize="xs" color="fg.subtle">
              {moduleById[req.module].name} · {req.section}
            </Text>
            <CheckTag check={req.check} />
          </HStack>
          <ReqText text={req.text} textStyle="requirement" mt="1" />
          {req.driftNote && <ReqText text={req.driftNote} fontSize="sm" color="fg.muted" mt="1" />}
        </Box>
      </HStack>
      <Stack gap="0" role="radiogroup" aria-label={`Settle ${req.id}`}>
        {options.map((p) => {
          const on = q.included.some((x) => x.id === p.id)
          return (
            <HStack
              key={p.id}
              px="4"
              py="3"
              gap="3"
              align="flex-start"
              bg={on ? 'bg.selected' : undefined}
              borderTopWidth="1px"
              borderColor="border"
              _first={{ borderTopWidth: 0 }}
            >
              <Tick
                checked={on}
                onChange={() => pick(p.id, !on)}
                label={p.kind === 'fix' ? `Fix the code for ${reqId}` : `Reword ${reqId}`}
              />
              <Box flex="1">
                <Text fontSize="sm" fontWeight="500">
                  {p.kind === 'fix'
                    ? 'The requirement is right — bring the code back'
                    : 'The code is right — reword the requirement'}
                </Text>
                <Text fontSize="sm" color="fg.muted" mt="0.5">
                  {p.kind === 'fix' ? (
                    'Wording stays. An agent changes the code and its failing test should pass.'
                  ) : (
                    <SentenceDiff before={req.text} after={p.after} />
                  )}
                </Text>
              </Box>
              <Text
                fontSize="2xs"
                fontFamily="mono"
                color="fg.subtle"
                textTransform="uppercase"
                letterSpacing="caps"
              >
                {needsLabel(p)}
              </Text>
            </HStack>
          )
        })}
      </Stack>
    </Box>
  )
}

/** What open pull requests already carry: not in the queue any more. */
function InPullRequests() {
  const prs = useOpenPrs()
  if (!prs.length) return null
  return (
    <Box mt="2" mb="6">
      <Eyebrow mb="3">already in a pull request</Eyebrow>
      <Stack gap="2">
        {prs.map((pr) => {
          const rev = latest(pr)
          return (
            <HStack
              key={pr.id}
              asChild
              layerStyle="card"
              px="4"
              py="3"
              gap="3"
              _hover={{ borderColor: 'border.emphasized' }}
            >
              <Link to={`/pr/${pr.id}`}>
                <Text fontFamily="mono" fontSize="sm" color="fg.subtle">
                  {pr.id}
                </Text>
                <Text fontSize="sm" fontWeight="500" flex="1" truncate>
                  {pr.title}
                </Text>
                <Text fontSize="xs" color="fg.subtle">
                  {pr.proposals.length} requirement changes ·{' '}
                  {rev.phase === 'ready' ? 'waiting for review' : 'agents at work'}
                </Text>
                <ArrowRight size={12} />
              </Link>
            </HStack>
          )
        })}
      </Stack>
    </Box>
  )
}

/** Right rail: what the next PR will carry, what stands in the way, and the button. */
function NextPanel({ q }: { q: Queue }) {
  const createPr = useWorkspace((s) => s.createPr)
  const navigate = useNavigate()
  const change = asChange('next', 'Picked requests', '', q.next, undefined, q.open)
  const fp = changeFootprint(change)
  const withCode = q.next.filter((p) => p.needsCode).length
  const testsOnly = q.next.filter((p) => !p.needsCode && p.needsTest).length
  const wordingOnly = q.next.length - withCode - testsOnly
  const writes = [
    withCode && `code for ${withCode}`,
    testsOnly && `tests for ${testsOnly}`,
    wordingOnly && `wording only for ${wordingOnly}`,
  ].filter(Boolean)
  const ready = q.next.length > 0 && q.open.length === 0

  const create = () => {
    const id = createPr()
    if (!id) return
    toaster.create({
      title: `${id} opened`,
      description: 'Agents are at work on the picked requirements.',
    })
    navigate(`/pr/${id}`)
  }

  return (
    <Stack gap="6">
      <Box>
        <Eyebrow mb="3">next pull request</Eyebrow>
        {q.next.length ? (
          <>
            <Text fontSize="sm">
              <Text as="span" fontWeight="600">
                {q.next.length} requirement change{q.next.length === 1 ? '' : 's'}
              </Text>
              <Text as="span" color="fg.muted">
                {' '}
                · {writes.join(', ')}
              </Text>
            </Text>
            <Stack gap="0.5" mt="3">
              {[...fp.entries()].map(([m, f]) => (
                <HStack
                  key={m}
                  asChild
                  justify="space-between"
                  px="2.5"
                  py="1.5"
                  mx="-2.5"
                  borderRadius="l2"
                  _hover={{ bg: 'bg.muted' }}
                >
                  <Link to={`/m/${m}?on=next`}>
                    <Text fontSize="sm">{moduleById[m].name}</Text>
                    <HStack gap="2">
                      {f.conflicts > 0 && (
                        <HStack gap="1" color="conflict.fg" fontSize="xs">
                          <Swords size={12} />
                          <Text>{f.conflicts}</Text>
                        </HStack>
                      )}
                      <DiffCounts {...f} />
                    </HStack>
                  </Link>
                </HStack>
              ))}
            </Stack>
          </>
        ) : (
          <Text fontSize="sm" color="fg.muted">
            Nothing picked yet. Tick the requirement changes that should reach main next.
          </Text>
        )}
      </Box>

      {q.open.length > 0 && (
        <Stack gap="1">
          <Text fontSize="xs" color="fg.subtle" mb="1">
            Before agents can write code
          </Text>
          {q.open.map((c) => (
            <HStack
              key={c.id}
              as="button"
              gap="2"
              textAlign="left"
              px="2"
              py="1.5"
              mx="-2"
              borderRadius="l2"
              fontSize="sm"
              color="fg.muted"
              _hover={{ bg: 'bg.muted', color: 'fg' }}
              onClick={() => {
                const el = document.getElementById(`conflict-${c.id}`)
                el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
                el?.focus({ preventScroll: true })
              }}
            >
              <Box boxSize="1.5" borderRadius="full" bg="conflict.solid" flexShrink={0} />
              <Text>
                Resolve: {c.ours} contradicts {c.theirs} on main
              </Text>
            </HStack>
          ))}
        </Stack>
      )}

      <Box>
        <Button w="full" size="sm" disabled={!ready} onClick={create}>
          <GitPullRequestCreate size={14} /> Create pull request
        </Button>
        <Text fontSize="xs" color="fg.subtle" mt="3" lineHeight="1.5">
          Agents write the code and tests for these requirements and run every check. You review the result
          and either merge it or change the requirements — each change is a new revision.
        </Text>
        {q.next.length > 0 && (
          <Button size="xs" variant="ghost" mt="2" ml="-2.5" asChild color="fg.muted">
            <Link to="/?on=next&view=map">
              <MapIcon size={12} /> See it on the map
            </Link>
          </Button>
        )}
      </Box>
    </Stack>
  )
}
