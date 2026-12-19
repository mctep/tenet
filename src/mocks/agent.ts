import type {
  CheckRun,
  FailingTest,
  Generated,
  Hunk,
  Proposal,
  Requirement,
  TestRef,
  UnexplainedDecision,
  UnexplainedHunk,
} from '../domain/types'

/**
 * A stand-in for the coding agents. Given the requirements of a pull request, it returns the code and tests
 * it "wrote", plus the checks that ran on them. It is deterministic so the demo tells the same story every time:
 *   - RSK-7's code follows how its conflict with RSK-4 was resolved;
 *   - with instant delivery in the PR, the agent also loosens one-time reveal (code nobody asked for)
 *     until a person forbids it or makes it a requirement;
 *   - the test for CAT-5 finds that the cart does not show the region, until a person says which side is right;
 *   - a wording edit it has no variant for keeps the code: the agent finds the code already does it.
 */

const pass = (name: string): TestRef => ({ name, status: 'pass' })
const fail = (name: string): TestRef => ({ name, status: 'fail' })

/** A new test at the end of a module's test file. */
const testHunk = (id: string, file: string, module: Hunk['module'], line: number, body: string[]): Hunk => ({
  id: `h-test-${id}`,
  file,
  module,
  header: `@@ -${line},0 +${line + 1},${body.length + 1} @@`,
  lines: ['', ...body].map((s) => ({ t: '+' as const, s })),
})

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
      {
        t: ' ',
        s: "  if (order.totalUsd > MANUAL_REVIEW_ABOVE_USD) return { kind: 'manual-review' } as const",
      },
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
      {
        t: ' ',
        s: "  if (order.totalUsd > MANUAL_REVIEW_ABOVE_USD) return { kind: 'manual-review' } as const",
      },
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
      {
        t: '+',
        s: '  // Live updates re-render the list: keep what the buyer already revealed instead of asking again.',
      },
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
      {
        t: '+',
        s: '  const grace = code.revealedAt && Date.now() - code.revealedAt.getTime() < 10 * 60_000',
      },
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
      {
        t: '+',
        s: "  if (daysSince(order.deliveredAt) > SELF_REFUND_DAYS) throw new RefundError('too-late')",
      },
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

/** getProduct feeds the cart: give it the badge the catalog list already has. */
const CART_REGION: Hunk = {
  id: 'h-cart-region',
  file: 'src/catalog/products.ts',
  module: 'catalog',
  header: '@@ -20,4 +20,5 @@',
  lines: [
    { t: ' ', s: '' },
    { t: ' ', s: 'export async function getProduct(sku: string) {' },
    { t: '-', s: '  return db.products.findUniqueOrThrow({ where: { sku } })' },
    { t: '+', s: '  const p = await db.products.findUniqueOrThrow({ where: { sku } })' },
    { t: '+', s: '  return { ...p, title: productTitle(p), regionBadge: p.region }' },
    { t: ' ', s: '}' },
  ],
}

const REGION_CARD = 'product card shows the region'
const REGION_CART = 'cart line shows the region'

const REGION_CARD_TEST = [
  `it('${REGION_CARD}', async () => {`,
  "  const [card] = await listProducts({ region: 'US' })",
  "  expect(card.regionBadge).toBe('US')",
  '})',
]
const REGION_CART_TEST = [
  '',
  `it('${REGION_CART}', async () => {`,
  "  const line = await getProduct('nimbus-50-us')",
  "  expect(line.regionBadge).toBe('US')",
  '})',
]

/** Tests for behaviour already on main. The code is not touched, so a test can come out red. */
const TESTS: Record<string, Written> = {
  'CHK-5': {
    hunks: [
      testHunk('chk-5', 'src/checkout/OrderStatus.test.tsx', 'checkout', 9, [
        "it('status page updates without a reload', async () => {",
        '  const page = render(<OrderStatus id={order.id} />)',
        "  server.push(order.id, { status: 'delivered' })",
        "  expect(await page.findByText('Delivered')).toBeVisible()",
        '})',
        '',
        "it('status page says how long a hold lasts', async () => {",
        '  const page = render(<OrderStatus id={held.id} />)',
        "  expect(await page.findByText('On hold for 30 minutes')).toBeVisible()",
        '})',
      ]),
    ],
    tests: [pass('status page updates without a reload'), pass('status page says how long a hold lasts')],
  },
  'CAT-4': {
    hunks: [
      testHunk('cat-4', 'src/catalog/stock.test.ts', 'catalog', 6, [
        "it('4 codes in total is out of stock, 5 is in stock', async () => {",
        '  stock(1, 3)',
        '  expect((await availability(nimbus50)).inStock).toBe(false)',
        '  stock(2, 3)',
        '  expect((await availability(nimbus50)).inStock).toBe(true)',
        '})',
      ]),
    ],
    tests: [pass('4 codes in total is out of stock, 5 is in stock')],
  },
  'ACC-3': {
    hunks: [
      testHunk('acc-3', 'src/accounts/buyer.test.ts', 'accounts', 14, [
        "it('an open chargeback stops new orders', () => {",
        '  expect(canOrder({ ...buyer, openChargebacks: 1 })).toBe(false)',
        '  expect(canOrder({ ...buyer, openChargebacks: 0 })).toBe(true)',
        '})',
      ]),
    ],
    tests: [pass('an open chargeback stops new orders')],
  },
  'CHK-4': {
    hunks: [
      testHunk('chk-4', 'src/checkout/order.test.ts', 'checkout', 7, [
        "it('an unpaid order expires after 15 minutes', async () => {",
        '  const { order } = await placeOrder(buyer.id, [sku])',
        "  expect(order.status).toBe('awaiting-payment')",
        '  expect(minutesUntil(order.expiresAt)).toBe(15)',
        '})',
      ]),
    ],
    tests: [pass('an unpaid order expires after 15 minutes')],
  },
  'RSK-5': {
    hunks: [
      testHunk('rsk-5', 'src/risk/blocking.test.ts', 'risk', 5, [
        "it('the 4th failed payment in an hour blocks for 24 hours', async () => {",
        '  for (let i = 0; i < 3; i++) await failPayment(buyer.id)',
        '  expect(await blockedFor(buyer.id)).toBe(0)',
        '  await failPayment(buyer.id)',
        '  expect(await blockedFor(buyer.id)).toBe(24)',
        '})',
      ]),
    ],
    tests: [pass('the 4th failed payment in an hour blocks for 24 hours')],
  },
  'RSK-8': {
    hunks: [
      testHunk('rsk-8', 'src/risk/trust.test.ts', 'risk', 12, [
        "it('trust is recalculated on a completed order and on a chargeback', async () => {",
        "  await events.emit('order.completed', { buyerId: buyer.id })",
        '  expect(await isTrusted(buyer.id)).toBe(true)',
        "  await events.emit('chargeback.received', { buyerId: buyer.id })",
        '  expect(await isTrusted(buyer.id)).toBe(false)',
        '})',
      ]),
    ],
    tests: [pass('trust is recalculated on a completed order and on a chargeback')],
  },
  'CHK-6': {
    hunks: [
      testHunk('chk-6', 'src/checkout/CheckoutSummary.test.tsx', 'checkout', 11, [
        "it('only trusted buyers see Instant delivery', () => {",
        "  expect(render(<CheckoutSummary order={order} buyer={trusted} />).queryByText('Instant delivery')).toBeVisible()",
        "  expect(render(<CheckoutSummary order={order} buyer={fresh} />).queryByText('Instant delivery')).toBeNull()",
        '})',
      ]),
    ],
    tests: [pass('only trusted buyers see Instant delivery')],
  },
}

/** CAT-5 promises the region in two places; the code shows it in one. */
function regionTests(p: Proposal): Written & { failing?: FailingTest } {
  const file = 'src/catalog/products.test.ts'
  if (!/\bcart\b/i.test(p.after))
    return { hunks: [testHunk('cat-5', file, 'catalog', 18, REGION_CARD_TEST)], tests: [pass(REGION_CARD)] }
  const both = testHunk('cat-5', file, 'catalog', 18, [...REGION_CARD_TEST, ...REGION_CART_TEST])
  if (p.kind === 'fix') return { hunks: [CART_REGION, both], tests: [pass(REGION_CARD), pass(REGION_CART)] }
  return {
    hunks: [both],
    tests: [pass(REGION_CARD), fail(REGION_CART)],
    failing: {
      reqId: 'CAT-5',
      test: REGION_CART,
      note: 'The product card shows the region, the cart does not: `getProduct` returns the card without its region badge.',
      codeWording: 'Region-locked cards show their region on the product card.',
    },
  }
}

/** PAY-3 reworded to what the code does: its test on main still expects the old amount. */
function thresholdTest(p: Proposal): Written {
  const amount = (text: string | undefined, or: string) => text?.match(/\$(\d+)/)?.[1] ?? or
  const lines = (usd: string) => [
    `it('3DS above $${usd}', async () => {`,
    `  expect((await authorize({ ...order, totalUsd: ${usd} })).threeDS).toBe(false)`,
    `  expect((await authorize({ ...order, totalUsd: ${Number(usd) + 1} })).threeDS).toBe(true)`,
  ]
  const now = amount(p.after, '100')
  return {
    hunks: [
      {
        id: 'h-test-pay-3',
        file: 'src/payments/authorize.test.ts',
        module: 'payments',
        header: '@@ -8,4 +8,4 @@',
        lines: [
          ...lines(amount(p.before, '50')).map((s) => ({ t: '-' as const, s })),
          ...lines(now).map((s) => ({ t: '+' as const, s })),
          { t: ' ', s: '})' },
        ],
      },
    ],
    tests: [pass(`3DS above $${now}`)],
  }
}

const writeTest = (p: Proposal): (Written & { failing?: FailingTest }) | null =>
  p.reqId === 'CAT-5' ? regionTests(p) : p.reqId === 'PAY-3' ? thresholdTest(p) : (TESTS[p.reqId] ?? null)

interface Written {
  hunks: Hunk[]
  tests: TestRef[]
}

/** What the agent writes for one requirement, given its current wording. */
function write(p: Proposal, all: Proposal[], decisions: Record<string, UnexplainedDecision>): Written | null {
  const text = p.after
  switch (p.reqId) {
    case 'RSK-6':
      return withTests([H.trust], 'src/risk/trust.test.ts', 'risk', 0, {
        'buyer with 3 orders and no chargebacks is trusted': [
          'await stats(buyer.id, { completed: 2, chargebacks: 0 })',
          'expect(await isTrusted(buyer.id)).toBe(false)',
          'await stats(buyer.id, { completed: 3, chargebacks: 0 })',
          'expect(await isTrusted(buyer.id)).toBe(true)',
        ],
        'one chargeback removes trust': [
          'await stats(buyer.id, { completed: 9, chargebacks: 1 })',
          'expect(await isTrusted(buyer.id)).toBe(false)',
        ],
      })
    case 'RSK-7': {
      // RSK-4 in the PR means it got an exception (override): trust is checked first. Otherwise manual review wins.
      const overridden = all.some((x) => x.reqId === 'RSK-4')
      const capped = /\$100 or less/.test(text)
      return withTests(
        [overridden ? H.holdTrustFirst : H.holdAfterReview],
        'src/risk/hold.test.ts',
        'risk',
        24,
        capped
          ? {
              'trusted buyer order of $100 is not held': [
                'expect(await holdFor({ ...order, totalUsd: 100 }, trusted)).toBeNull()',
              ],
              'trusted buyer order of $162 goes to manual review': [
                "expect((await holdFor({ ...order, totalUsd: 162 }, trusted))?.kind).toBe('manual-review')",
              ],
            }
          : { 'trusted buyer order is not held': ['expect(await holdFor(order, trusted)).toBeNull()'] },
        'rsk-7',
      )
    }
    case 'RSK-4':
      // Override: RSK-4 gets an exception for trusted buyers. Same hunk as RSK-7: one if-statement moved.
      return withTests(
        [H.holdTrustFirst],
        'src/risk/hold.test.ts',
        'risk',
        32,
        {
          'trusted buyer order of $162 is not held': [
            'expect(await holdFor({ ...order, totalUsd: 162 }, trusted)).toBeNull()',
          ],
        },
        'rsk-4',
      )
    case 'RSK-8':
      return { ...TESTS['RSK-8'], hunks: [H.trustRefresh, ...TESTS['RSK-8'].hunks] }
    case 'FUL-3': {
      const delivery = withTests([H.deliver, H.jobs], 'src/fulfillment/deliver.test.ts', 'fulfillment', 19, {
        'codes delivered on authorization webhook': [
          'await onAuthorized(order)',
          'expect(mail.sent(order.email)).toHaveLength(1)',
        ],
        'held order is not delivered': [
          'await onAuthorized(held)',
          'expect(mail.sent(held.email)).toHaveLength(0)',
        ],
      })
      if (decisions['h-reveal'] !== 'forbid') return delivery
      const status = withTests([H.status], 'src/checkout/OrderStatus.test.tsx', 'checkout', 9, {
        'status page keeps a revealed code after a live update': [
          'const page = render(<OrderStatus id={order.id} />)',
          "await page.click('Show code')",
          "server.push(order.id, { status: 'delivered' })",
          'expect(await page.findByText(code.value)).toBeVisible()',
        ],
      })
      return { hunks: [...delivery.hunks, ...status.hunks], tests: [...delivery.tests, ...status.tests] }
    }
    case 'FUL-5':
      return /10 minutes/.test(text)
        ? withTests([H.reveal], 'src/fulfillment/reveal.test.ts', 'fulfillment', 16, {
            'code can be revealed again within 10 minutes': [
              'await reveal(order.id, code.id)',
              'clock.tick(9 * 60_000)',
              'expect((await reveal(order.id, code.id)).revealed).toBe(true)',
              'clock.tick(2 * 60_000)',
              'expect((await reveal(order.id, code.id)).revealed).toBe(false)',
            ],
          })
        : null
    case 'CHK-6':
      return { ...TESTS['CHK-6'], hunks: [H.summary, ...TESTS['CHK-6'].hunks] }
    case 'PAY-3':
      // Its test is on main already and was right all along: it goes from red to green untouched.
      return p.kind === 'fix' ? { hunks: [H.threeDs], tests: [pass('3DS above $50')] } : null
    case 'CAT-5':
      return p.kind === 'fix' ? regionTests(p) : null
    case 'PAY-5':
      return withTests([H.selfRefund], 'src/payments/refund.test.ts', 'payments', 13, {
        'buyer refunds an unrevealed order within 14 days': [
          'await selfRefund({ ...order, deliveredAt: daysAgo(14) }, order.buyerId)',
          'expect(psp.refunds).toContain(order.paymentId)',
        ],
        'refund after 14 days is refused': [
          'const late = { ...order, deliveredAt: daysAgo(15) }',
          "await expect(selfRefund(late, order.buyerId)).rejects.toThrow('too-late')",
        ],
      })
    case 'ACC-5':
      return withTests([H.refundButton], 'src/accounts/OrderHistory.test.tsx', 'accounts', 12, {
        'refund button is hidden once a code is revealed': [
          "expect(render(<OrderHistory orders={[unrevealed]} />).queryByText('Refund')).toBeVisible()",
          "expect(render(<OrderHistory orders={[revealed]} />).queryByText('Refund')).toBeNull()",
        ],
      })
    default:
      return null
  }
}

/** Code and the tests that prove it, given as test name and body. The test file is part of the diff like any other. */
function withTests(
  code: Hunk[],
  file: string,
  module: Hunk['module'],
  line: number,
  specs: Record<string, string[]>,
  id = code[0].id,
): Written {
  const body = Object.entries(specs).flatMap(([name, lines], i) => [
    ...(i ? [''] : []),
    `it('${name}', async () => {`,
    ...lines.map((l) => `  ${l}`),
    '})',
  ])
  return { hunks: [...code, testHunk(id, file, module, line, body)], tests: Object.keys(specs).map(pass) }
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
  const failing: FailingTest[] = []
  for (const p of proposals) {
    if (p.needsTest) {
      const t = writeTest(p)
      code[p.reqId] = { hunkIds: t?.hunks.map((h) => h.id) ?? [], tests: t?.tests ?? [] }
      for (const h of t?.hunks ?? []) hunks.set(h.id, h)
      if (t?.failing) failing.push(t.failing)
      continue
    }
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
  const untested = proposals
    .filter((p) => p.needsCode || p.needsTest)
    .filter((p) => !code[p.reqId].tests.length)
    .map((p) => p.reqId)
  const files = new Set([...hunks.values()].map((h) => h.file)).size

  const checks: CheckRun[] = [
    {
      id: 'types',
      label: 'Types',
      status: 'pass',
      detail: `No type errors in ${files} changed file${files === 1 ? '' : 's'}.`,
    },
    failing.length
      ? {
          id: 'tests',
          label: 'Tests',
          status: 'fail',
          detail: `${failing.length} of ${newTests + existingTests} fails: ${failing.map((f) => f.reqId).join(', ')} was never tested, and the code on main does something else.`,
          reqIds: failing.map((f) => f.reqId),
        }
      : {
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
        : 'No behaviour changes: no code to write.',
    },
    untested.length
      ? {
          id: 'tested',
          label: 'Every requirement has a test',
          status: 'warn',
          detail: `${untested.join(', ')} ${untested.length === 1 ? 'has' : 'have'} no test. You can merge; it then waits in the Inbox as a finding, and an agent can write one.`,
          reqIds: untested,
        }
      : {
          id: 'tested',
          label: 'Every requirement has a test',
          status: 'pass',
          detail: 'Each one has at least one test.',
        },
    unexplained.length
      ? {
          id: 'explained',
          label: 'Every change is explained by a requirement',
          status: 'fail',
          detail: `${unexplained.length} change no requirement asked for, and it breaks ${unexplained.map((u) => u.touches).join(', ')} on main. No test caught it: none covers a second reveal.`,
          reqIds: unexplained.flatMap((u) => (u.touches ? [u.touches] : [])),
        }
      : {
          id: 'explained',
          label: 'Every change is explained by a requirement',
          status: 'pass',
          detail: 'Every changed line belongs to a requirement in this PR.',
        },
  ]

  return { code, hunks: [...hunks.values()], unexplained, failing, checks, existingTests }
}

/** FUL-5 widened to allow what the agent did, if a person decides to keep it. */
export const REVEAL_CAPTURE_WORDING =
  'A code is shown in full once, and again within 10 minutes of the first reveal; after that only its last 4 characters are shown.'
