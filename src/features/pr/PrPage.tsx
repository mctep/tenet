import { Box, Button, Flex, HStack, Spinner, Stack, Text, Textarea } from '@chakra-ui/react'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CircleCheck,
  ChevronDown,
  ChevronRight,
  CircleX,
  GitBranch,
  GitMerge,
  Pencil,
  RotateCcw,
  Trash2,
  TriangleAlert,
  Undo2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { toaster } from '../../components/ui/toaster'
import { canMerge, latest, withDependents } from '../../domain/merge'
import type { CheckRun, FailingTest, Proposal, PullRequest, Revision, UnexplainedHunk } from '../../domain/types'
import { REVEAL_CAPTURE_WORDING } from '../../mocks/agent'
import { ASK_PROPOSALS, ASKS } from '../../mocks/queue'
import { moduleById } from '../../mocks/project'
import { useWorkspace } from '../../store/workspace'
import { HunkView, SentenceDiff } from '../../ui/Diff'
import { IntentHeader, IntentText } from '../../ui/Intent'
import { KindTag, SourceLine } from '../../ui/Proposal'
import { Eyebrow, Person, ReqId, ReqText } from '../../ui/primitives'

/**
 * A pull request made from requirements. Agents write the code, checks run, and a person decides:
 * merge, or change the requirements. Changing them makes a new revision and the agents run again.
 * Code is there to read, grouped by the requirement it implements, but the decision is about requirements.
 */
export function PrPage() {
  const { prId } = useParams()
  const pr = useWorkspace((s) => s.prs.find((p) => p.id === prId))
  const location = useLocation()

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo(0, 0)
      return
    }
    const el = document.getElementById(location.hash.slice(1))
    el?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    el?.focus({ preventScroll: true })
  }, [prId, location.hash])

  if (!pr) return <Navigate to="/pulls" replace />
  if (pr.status === 'merged')
    return (
      <Box p="10" textAlign="center">
        <Text fontWeight="600">{pr.id} is merged.</Text>
        <Button size="sm" mt="3" asChild>
          <Link to="/">Back to requirements</Link>
        </Button>
      </Box>
    )
  return <OpenPr pr={pr} />
}

/** Requirement edits staged in the PR, not committed yet. */
interface Draft {
  wording: Record<string, string>
  drop: string[]
}

function OpenPr({ pr }: { pr: PullRequest }) {
  const rev = latest(pr)
  const [draft, setDraft] = useState<Draft>({ wording: {}, drop: [] })
  const revise = useWorkspace((s) => s.revisePr)
  const merge = useWorkspace((s) => s.mergePr)
  const navigate = useNavigate()
  const busy = rev.phase !== 'ready'
  const staged = Object.keys(draft.wording).length + draft.drop.length
  const mergeable = canMerge(pr) && !staged
  const dropped = new Set(draft.drop.flatMap((d) => withDependents(pr.proposals, d)))

  const commit = () => {
    revise(pr.id, draft)
    setDraft({ wording: {}, drop: [] })
    toaster.create({ title: `${pr.id}: revision ${rev.n + 1}`, description: 'Agents are rewriting the affected code.' })
  }
  const doMerge = () => {
    merge(pr.id)
    toaster.create({
      type: 'success',
      title: `${pr.id} merged into main`,
      description: 'Requirements, with the words they came from, are now main.',
    })
    navigate('/')
  }

  const sources = [...new Set(pr.proposals.map((p) => p.origin))]

  return (
    <Flex direction={{ base: 'column', lg: 'row' }} minH="inherit">
      <Box flex="1" minW="0">
        <Box px={{ base: '4', md: '8' }} pt="6" pb="5" borderBottomWidth="1px" borderColor="border">
          <HStack gap="2" color="fg.subtle" mb="2" wrap="wrap">
            <Eyebrow>{pr.id}</Eyebrow>
            <HStack gap="1" fontFamily="mono" fontSize="xs">
              <GitBranch size={12} />
              <Text>{pr.branch}</Text>
            </HStack>
            <Text fontSize="xs">
              · revision {rev.n} · {new Set(rev.result.hunks.map((h) => h.file)).size} files
            </Text>
          </HStack>
          <Text as="h1" textStyle="h1">
            {pr.title}
          </Text>
          <HStack mt="2" gap="2" fontSize="sm" color="fg.muted" wrap="wrap">
            <Person name={pr.createdBy} />
            <Text>
              picked {pr.proposals.length} requirement changes from{' '}
              {sources.map((s) => (s.startsWith('S-') ? `session ${s}` : s === 'finding' ? 'findings' : s === 'edit' ? 'hand edits' : s === 'conflict' ? 'a conflict resolution' : 'review')).join(', ')}
            </Text>
          </HStack>
          <Pipeline pr={pr} rev={rev} />
        </Box>

        <Box px={{ base: '4', md: '8' }} py="6" maxW="60rem">
          <SectionHeader n={1} title="Requirements and their code">
            What this PR promises, each with the code agents wrote for it. Change a sentence and the agents rewrite its
            code in a new revision. Drop one and it goes back to the queue.
          </SectionHeader>
          <Stack gap="4" id="requirements" scrollMarginTop="4">
            {groupByOrigin(pr.proposals).map((g) => (
              <OriginGroup
                key={g.origin}
                origin={g.origin}
                proposals={g.items}
                row={(p, extra) => (
                  <ReqRow
                    key={p.id}
                    pr={pr}
                    p={p}
                    rev={rev}
                    draft={draft}
                    setDraft={setDraft}
                    dropped={dropped.has(p.reqId)}
                    disabled={busy}
                    {...extra}
                  />
                )}
              />
            ))}
          </Stack>
          {staged > 0 && (
            <HStack
              position="sticky"
              bottom="3"
              mt="3"
              px="4"
              py="3"
              gap="3"
              layerStyle="card"
              boxShadow="pop"
              borderColor="modified.muted"
              wrap="wrap"
            >
              <RotateCcw size={14} />
              <Text fontSize="sm" flex="1">
                {staged} change{staged === 1 ? '' : 's'} to requirements
                {dropped.size > draft.drop.length && (
                  <Text as="span" color="fg.muted">
                    {' '}
                    · dropping also takes {[...dropped].filter((d) => !draft.drop.includes(d)).join(', ')}
                  </Text>
                )}
              </Text>
              <Button size="xs" variant="ghost" onClick={() => setDraft({ wording: {}, drop: [] })}>
                Discard
              </Button>
              <Button size="xs" onClick={commit} disabled={busy || dropped.size >= pr.proposals.length}>
                Commit as revision {rev.n + 1}
              </Button>
            </HStack>
          )}

          <Box h="10" />
          <SectionHeader n={2} title="Checks">
            Run by agents on every revision. A failure blocks the merge; a warning is your call.
          </SectionHeader>
          <Checks pr={pr} rev={rev} />

        </Box>
      </Box>

      <Box
        as="aside"
        w={{ lg: '20rem', xl: '21rem' }}
        flexShrink={0}
        borderLeftWidth={{ lg: '1px' }}
        borderTopWidth={{ base: '1px', lg: 0 }}
        borderColor="border"
        bg="bg.subtle"
      >
        <Box position={{ lg: 'sticky' }} top="0" p="6" maxH={{ lg: '100dvh' }} overflowY={{ lg: 'auto' }}>
          <Eyebrow mb="3">your decision</Eyebrow>
          <DecisionHint pr={pr} rev={rev} staged={staged} />
          <Button w="full" size="sm" mt="4" disabled={!mergeable} onClick={doMerge}>
            <GitMerge size={14} /> Merge into main
          </Button>
          {!staged && (
            <Text fontSize="xs" color="fg.subtle" mt="2.5">
              Not right? Reword or drop a requirement on the left — that makes revision {rev.n + 1}, and the agents
              rewrite only its code.
            </Text>
          )}

          <Eyebrow mt="8" mb="3">
            revisions
          </Eyebrow>
          <Revisions pr={pr} />
          <Button size="xs" variant="ghost" mt="5" ml="-2.5" asChild color="fg.muted">
            <Link to={`/?on=${pr.id}&view=map`}>
              See {pr.id} on the map <ArrowRight size={12} />
            </Link>
          </Button>
        </Box>
      </Box>
    </Flex>
  )
}

function SectionHeader({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <Box mb="4">
      <HStack gap="3" align="baseline">
        <Text fontFamily="mono" color="brand.fg" fontSize="sm">
          {n}
        </Text>
        <Text as="h2" textStyle="h2">
          {title}
        </Text>
      </HStack>
      <Text fontSize="sm" color="fg.muted" mt="1" maxW="44rem" pl="6">
        {children}
      </Text>
    </Box>
  )
}

/** Requirements fixed → agents write code → checks → your decision. */
function Pipeline({ pr, rev }: { pr: PullRequest; rev: Revision }) {
  const writeTotal = Math.max(1, rev.rewritten.length)
  const checkTotal = rev.result.checks.length
  const fails = rev.result.checks.filter((c) => c.status === 'fail').length
  const steps: { label: string; state: 'done' | 'active' | 'todo'; detail?: string }[] = [
    { label: 'Requirements', state: 'done', detail: `revision ${rev.n}` },
    {
      label: pr.proposals.some((p) => p.needsTest) && !pr.proposals.some((p) => p.needsCode) ? 'Agents write tests' : 'Agents write code',
      state: rev.phase === 'writing' ? 'active' : 'done',
      detail: rev.phase === 'writing' ? `${rev.step}/${writeTotal}` : `${rev.rewritten.length} rewritten`,
    },
    {
      label: 'Checks',
      state: rev.phase === 'checking' ? 'active' : rev.phase === 'ready' ? 'done' : 'todo',
      detail: rev.phase === 'checking' ? `${rev.step}/${checkTotal}` : rev.phase === 'ready' ? (fails ? `${fails} failed` : 'all ran') : undefined,
    },
    { label: 'Your decision', state: rev.phase === 'ready' ? 'active' : 'todo' },
  ]
  return (
    <HStack mt="5" gap="0" wrap="wrap" aria-label="Pull request progress">
      {steps.map((s, i) => (
        <HStack key={s.label} gap="0">
          <HStack
            gap="2"
            px="2.5"
            h="7"
            borderRadius="l2"
            fontSize="xs"
            bg={s.state === 'active' ? 'bg.muted' : undefined}
            borderWidth="1px"
            borderColor={s.state === 'active' ? 'border.emphasized' : 'transparent'}
            color={s.state === 'todo' ? 'fg.subtle' : 'fg'}
          >
            {s.state === 'done' ? (
              <Check size={12} color="var(--chakra-colors-verified-fg)" />
            ) : s.state === 'active' && s.label !== 'Your decision' ? (
              <Spinner size="xs" />
            ) : (
              <Box boxSize="2" borderRadius="full" bg={s.state === 'active' ? 'brand.solid' : 'border.emphasized'} />
            )}
            <Text fontWeight={s.state === 'active' ? '600' : '400'}>{s.label}</Text>
            {s.detail && (
              <Text fontFamily="mono" color={s.detail.includes('failed') ? 'conflict.fg' : 'fg.subtle'}>
                {s.detail}
              </Text>
            )}
          </HStack>
          {i < steps.length - 1 && <Box w="4" h="1px" bg="border.emphasized" />}
        </HStack>
      ))}
    </HStack>
  )
}

/** One requirement of the PR. Reword or drop it; both wait in a draft until committed as a revision. */
interface RowExtra {
  /** The row sits under its intent: the quote is shown there, whole, not repeated here. */
  inIntent?: boolean
  active?: boolean
  onActive?: (reqId: string | null) => void
}

/** From a marked part of an intent to the requirement it became, on the same page. */
function scrollToRow(reqId: string) {
  document.getElementById(`row-${reqId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

function groupByOrigin(proposals: Proposal[]) {
  const groups: { origin: string; items: Proposal[] }[] = []
  for (const p of proposals) {
    const g = groups.find((x) => x.origin === p.origin)
    if (g) g.items.push(p)
    else groups.push({ origin: p.origin, items: [p] })
  }
  // Asks first, in the order they were picked; findings and hand edits after.
  const isAsk = (o: string) => ASKS.some((a) => a.sessionId === o)
  return [...groups.filter((g) => isAsk(g.origin)), ...groups.filter((g) => !isAsk(g.origin))]
}

const ORIGIN_LABEL: Record<string, string> = {
  finding: 'Findings in main’s code',
  edit: 'Edited by hand',
  conflict: 'From resolving a conflict',
}

/**
 * Requirements under the intent they came from. The intent goes first, whole: a requirement is a piece
 * of what someone wanted, and a piece read alone loses why. Parts of the intent this PR leaves out
 * are named, so a half-merged ask is visible as half.
 */
function OriginGroup({
  origin,
  proposals,
  row,
}: {
  origin: string
  proposals: Proposal[]
  row: (p: Proposal, extra: RowExtra) => React.ReactNode
}) {
  const [active, setActive] = useState<string | null>(null)
  const ask = ASKS.find((a) => a.sessionId === origin)
  if (!ask)
    return (
      <Box>
        <Eyebrow mb="2">{ORIGIN_LABEL[origin] ?? origin}</Eyebrow>
        <Stack gap="0" layerStyle="card" overflow="hidden">
          {proposals.map((p) => row(p, {}))}
        </Stack>
      </Box>
    )
  const inPr = new Set(proposals.map((p) => p.reqId))
  const left = ASK_PROPOSALS.filter((p) => p.origin === origin && !inPr.has(p.reqId))
  const parts = proposals.flatMap((p) => (p.source.kind === 'stated' ? [{ reqId: p.reqId, quote: p.source.quote }] : []))
  return (
    <Box layerStyle="card" overflow="hidden">
      <Box px="4" pt="3.5" pb="4" bg="bg.subtle" borderBottomWidth="1px" borderColor="border">
        <IntentHeader ask={ask} />
        <Text fontWeight="600" fontSize="sm" mb="1">
          {ask.title}
        </Text>
        <IntentText ask={ask} parts={parts} active={active} onActive={setActive} onPick={scrollToRow} />
        {left.length > 0 && (
          <Text fontSize="xs" color="fg.subtle" mt="2.5">
            Not in this PR, still in the queue: {left.map((p) => p.reqId).join(', ')}. This PR merges part of the intent.
          </Text>
        )}
      </Box>
      <Stack gap="0">
        {proposals.map((p) =>
          row(p, { inIntent: true, active: active === p.reqId, onActive: setActive }),
        )}
      </Stack>
    </Box>
  )
}

function ReqRow({
  pr,
  p,
  rev,
  draft,
  setDraft,
  dropped,
  disabled,
  inIntent,
  active,
  onActive,
}: {
  pr: PullRequest
  p: Proposal
  rev: Revision
  draft: Draft
  setDraft: (d: Draft) => void
  dropped: boolean
  disabled: boolean
} & RowExtra) {
  const [editing, setEditing] = useState(false)
  const staged = draft.wording[p.reqId]
  const text = staged ?? p.after
  const [value, setValue] = useState(text)
  const canEdit = p.kind === 'added' || p.kind === 'modified'
  const fresh = rev.n > 1 && rev.rewritten.includes(p.reqId)
  const kind = p.kind === 'modified' && !p.needsCode ? 'reworded' : p.kind

  const save = () => {
    const t = value.trim()
    const wording = { ...draft.wording }
    if (!t || t === p.after) delete wording[p.reqId]
    else wording[p.reqId] = t
    setDraft({ ...draft, wording })
    setEditing(false)
  }

  return (
    <Box
      id={`row-${p.reqId}`}
      scrollMarginTop="6"
      px="4"
      py="3.5"
      borderTopWidth="1px"
      borderColor="border"
      _first={{ borderTopWidth: 0 }}
      onMouseEnter={onActive ? () => onActive(p.reqId) : undefined}
      onMouseLeave={onActive ? () => onActive(null) : undefined}
      boxShadow={active ? 'inset 2px 0 0 var(--chakra-colors-modified-solid)' : undefined}
      opacity={dropped ? 0.55 : 1}
      bg={staged !== undefined ? 'modified.subtle' : undefined}
    >
      <HStack gap="2" wrap="wrap" mb="1">
        <KindTag kind={kind} />
        <ReqId id={p.reqId} />
        <Text fontSize="xs" color="fg.subtle">
          {moduleById[p.module].name} · {p.section}
        </Text>
        {fresh && (
          <Text fontSize="2xs" fontFamily="mono" color="modified.fg" textTransform="uppercase" letterSpacing="caps">
            new in revision {rev.n}
          </Text>
        )}
        <Box flex="1" />
        {!editing && !dropped && canEdit && (
          <Button
            size="2xs"
            variant="ghost"
            disabled={disabled}
            onClick={() => (setValue(text), setEditing(true))}
            aria-label={`Reword ${p.reqId}`}
          >
            <Pencil size={11} /> Reword
          </Button>
        )}
        {!editing &&
          (dropped ? (
            draft.drop.includes(p.reqId) && (
              <Button size="2xs" variant="ghost" onClick={() => setDraft({ ...draft, drop: draft.drop.filter((d) => d !== p.reqId) })}>
                <Undo2 size={11} /> Keep
              </Button>
            )
          ) : (
            <Button
              size="2xs"
              variant="ghost"
              disabled={disabled}
              onClick={() => setDraft({ ...draft, drop: [...draft.drop, p.reqId] })}
              aria-label={`Drop ${p.reqId} from ${pr.id}`}
            >
              <Trash2 size={11} /> Drop
            </Button>
          ))}
      </HStack>
      {editing ? (
        <Box mt="1">
          <Textarea
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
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
            <Button size="xs" onClick={save}>
              Stage
            </Button>
            <Button size="xs" variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Text fontSize="xs" color="fg.subtle">
              ⌘↵ to stage. Staged changes become one revision when you commit them.
            </Text>
          </HStack>
        </Box>
      ) : (
        <Box textStyle="requirement" textDecoration={dropped ? 'line-through' : undefined}>
          {staged !== undefined ? (
            <SentenceDiff before={p.after} after={staged} />
          ) : p.before && p.before !== p.after ? (
            <SentenceDiff before={p.before} after={p.after} />
          ) : (
            <ReqText text={p.after} as="span" />
          )}
        </Box>
      )}
      {!editing && !(inIntent && p.source.kind === 'stated') && (
        <Box mt="2">
          <SourceLine source={p.source} />
        </Box>
      )}
      {!dropped && <ReqCode p={p} rev={rev} stale={staged !== undefined} />}
      {dropped && !draft.drop.includes(p.reqId) && (
        <Text fontSize="xs" color="fg.subtle" mt="1.5">
          Goes too: it relies on a requirement you drop.
        </Text>
      )}
    </Box>
  )
}

const CHECK_ICON = {
  pass: <CircleCheck size={15} color="var(--chakra-colors-verified-fg)" />,
  warn: <TriangleAlert size={15} color="var(--chakra-colors-untested-fg)" />,
  fail: <CircleX size={15} color="var(--chakra-colors-conflict-fg)" />,
}

function Checks({ pr, rev }: { pr: PullRequest; rev: Revision }) {
  const done = rev.phase === 'ready' ? rev.result.checks.length : rev.phase === 'checking' ? rev.step : 0
  return (
    <Stack gap="0" layerStyle="card" overflow="hidden">
      {rev.result.checks.map((c, i) => {
        const state = i < done ? c.status : rev.phase === 'checking' && i === done ? 'running' : 'waiting'
        return (
          <Box key={c.id} id={`check-${c.id}`} borderTopWidth="1px" borderColor="border" _first={{ borderTopWidth: 0 }} scrollMarginTop="4">
            <HStack px="4" py="3" gap="3" align="flex-start">
              <Box mt="0.5" w="4" display="flex" justifyContent="center">
                {state === 'running' ? (
                  <Spinner size="xs" />
                ) : state === 'waiting' ? (
                  <Box boxSize="2" mt="1" borderRadius="full" bg="border.emphasized" />
                ) : (
                  CHECK_ICON[state]
                )}
              </Box>
              <Box flex="1">
                <Text fontSize="sm" fontWeight="500" color={state === 'waiting' ? 'fg.subtle' : 'fg'}>
                  {c.label}
                </Text>
                {(state === 'pass' || state === 'warn' || state === 'fail') && (
                  <Text fontSize="sm" color="fg.muted" mt="0.5">
                    <CheckDetail c={c} />
                  </Text>
                )}
              </Box>
            </HStack>
            {state === 'fail' &&
              c.id === 'explained' &&
              rev.result.unexplained.map((u) => <UnexplainedDecisionCard key={u.hunkId} pr={pr} rev={rev} u={u} />)}
            {state === 'fail' &&
              c.id === 'tests' &&
              rev.result.failing.map((f) => <FailingTestCard key={f.reqId} pr={pr} f={f} />)}
          </Box>
        )
      })}
    </Stack>
  )
}

/** A new test found that main's code does not keep the requirement. The same two ways out as for drift, as a new revision. */
function FailingTestCard({ pr, f }: { pr: PullRequest; f: FailingTest }) {
  const settle = useWorkspace((s) => s.settleFailing)
  const p = pr.proposals.find((x) => x.reqId === f.reqId)
  if (!p) return null
  return (
    <Box mx="4" mb="4" ml="11" layerStyle="card" borderColor="drift.muted" overflow="hidden">
      <HStack px="4" py="3" gap="2.5" align="flex-start" bg="drift.subtle">
        <Box color="drift.fg" mt="0.5">
          <AlertTriangle size={15} />
        </Box>
        <Box flex="1" fontSize="sm">
          <HStack gap="2" align="baseline">
            <ReqId id={f.reqId} flexShrink={0} />
            <Text fontWeight="500">{p.after}</Text>
          </HStack>
          <HStack gap="1.5" mt="1.5" color="conflict.fg" fontSize="xs">
            <CircleX size={12} />
            <Text>{f.test}</Text>
          </HStack>
          <ReqText text={f.note} color="fg.muted" mt="1.5" />
        </Box>
      </HStack>
      <Stack px="4" py="3" gap="2">
        <HStack gap="2" wrap="wrap">
          <Button size="xs" onClick={() => settle(pr.id, f.reqId, 'requirement')}>
            The requirement is right — fix the code
          </Button>
          <Button size="xs" variant="outline" onClick={() => settle(pr.id, f.reqId, 'code')}>
            The code is right — reword
          </Button>
        </HStack>
        <Text fontSize="xs" color="fg.subtle">
          Rewording gives: <SentenceDiff before={p.after} after={f.codeWording} />
        </Text>
      </Stack>
    </Box>
  )
}

function CheckDetail({ c }: { c: CheckRun }) {
  if (!c.reqIds?.length) return <>{c.detail}</>
  // Turn requirement ids in the detail into chips.
  const parts = c.detail.split(new RegExp(`(${c.reqIds.join('|')})`))
  return (
    <>
      {parts.map((s, i) => (c.reqIds!.includes(s) ? <ReqId key={i} id={s} /> : <span key={i}>{s}</span>))}
    </>
  )
}

/** Code nobody asked for. Two ways out, both a new revision: forbid it, or make it a requirement. */
function UnexplainedDecisionCard({ pr, rev, u }: { pr: PullRequest; rev: Revision; u: UnexplainedHunk }) {
  const decide = useWorkspace((s) => s.decideUnexplained)
  const touched = useWorkspace((s) => (u.touches ? s.requirements.find((r) => r.id === u.touches) : undefined))
  const hunk = rev.result.hunks.find((h) => h.id === u.hunkId)
  if (!hunk) return null
  return (
    <Box mx="4" mb="4" ml="11" layerStyle="card" borderColor="drift.muted" overflow="hidden" id={`unexplained-${u.hunkId}`} tabIndex={-1}>
      <HStack px="4" py="3" gap="2.5" align="flex-start" bg="drift.subtle">
        <Box color="drift.fg" mt="0.5">
          <AlertTriangle size={15} />
        </Box>
        <Box flex="1">
          <Text fontWeight="500" fontSize="sm">
            {u.behaviour}
          </Text>
          {touched && (
            <Text fontSize="sm" color="fg.muted" mt="1">
              This breaks <ReqId id={touched.id} /> on main: “{touched.text}”
            </Text>
          )}
        </Box>
      </HStack>
      <Box px="4" pb="4" pt="3">
        {u.agentNote && (
          <HStack gap="2" align="flex-start" mb="3" fontSize="sm" color="fg.muted">
            <Person name="Claude Code" showName={false} mt="0.5" />
            <Text>
              <Text as="span" color="fg.subtle">
                Agent:{' '}
              </Text>
              “{u.agentNote}”
            </Text>
          </HStack>
        )}
        <HunkView hunk={hunk} />
        <Stack mt="3" gap="2">
          <HStack gap="2" wrap="wrap">
            <Button size="xs" onClick={() => decide(pr.id, u.hunkId, 'forbid')}>
              Not allowed — rewrite without it
            </Button>
            <Button size="xs" variant="outline" onClick={() => decide(pr.id, u.hunkId, 'capture')}>
              Allow it — make it a requirement
            </Button>
          </HStack>
          {touched && (
            <Text fontSize="xs" color="fg.subtle">
              Allowing it changes {touched.id} in this PR: <SentenceDiff before={touched.text} after={REVEAL_CAPTURE_WORDING} />
            </Text>
          )}
        </Stack>
      </Box>
    </Box>
  )
}

/** The code for one requirement, with its tests. */
/**
 * The code a requirement brought in, right under its sentence: what to read when you doubt the sentence
 * is what got built. Hunks shared with another requirement say so, so one diff is not read as two promises.
 */
function ReqCode({ p, rev, stale }: { p: Proposal; rev: Revision; stale: boolean }) {
  const code = rev.result.code[p.reqId]
  const [open, setOpen] = useState(false)
  const idx = rev.rewritten.indexOf(p.reqId)
  const writing = rev.phase === 'writing' && idx >= rev.step
  const fresh = rev.n > 1 && idx >= 0 && !writing
  if (writing)
    return (
      <HStack id={`code-${p.reqId}`} mt="3" gap="2" fontSize="xs" color="fg.muted">
        <Spinner size="xs" />
        <Text>{idx === rev.step ? p.needsTest ? 'Agent is writing the test…' : 'Agent is writing the code…' : 'Waiting for an agent…'}</Text>
      </HStack>
    )
  if (!code) return null
  const hunks = code.hunkIds.map((h) => rev.result.hunks.find((x) => x.id === h)).filter((h) => h !== undefined)
  const files = [...new Set(hunks.map((h) => h.file))]
  const sharedWith = (hunkId: string) =>
    Object.entries(rev.result.code)
      .filter(([id, c]) => id !== p.reqId && c.hunkIds.includes(hunkId))
      .map(([id]) => id)
  const tests = (
    <>
      {code.tests.length ? (
        code.tests.map((t) => (
          <HStack key={t.name} gap="1">
            {t.status === 'pass' ? <CircleCheck size={12} color="var(--chakra-colors-verified-fg)" /> : <CircleX size={12} color="var(--chakra-colors-conflict-fg)" />}
            <Text color={t.status === 'fail' ? 'conflict.fg' : undefined}>{t.name}</Text>
          </HStack>
        ))
      ) : (
        <Text color="untested.fg">no test</Text>
      )}
    </>
  )
  return (
    <Box id={`code-${p.reqId}`} scrollMarginTop="4" mt="3" pl="3" borderLeftWidth="2px" borderColor={fresh ? 'modified.muted' : 'border'}>
      {hunks.length ? (
        <HStack
          as="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          gap="2"
          fontSize="xs"
          color="fg.subtle"
          wrap="wrap"
          textAlign="left"
          _hover={{ color: 'fg.muted' }}
        >
          {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          <Text color="fg.muted" fontWeight="500">
            {hunks.length} hunk{hunks.length > 1 ? 's' : ''}
          </Text>
          <Text fontFamily="mono">{files.join(', ')}</Text>
          {fresh && <Text color="modified.fg">rewritten in revision {rev.n}</Text>}
          {tests}
        </HStack>
      ) : (
        <HStack gap="3" fontSize="xs" color="fg.subtle" wrap="wrap">
          <Text>{p.needsCode || p.needsTest ? 'No code change: the code on main already does this.' : 'Wording only: no code.'}</Text>
          {tests}
        </HStack>
      )}
      {stale && hunks.length > 0 && (
        <Text fontSize="xs" color="modified.fg" mt="1.5">
          This code is for the old wording. Commit the revision and it is rewritten.
        </Text>
      )}
      {open && hunks.length > 0 && (
        <Stack gap="2.5" mt="2.5" opacity={stale ? 0.6 : 1}>
          {hunks.map((h) => {
            const shared = sharedWith(h.id)
            return (
              <Box key={h.id}>
                {shared.length > 0 && (
                  <Text fontSize="xs" color="fg.subtle" mb="1">
                    Also written for {shared.join(', ')}
                  </Text>
                )}
                <HunkView hunk={h} />
              </Box>
            )
          })}
        </Stack>
      )}
    </Box>
  )
}

function DecisionHint({ pr, rev, staged }: { pr: PullRequest; rev: Revision; staged: number }) {
  const fails = rev.result.checks.filter((c) => c.status === 'fail')
  const warns = rev.result.checks.filter((c) => c.status === 'warn')
  if (rev.phase !== 'ready')
    return (
      <HStack gap="2" fontSize="sm" color="fg.muted">
        <Spinner size="xs" />
        <Text>{rev.phase === 'writing' ? 'Agents are writing code.' : 'Checks are running.'} Nothing to decide yet.</Text>
      </HStack>
    )
  if (staged)
    return (
      <Text fontSize="sm" color="fg.muted">
        You have staged changes to requirements. Commit them as revision {rev.n + 1} or discard them before merging.
      </Text>
    )
  if (fails.length)
    return (
      <Stack gap="1.5">
        {fails.map((c) => (
          <HStack
            key={c.id}
            as="button"
            gap="2"
            textAlign="left"
            fontSize="sm"
            color="fg.muted"
            _hover={{ color: 'fg' }}
            onClick={() => document.getElementById(`check-${c.id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })}
          >
            <Box boxSize="1.5" borderRadius="full" bg="conflict.solid" flexShrink={0} />
            <Text>{c.label}: failed. {c.id === 'tests' ? 'Decide which is right, the requirement or the code.' : 'Decide what the code may do.'}</Text>
          </HStack>
        ))}
      </Stack>
    )
  return (
    <Stack gap="1.5" fontSize="sm">
      <HStack gap="2" color="verified.fg">
        <Check size={14} />
        <Text>Every check passed{warns.length ? ', with a warning' : ''}.</Text>
      </HStack>
      <Text color="fg.muted">
        Merge, or change a requirement and let the agents run again. {pr.proposals.length} requirement changes go to main.
      </Text>
    </Stack>
  )
}

function Revisions({ pr }: { pr: PullRequest }) {
  return (
    <Stack gap="0" position="relative">
      {[...pr.revisions].reverse().map((r, i) => {
        const fails = r.result.checks.filter((c) => c.status === 'fail').length
        const warns = r.result.checks.filter((c) => c.status === 'warn').length
        const current = i === 0
        return (
          <HStack key={r.n} gap="3" align="flex-start" pb="4" position="relative">
            <Box
              mt="1.5"
              boxSize="2.5"
              borderRadius="full"
              flexShrink={0}
              bg={current ? 'brand.solid' : 'bg.panel'}
              borderWidth="1.5px"
              borderColor={current ? 'brand.solid' : 'border.emphasized'}
            />
            <Box flex="1" minW="0">
              <HStack gap="2">
                <Text fontFamily="mono" fontSize="xs" color={current ? 'fg' : 'fg.subtle'}>
                  r{r.n}
                </Text>
                <Text fontSize="xs" color="fg.subtle">
                  {r.at}
                </Text>
                {r.phase === 'ready' ? (
                  <Text fontSize="xs" fontFamily="mono" color={fails ? 'conflict.fg' : warns ? 'untested.fg' : 'verified.fg'}>
                    {fails ? `${fails} failed` : warns ? `${warns} warning` : 'green'}
                  </Text>
                ) : (
                  <Spinner size="xs" />
                )}
              </HStack>
              <Text fontSize="sm" color={current ? 'fg' : 'fg.muted'}>
                {r.reason}
              </Text>
            </Box>
          </HStack>
        )
      })}
    </Stack>
  )
}
