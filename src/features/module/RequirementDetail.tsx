import { Box, Button, HStack, Stack, Text, Textarea } from '@chakra-ui/react'
import {
  AlertTriangle,
  Check,
  CircleCheck,
  CircleX,
  FlaskConicalOff,
  GitMerge,
  Pencil,
  Swords,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toaster } from '../../components/ui/toaster'
import { reliedOnBy } from '../../domain/model'
import type { Ask, Requirement, Session, Source } from '../../domain/types'
import { fileByPath } from '../../mocks/code'
import { describePrById, moduleById, sessionById } from '../../mocks/project'
import type { ProjectView } from '../../store/view'
import { useQueue, useWorkspace } from '../../store/workspace'
import { CodeExcerpt } from '../../ui/Code'
import { CodeText } from '../../ui/CodeText'
import { HunkView, SentenceDiff } from '../../ui/Diff'
import { IntentText } from '../../ui/Intent'
import { ago, fmtDate } from '../../ui/format'
import { CheckTag, Eyebrow, Person, ReqId, ReqText, SourceMark, useBranchLink } from '../../ui/primitives'

/** Everything about one requirement: what it says, who stands behind it, where the code is, what relies on it. */
export function RequirementDetail({ req, view }: { req: Requirement; view: ProjectView }) {
  const to = useBranchLink()
  const mark = view.marks[req.id]
  const rc = view.change?.reqChanges.find((x) => x.reqId === req.id)
  // Confirming or testing leaves the code as it is, so before there is a PR main's code is the answer.
  const codeStays = !view.pr && ['confirmed', 'reworded', 'test added'].includes(rc?.label ?? '')
  const conflict = view.change?.conflicts.find((c) => c.ours === req.id || c.theirs === req.id)
  const unexplained = view.change?.unexplained.filter((u) => u.touches === req.id) ?? []
  const all = view.requirements
  const dependents = reliedOnBy(all, req.id)
  const deps = req.dependsOn.map((id) => all.find((r) => r.id === id)).filter(Boolean) as Requirement[]

  return (
    <Box px={{ base: '4', md: '8' }} py="6" maxW="52rem">
      <HStack gap="3" mb="3" wrap="wrap">
        <Text textStyle="mono" fontWeight="600">
          {req.id}
        </Text>
        <Text fontSize="xs" color="fg.subtle">
          {req.section}
        </Text>
        <SourceMark kind={req.source.kind} withLabel />
        <CheckTag check={req.check} />
        {mark && (
          <Text fontSize="xs" fontFamily="mono" color={mark === 'added' ? 'added.fg' : 'modified.fg'}>
            {rc?.label ?? mark} in {view.pr ? view.pr.id : 'your picked requests'}
          </Text>
        )}
      </HStack>

      <Wording req={req} before={view.before[req.id]} editable={!mark && !view.change} />
      {!view.change && <QueuedNote id={req.id} />}

      {conflict && view.conflicted.has(req.id) && (
        <Callout palette="conflict" icon={<Swords size={14} />}>
          <Text fontWeight="500">
            {conflict.ours === req.id ? (
              <>
                Contradicts <ReqId id={conflict.theirs} />, which landed on main {ago(conflict.landedAt)}.
              </>
            ) : (
              <>
                <ReqId id={conflict.ours} />, waiting in the Inbox, contradicts this requirement.
              </>
            )}
          </Text>
          <Text color="fg.muted" mt="1">
            {conflict.example} No code exists yet: decide it in words before agents write any.
          </Text>
          <Button size="xs" mt="2.5" asChild>
            <Link to={`/inbox#conflict-${conflict.id}`}>Resolve in the Inbox</Link>
          </Button>
        </Callout>
      )}

      {unexplained.map((u) => (
        <Callout key={u.hunkId} palette="drift" icon={<AlertTriangle size={14} />}>
          <Text fontWeight="500">
            {view.change!.id} also changes this behaviour, and no one asked for it.
          </Text>
          <Text color="fg.muted" mt="1">
            {u.behaviour}
          </Text>
          <Button size="xs" mt="2.5" variant="outline" asChild>
            <Link to={`/pr/${view.change!.id}#unexplained-${u.hunkId}`}>Decide in {view.change!.id}</Link>
          </Button>
        </Callout>
      ))}

      {req.check === 'drift' && req.driftNote && !view.change && <DriftCallout req={req} />}

      {req.check === 'untested' && req.source.kind !== 'inferred' && !view.change && (
        <UntestedCallout id={req.id} />
      )}

      <Section title="who stands behind it">
        <SourceBlock id={req.id} source={req.source} check={req.check} canConfirm={!view.change} />
      </Section>

      <Section
        title={rc && !codeStays ? (view.pr ? `code in ${view.pr.id}` : 'code') : 'where it is in the code'}
      >
        {rc && !view.pr && !codeStays ? (
          <Text fontSize="sm" color="fg.muted">
            Not written yet. Agents write it when the picked requests become a pull request.
          </Text>
        ) : rc && !codeStays ? (
          rc.hunkIds.length ? (
            <Stack gap="3">
              {rc.hunkIds.map((h) => (
                <HunkView key={h} hunk={view.change!.hunks.find((x) => x.id === h)!} />
              ))}
            </Stack>
          ) : (
            <Text fontSize="sm" color="fg.muted">
              No code change in {view.change!.id}:{' '}
              {rc.label === 'confirmed' || rc.label === 'reworded'
                ? 'only the wording changes.'
                : 'the code already does this.'}
            </Text>
          )
        ) : req.code.length ? (
          <Stack gap="3">
            {req.code.map((c, i) => (
              <CodeExcerpt
                key={i}
                codeRef={c}
                to={to(`/m/${fileByPath[c.file]?.module ?? req.module}`, {
                  view: 'code',
                  file: c.file,
                  req: req.id,
                })}
              />
            ))}
          </Stack>
        ) : (
          <Text fontSize="sm" color="fg.muted">
            Not linked to code yet.
          </Text>
        )}
      </Section>

      <Section title="tests">
        {(rc?.tests.length ? rc.tests : req.tests).length ? (
          <Stack gap="1">
            {(rc?.tests.length ? rc.tests : req.tests).map((t) => (
              <HStack key={t.name} gap="2" fontSize="sm">
                {t.status === 'pass' ? (
                  <CircleCheck size={14} color="var(--chakra-colors-verified-fg)" />
                ) : (
                  <CircleX size={14} color="var(--chakra-colors-conflict-fg)" />
                )}
                <Text color="fg.muted">{t.name}</Text>
              </HStack>
            ))}
          </Stack>
        ) : (
          <Text fontSize="sm" color="fg.muted">
            No test proves this requirement.
          </Text>
        )}
      </Section>

      <Section title="relations">
        <Stack gap="4">
          <RelList label="Relies on" list={deps} self={req.module} />
          <RelList label="Relied on by" list={dependents} self={req.module} />
        </Stack>
      </Section>

      {req.history.length > 0 && (
        <Section title="history">
          <Stack gap="1.5">
            {req.history.map((h, i) => (
              <HStack key={i} gap="3" fontSize="sm" align="baseline">
                <Text textStyle="monoSm" color="fg.subtle" w="14" flexShrink={0}>
                  {fmtDate(h.at)}
                </Text>
                <Person name={h.who} />
                <Text color="fg.muted">{h.what}</Text>
              </HStack>
            ))}
          </Stack>
        </Section>
      )}
    </Box>
  )
}

/**
 * The requirement text. On main a person can reword it in place. The edit does not change main:
 * it waits for the next merge like every other requirement change, and code catches up in a PR.
 */
function Wording({ req, before, editable }: { req: Requirement; before?: string; editable: boolean }) {
  const proposeEdit = useWorkspace((s) => s.proposeEdit)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(req.text)
  if (editing)
    return (
      <Box>
        <Textarea
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          textStyle="requirement"
          autoresize
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save()
            if (e.key === 'Escape') {
              e.stopPropagation()
              setEditing(false)
            }
          }}
        />
        <HStack mt="2" gap="2">
          <Button size="xs" onClick={save} disabled={!draft.trim() || draft === req.text}>
            <Check size={12} /> Save
          </Button>
          <Button size="xs" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
          <Text fontSize="xs" color="fg.subtle">
            ⌘↵ to save. It goes to the Inbox; main changes when its PR merges.
          </Text>
        </HStack>
      </Box>
    )
  function save() {
    proposeEdit(req.id, draft.trim())
    setEditing(false)
    toaster.create({
      title: `${req.id}: new wording queued`,
      description: 'Picked for the next pull request.',
    })
  }
  return (
    <HStack align="flex-start" gap="2" className="group">
      <Box flex="1" textStyle="requirement" fontSize="lg" onDoubleClick={() => editable && setEditing(true)}>
        {before ? <SentenceDiff before={before} after={req.text} /> : <ReqText text={req.text} />}
      </Box>
      {editable && (
        <Button size="xs" variant="ghost" aria-label="Edit wording" onClick={() => setEditing(true)} mt="1">
          <Pencil size={12} />
        </Button>
      )}
    </HStack>
  )
}

/**
 * The whole of what was said, with this requirement's part filled and the parts other requirements
 * came from marked with their ids: a quote alone loses why it was said and what else was asked with it.
 */
function SessionIntent({ id, session }: { id: string; session: Session & { ask: string } }) {
  const requirements = useWorkspace((st) => st.requirements)
  const waiting = useQueue().all
  const [hover, setHover] = useState<string | null>(null)
  const navigate = useNavigate()
  const link = useBranchLink()
  const parts = new Map<string, string>()
  const moduleOf = new Map<string, string>()
  for (const r of [
    ...requirements,
    ...waiting.map((p) => ({ id: p.reqId, module: p.module, source: p.source })),
  ])
    if (r.source.kind === 'stated' && r.source.sessionId === session.id && !parts.has(r.id)) {
      parts.set(r.id, r.source.quote)
      moduleOf.set(r.id, r.module)
    }
  const ask: Ask = {
    sessionId: session.id,
    author: session.author,
    agent: session.agent,
    title: session.title,
    ask: session.ask,
    at: session.at,
  }
  return (
    <IntentText
      ask={ask}
      parts={[...parts].map(([reqId, quote]) => ({ reqId, quote }))}
      active={hover ?? id}
      onActive={setHover}
      faded={new Set([...parts.keys()].filter((k) => k !== id))}
      onPick={(to) => to !== id && navigate(link(`/m/${moduleOf.get(to)}`, { req: to }))}
    />
  )
}

function SourceBlock({
  id,
  source,
  check,
  canConfirm,
}: {
  id: string
  source: Source
  check: Requirement['check']
  canConfirm: boolean
}) {
  const pick = useWorkspace((s) => s.pick)
  const queued = useQueue().included.some((p) => p.id === `confirm:${id}`)
  if (source.kind === 'stated') {
    const s = sessionById[source.sessionId]
    return (
      <Box borderLeftWidth="2px" borderColor="border.emphasized" pl="3.5" py="0.5">
        {s?.ask ? (
          <SessionIntent id={id} session={{ ...s, ask: s.ask }} />
        ) : (
          <Text fontSize="md" fontStyle="italic" color="fg">
            “{source.quote}”
          </Text>
        )}
        <HStack mt="2" gap="2" fontSize="xs" color="fg.subtle" wrap="wrap">
          <Person name={source.author} />
          <Text>
            said this to {s?.agent ?? 'an agent'} in session {source.sessionId}
            {s ? ` “${s.title}”` : ''} · {fmtDate(source.at)}
          </Text>
        </HStack>
      </Box>
    )
  }
  if (source.kind === 'written')
    return (
      <HStack gap="2" fontSize="sm" color="fg.muted" wrap="wrap">
        <Person name={source.author} />
        <Text>wrote this by hand · {fmtDate(source.at)}</Text>
        {source.note && <Text color="fg.subtle">— {source.note}</Text>}
      </HStack>
    )
  const describedIn = source.describedIn ? describePrById[source.describedIn] : undefined
  return (
    <Box layerStyle="card" borderStyle="dashed" borderColor="inferred.solid" p="3.5">
      <HStack gap="2" fontSize="sm" mb="1.5" align="flex-start">
        <Person name={source.agent} flexShrink={0} />
        <Text color="fg.muted">
          {source.describedIn
            ? `described code already on main, ${fmtDate(source.at)}. It says what the code does; nobody has said it is intended.`
            : `inferred this ${fmtDate(source.at)}. Nobody has confirmed it is intended.`}
        </Text>
      </HStack>
      <CodeText text={source.basis} req={id} fontSize="sm" color="fg.muted" />
      {describedIn && (
        <HStack mt="2" gap="1.5" fontSize="xs" color="fg.subtle" align="flex-start">
          <Box flexShrink={0} pt="0.5">
            <GitMerge size={12} />
          </Box>
          <Text>
            Landed in {describedIn.id} “{describedIn.title}”, merged by {describedIn.mergedBy}: no code
            changed, the merge only accepted that the words match the code.
          </Text>
        </HStack>
      )}
      {canConfirm &&
        (queued ? (
          <HStack mt="3" gap="2" fontSize="sm" color="fg.muted">
            <Check size={13} />
            <Text>Confirmation picked for the next pull request.</Text>
            <Button size="xs" variant="ghost" onClick={() => pick(`confirm:${id}`, false)}>
              Undo
            </Button>
          </HStack>
        ) : (
          <HStack mt="3" gap="2" wrap="wrap">
            <Button
              size="xs"
              onClick={() => {
                pick(`confirm:${id}`, true)
                toaster.create({
                  title: `${id}: confirmation queued`,
                  description: 'Picked for the next pull request.',
                })
              }}
            >
              <Check size={12} /> Yes, this is intended
            </Button>
            <Text fontSize="xs" color="fg.subtle">
              {check === 'untested' && 'An agent also writes a test for it. '}Not what you want? Reword it
              above.
            </Text>
          </HStack>
        ))}
    </Box>
  )
}

function RelList({ label, list, self }: { label: string; list: Requirement[]; self: string }) {
  return (
    <Box>
      <Text fontSize="xs" color="fg.subtle" mb="1.5">
        {label}
      </Text>
      {!list.length && (
        <Text fontSize="sm" color="fg.subtle">
          —
        </Text>
      )}
      <Stack gap="1">
        {list.map((r) => (
          <HStack key={r.id} gap="2" align="baseline">
            <ReqId id={r.id} flexShrink={0} />
            {r.module !== self && (
              <Text fontSize="2xs" fontFamily="mono" color="fg.subtle" flexShrink={0}>
                {moduleById[r.module].name}
              </Text>
            )}
            <Text fontSize="sm" color="fg.muted" lineClamp={1}>
              {r.text}
            </Text>
          </HStack>
        ))}
      </Stack>
    </Box>
  )
}

/** People decided it, so there is nothing to confirm: what is missing is a proof, and an agent can write it. */
function UntestedCallout({ id }: { id: string }) {
  const pick = useWorkspace((s) => s.pick)
  const q = useQueue()
  const test = `test:${id}`
  // Gone from the queue: an open pull request already carries it.
  if (!q.all.some((p) => p.id === test)) return null
  const picked = q.included.some((p) => p.id === test)
  return (
    <Callout palette="untested" icon={<FlaskConicalOff size={14} />}>
      <Text fontWeight="500">No test proves the code does this.</Text>
      {picked ? (
        <HStack mt="2.5" gap="2" fontSize="sm" wrap="wrap">
          <Text>Picked for the next pull request: an agent writes a test.</Text>
          <Button size="xs" variant="ghost" onClick={() => pick(test, false)}>
            Undo
          </Button>
          <Button size="xs" variant="ghost" asChild>
            <Link to="/inbox">Open Inbox</Link>
          </Button>
        </HStack>
      ) : (
        <>
          <Text color="fg.muted" mt="1">
            An agent can write one; the code and the wording stay. If the test fails, you decide which side is
            right.
          </Text>
          <Button
            size="xs"
            variant="outline"
            mt="3"
            onClick={() => {
              pick(test, true)
              toaster.create({
                title: `${id}: test queued`,
                description: 'Picked for the next pull request.',
              })
            }}
          >
            Write a test
          </Button>
        </>
      )}
    </Callout>
  )
}

/** Drift needs a decision, not a warning: which side is right? Either answer goes to the next merge. */
function DriftCallout({ req }: { req: Requirement }) {
  const pick = useWorkspace((s) => s.pick)
  const q = useQueue()
  const chosen = q.included.find((p) => p.reqId === req.id && p.origin === 'finding')
  const choose = (id: string, title: string) => {
    pick(id, true)
    toaster.create({ title: `${req.id}: ${title}`, description: 'Picked for the next pull request.' })
  }
  return (
    <Callout palette="drift" icon={<AlertTriangle size={14} />}>
      <Text fontWeight="500">The code no longer does this.</Text>
      <ReqText text={req.driftNote!} color="fg.muted" mt="1" />
      {chosen ? (
        <HStack mt="2.5" gap="2" fontSize="sm" wrap="wrap">
          <Text>
            {chosen.kind === 'fix'
              ? 'Picked for the next pull request: an agent brings the code back to the requirement.'
              : 'Picked for the next pull request: the requirement is reworded to match the code.'}
          </Text>
          <Button size="xs" variant="ghost" onClick={() => pick(chosen.id, false)}>
            Undo
          </Button>
          <Button size="xs" variant="ghost" asChild>
            <Link to="/inbox">Open Inbox</Link>
          </Button>
        </HStack>
      ) : (
        <>
          <HStack mt="3" gap="2" wrap="wrap">
            <Button size="xs" variant="outline" onClick={() => choose(`fix:${req.id}`, 'code fix queued')}>
              The requirement is right — fix the code
            </Button>
            {req.codeWording && (
              <Button
                size="xs"
                variant="outline"
                onClick={() => choose(`reword:${req.id}`, 'rewording queued')}
              >
                The code is right — reword
              </Button>
            )}
          </HStack>
          {req.codeWording && (
            <Text fontSize="xs" color="fg.subtle" mt="2">
              Rewording gives: <SentenceDiff before={req.text} after={req.codeWording} />
            </Text>
          )}
        </>
      )}
    </Callout>
  )
}

/** A hand edit of this requirement waits in the queue. */
function QueuedNote({ id }: { id: string }) {
  const p = useQueue().all.find((x) => x.id === `edit:${id}`)
  const pick = useWorkspace((s) => s.pick)
  const picked = useQueue().included.some((x) => x.id === `edit:${id}`)
  if (!p) return null
  return (
    <Callout palette="modified" icon={<Pencil size={14} />}>
      <Text fontWeight="500">Your new wording waits in the Inbox{picked ? '' : ' (not picked)'}.</Text>
      <Text color="fg.muted" mt="1">
        <SentenceDiff before={p.before} after={p.after} />
      </Text>
      <HStack mt="2" gap="2">
        {!picked && (
          <Button size="xs" variant="outline" onClick={() => pick(p.id, true)}>
            Pick it
          </Button>
        )}
        <Button size="xs" variant="ghost" asChild>
          <Link to={`/inbox#p-${p.id}`}>Open Inbox</Link>
        </Button>
      </HStack>
    </Callout>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box mt="7">
      <Eyebrow mb="2.5">{title}</Eyebrow>
      {children}
    </Box>
  )
}

function Callout({
  palette,
  icon,
  children,
}: {
  palette: string
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <HStack
      align="flex-start"
      gap="2.5"
      mt="4"
      p="3"
      borderRadius="l2"
      colorPalette={palette}
      bg="colorPalette.subtle"
      borderWidth="1px"
      borderColor="colorPalette.muted"
      fontSize="sm"
    >
      <Box color="colorPalette.fg" pt="0.5">
        {icon}
      </Box>
      <Box flex="1">{children}</Box>
    </HStack>
  )
}
