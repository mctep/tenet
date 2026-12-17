import type { CheckRun, Generated, Hunk, Proposal, Requirement, TestRef, UnexplainedDecision, UnexplainedHunk } from '../domain/types'

/**
 * A stand-in for the coding agents. Given the requirements of a pull request, it returns the code and tests
 * it "wrote", plus the checks that ran on them. It is deterministic so the demo tells the same story every time:
 *   - RSK-7's code follows how its conflict with RSK-4 was resolved;
 *   - with instant delivery in the PR, the agent also loosens one-time reveal (code nobody asked for)
 *     until a person forbids it or makes it a requirement;
 *   - a wording edit it has no variant for keeps the code: the agent finds the code already does it.
 */

const pass = (name: string): TestRef => ({ name, status: 'pass' })

const H = {
  trust: {
    id: 'h-trust',
    file: 'src/risk/trust.ts',
    module: 'risk',
    header: '@@ -0,0 +1,8 @@',
    lines: [
      { t: '+', s: "import { db } from '../db'" },
      { t: '+', s: '' },
      { t: '+', s: 'const TRUSTED_AFTER_ORDERS = 3' },
      { t: '+', s: '' },
      { t: '+', s: 'export async function isTrusted(buyerId: string) {' },
      { t: '+', s: '  const { completed, chargebacks } = await db.buyerStats.get(buyerId)' },
      { t: '+', s: '  return completed >= TRUSTED_AFTER_ORDERS && chargebacks === 0' },
      { t: '+', s: '}' },
    ],
  },
  trustRefresh: {
    id: 'h-trust-refresh',
    file: 'src/risk/trust.ts',
    module: 'risk',
    header: '@@ -8,0 +9,6 @@',
    lines: [
      { t: '+', s: '' },
      { t: '+', s: 'export async function refreshTrust(buyerId: string) {' },
      { t: '+', s: '  await db.buyerStats.refresh(buyerId)' },
      { t: '+', s: '}' },
      { t: '+', s: "events.on('order.completed', (e) => refreshTrust(e.buyerId))" },
      { t: '+', s: "events.on('chargeback.received', (e) => refreshTrust(e.buyerId))" },
    ],
  },
  /** Trust is checked after manual review: RSK-4 wins above $100. */
  holdAfterReview: {
    id: 'h-hold',
    file: 'src/risk/hold.ts',
    module: 'risk',
    header: '@@ -3,8 +3,10 @@',
    lines: [
      { t: ' ', s: "import { completedOrders } from './history'" },
      { t: '+', s: "import { isTrusted } from './trust'" },
      { t: ' ', s: '' },
      { t: ' ', s: 'export async function holdFor(order: Order, buyer: Buyer) {' },
      { t: ' ', s: "  if (order.totalUsd > MANUAL_REVIEW_ABOVE_USD) return { kind: 'manual-review' } as const" },
      { t: '+', s: '  if (await isTrusted(buyer.id)) return null' },
      { t: ' ', s: '' },
      { t: ' ', s: '  const previous = await completedOrders(buyer.id)' },
    ],
  },
  /** Trust is checked first: trusted buyers skip manual review too. */
  holdTrustFirst: {
    id: 'h-hold',
    file: 'src/risk/hold.ts',
    module: 'risk',
    header: '@@ -3,8 +3,10 @@',
    lines: [
      { t: ' ', s: "import { completedOrders } from './history'" },
      { t: '+', s: "import { isTrusted } from './trust'" },
      { t: ' ', s: '' },
      { t: ' ', s: 'export async function holdFor(order: Order, buyer: Buyer) {' },
      { t: '+', s: '  if (await isTrusted(buyer.id)) return null' },
      { t: ' ', s: "  if (order.totalUsd > MANUAL_REVIEW_ABOVE_USD) return { kind: 'manual-review' } as const" },
      { t: ' ', s: '' },
      { t: ' ', s: '  const previous = await completedOrders(buyer.id)' },
    ],
  },
  deliver: {
    id: 'h-deliver',
    file: 'src/fulfillment/deliver.ts',
    module: 'fulfillment',
    header: '@@ -21,3 +21,8 @@ export async function deliver(order: Order, buyer: Buyer) {',
    lines: [
      { t: ' ', s: '  await capture(order)' },
      { t: ' ', s: "  await mail.send(order.email, 'codes-ready', { orderNumber: order.number })" },
      { t: ' ', s: '}' },
      { t: '+', s: '' },
      { t: '+', s: '/** Called by the payment provider webhook as soon as the payment is authorized. */' },
      { t: '+', s: 'export async function onAuthorized(order: Order) {' },
      { t: '+', s: '  await deliver(order, await buyers.get(order.buyerId))' },
      { t: '+', s: '}' },
    ],
  },
  jobs: {
    id: 'h-jobs',
    file: 'src/fulfillment/jobs.ts',
    module: 'fulfillment',
    header: '@@ -4,4 +4,4 @@',
    lines: [
      { t: ' ', s: "import { deliverPending, releaseHolds } from './deliver'" },
      { t: ' ', s: '' },
      { t: '-', s: "every('5m', deliverPending)" },
      { t: '+', s: "every('1m', releaseHolds)" },
    ],
  },
  /** The fix for the flaky status page once repeat reveal is forbidden: keep what was revealed on screen. */
  status: {
    id: 'h-status',
    file: 'src/checkout/OrderStatus.tsx',
    module: 'checkout',
    header: '@@ -3,9 +3,11 @@',
    lines: [
      { t: ' ', s: 'export function OrderStatus({ id }: { id: string }) {' },
      { t: ' ', s: '  const order = useOrder(id, { live: true })' },
      { t: '+', s: '  // Live updates re-render the list: keep what the buyer already revealed instead of asking again.' },
      { t: '+', s: '  const revealed = useRevealedCodes(order.id)' },
      { t: ' ', s: '  return (' },
      { t: ' ', s: '    <section>' },
      { t: '-', s: '      <CodeList codes={order.codes} />' },
      { t: '+', s: '      <CodeList codes={order.codes} revealed={revealed} />' },
    ],
  },
  summary: {
    id: 'h-summary',
    file: 'src/checkout/CheckoutSummary.tsx',
    module: 'checkout',
    header: '@@ -12,4 +12,7 @@ export function CheckoutSummary({ order, buyer }: Props) {',
    lines: [
      { t: ' ', s: '      <Items items={order.items} />' },
      { t: ' ', s: '      <Total value={order.total} currency={order.currency} />' },
      { t: '+', s: '      {trusted && (' },
      { t: '+', s: '        <Badge tone="positive" icon={<Zap />}>Instant delivery</Badge>' },
      { t: '+', s: '      )}' },
      { t: ' ', s: '    </aside>' },
    ],
  },
  reveal: {
    id: 'h-reveal',
    file: 'src/fulfillment/reveal.ts',
    module: 'fulfillment',
    header: '@@ -3,9 +3,10 @@',
    lines: [
      { t: ' ', s: 'export async function reveal(orderId: string, codeId: string) {' },
      { t: ' ', s: '  const code = await vault.get(orderId, codeId)' },
      { t: '-', s: '  if (code.revealedAt) return { value: mask(code.value), revealed: false }' },
      { t: '+', s: '  const grace = code.revealedAt && Date.now() - code.revealedAt.getTime() < 10 * 60_000' },
      { t: '+', s: '  if (code.revealedAt && !grace) return { value: mask(code.value), revealed: false }' },
      { t: ' ', s: '' },
      { t: ' ', s: '  const value = await vault.decrypt(code)' },
      { t: '-', s: '  await vault.markRevealed(code.id, new Date())' },
      { t: '+', s: '  if (!code.revealedAt) await vault.markRevealed(code.id, new Date())' },
      { t: ' ', s: '  return { value, revealed: true }' },
    ],
  },
  threeDs: {
    id: 'h-3ds',
    file: 'src/payments/authorize.ts',
    module: 'payments',
    header: '@@ -3,3 +3,3 @@',
    lines: [
      { t: ' ', s: '' },
      { t: '-', s: 'const THREE_DS_ABOVE_USD = 100' },
      { t: '+', s: 'const THREE_DS_ABOVE_USD = 50' },
      { t: ' ', s: '' },
    ],
  },
  selfRefund: {
    id: 'h-self-refund',
    file: 'src/payments/refund.ts',
    module: 'payments',
    header: '@@ -4,6 +4,14 @@',
    lines: [
      { t: ' ', s: 'export async function refund(order: Order) {' },
      { t: ' ', s: "  if (order.codes.some((c) => c.revealedAt)) throw new RefundError('code-revealed')" },
      { t: ' ', s: '  return psp.refund(order.paymentId, order.total)' },
      { t: ' ', s: '}' },
      { t: '+', s: '' },
      { t: '+', s: 'const SELF_REFUND_DAYS = 14' },
      { t: '+', s: '' },
      { t: '+', s: 'export async function selfRefund(order: Order, buyerId: string) {' },
      { t: '+', s: "  if (order.buyerId !== buyerId) throw new RefundError('not-yours')" },
      { t: '+', s: "  if (daysSince(order.deliveredAt) > SELF_REFUND_DAYS) throw new RefundError('too-late')" },
      { t: '+', s: '  return refund(order)' },
      { t: '+', s: '}' },
    ],
  },
  refundButton: {
    id: 'h-refund-button',
    file: 'src/accounts/OrderHistory.tsx',
    module: 'accounts',
    header: '@@ -14,5 +14,8 @@ function OrderRow({ order }: { order: Order }) {',
    lines: [
      { t: ' ', s: '      <OrderNumber value={order.number} />' },
      { t: ' ', s: '      <MaskedCodes codes={order.codes} />' },
      { t: '+', s: '      {canSelfRefund(order) && (' },
      { t: '+', s: '        <Button variant="outline" onClick={() => selfRefund(order)}>Refund</Button>' },
      { t: '+', s: '      )}' },
      { t: ' ', s: '    </li>' },
    ],
  },
} satisfies Record<string, Hunk>

interface Written {
  hunks: Hunk[]
  tests: TestRef[]
}

/** What the agent writes for one requirement, given its current wording. */
function write(p: Proposal, all: Proposal[], decisions: Record<string, UnexplainedDecision>): Written | null {
  const text = p.after
  switch (p.reqId) {
    case 'RSK-6':
      return {
        hunks: [H.trust],
        tests: [pass('buyer with 3 orders and no chargebacks is trusted'), pass('one chargeback removes trust')],
      }
    case 'RSK-7': {
      // RSK-4 in the PR means it got an exception (override): trust is checked first. Otherwise manual review wins.
      const overridden = all.some((x) => x.reqId === 'RSK-4')
      const capped = /\$100 or less/.test(text)
      return {
        hunks: [overridden ? H.holdTrustFirst : H.holdAfterReview],
        tests: capped
          ? [pass('trusted buyer order of $100 is not held'), pass('trusted buyer order of $162 goes to manual review')]
          : [pass('trusted buyer order is not held')],
      }
    }
    case 'RSK-4':
      // Override: RSK-4 gets an exception for trusted buyers. Same hunk as RSK-7: one if-statement moved.
      return { hunks: [H.holdTrustFirst], tests: [pass('trusted buyer order of $162 is not held')] }
    case 'RSK-8':
      return { hunks: [H.trustRefresh], tests: [] }
    case 'FUL-3':
      return {
        hunks: decisions['h-reveal'] === 'forbid' ? [H.deliver, H.jobs, H.status] : [H.deliver, H.jobs],
        tests: [
          pass('codes delivered on authorization webhook'),
          pass('held order is not delivered'),
          ...(decisions['h-reveal'] === 'forbid' ? [pass('status page keeps a revealed code after a live update')] : []),
        ],
      }
    case 'FUL-5':
      return /10 minutes/.test(text) ? { hunks: [H.reveal], tests: [pass('code can be revealed again within 10 minutes')] } : null
    case 'CHK-6':
      return { hunks: [H.summary], tests: [] }
    case 'PAY-3':
      return p.kind === 'fix' ? { hunks: [H.threeDs], tests: [pass('3DS above $50')] } : null
    case 'PAY-5':
      return {
        hunks: [H.selfRefund],
        tests: [pass('buyer refunds an unrevealed order within 14 days'), pass('refund after 14 days is refused')],
      }
    case 'ACC-5':
      return { hunks: [H.refundButton], tests: [pass('refund button is hidden once a code is revealed')] }
    default:
      return null
  }
}

const REVEAL: UnexplainedHunk = {
  hunkId: 'h-reveal',
  behaviour: 'A code that was already revealed can be shown in full again for 10 minutes.',
  touches: 'FUL-5',
  agentNote:
    'With instant delivery the status page re-renders right after the codes arrive, and the end-to-end test saw a masked code. I let reveal repeat for 10 minutes so the test passes.',
}

/** The agents' run for one revision: code per requirement, code nobody asked for, and the checks. */
export function generate(
  proposals: Proposal[],
  decisions: Record<string, UnexplainedDecision>,
  main: Requirement[],
): Generated {
  const code: Generated['code'] = {}
  const hunks = new Map<string, Hunk>()
  for (const p of proposals) {
    if (!p.needsCode) {
      code[p.reqId] = { hunkIds: [], tests: main.find((r) => r.id === p.reqId)?.tests ?? [] }
      continue
    }
    const w = write(p, proposals, decisions)
    // No variant for this wording: the agent finds that the code on main already does it and reruns its tests.
    const fallback = main.find((r) => r.id === p.reqId)?.tests ?? []
    code[p.reqId] = { hunkIds: w?.hunks.map((h) => h.id) ?? [], tests: w?.tests ?? fallback }
    for (const h of w?.hunks ?? []) hunks.set(h.id, h)
  }

  const unexplained: UnexplainedHunk[] = []
  const instant = proposals.some((p) => p.reqId === 'FUL-3')
  if (instant && !decisions['h-reveal']) {
    hunks.set(H.reveal.id, H.reveal)
    unexplained.push(REVEAL)
  }

  const touched = new Set(proposals.map((p) => p.reqId))
  const existingTests = main.filter((r) => !touched.has(r.id)).reduce((n, r) => n + r.tests.length, 0)
  const newTests = Object.values(code).reduce((n, c) => n + c.tests.length, 0)
  const withCode = proposals.filter((p) => p.needsCode)
  const untested = withCode.filter((p) => !code[p.reqId].tests.length).map((p) => p.reqId)
  const files = new Set([...hunks.values()].map((h) => h.file)).size

  const checks: CheckRun[] = [
    { id: 'types', label: 'Types', status: 'pass', detail: `No type errors in ${files} changed file${files === 1 ? '' : 's'}.` },
    {
      id: 'tests',
      label: 'Tests',
      status: 'pass',
      detail: `${newTests + existingTests} pass: ${newTests} for this PR, ${existingTests} already on main.`,
    },
    {
      id: 'coverage',
      label: 'Every requirement has code',
      status: 'pass',
      detail: withCode.length
        ? `${withCode.length} of ${withCode.length} requirements that change behaviour have code or already hold.`
        : 'Only wording changes: no code to write.',
    },
    untested.length
      ? {
          id: 'tested',
          label: 'Every requirement has a test',
          status: 'warn',
          detail: `${untested.join(', ')} ${untested.length === 1 ? 'has' : 'have'} no test. The agent could not find one to write without a design decision.`,
          reqIds: untested,
        }
      : { id: 'tested', label: 'Every requirement has a test', status: 'pass', detail: 'Each one has at least one test.' },
    unexplained.length
      ? {
          id: 'explained',
          label: 'Every change is explained by a requirement',
          status: 'fail',
          detail: `${unexplained.length} change no requirement asked for, and it breaks ${unexplained.map((u) => u.touches).join(', ')} on main. Tests are green: no test covers a second reveal.`,
          reqIds: unexplained.flatMap((u) => (u.touches ? [u.touches] : [])),
        }
      : { id: 'explained', label: 'Every change is explained by a requirement', status: 'pass', detail: 'Every changed line belongs to a requirement in this PR.' },
  ]

  return { code, hunks: [...hunks.values()], unexplained, checks, existingTests }
}

/** FUL-5 widened to allow what the agent did, if a person decides to keep it. */
export const REVEAL_CAPTURE_WORDING =
  'A code is shown in full once, and again within 10 minutes of the first reveal; after that only its last 4 characters are shown.'
