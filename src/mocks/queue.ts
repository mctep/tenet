import type { Ask, Proposal, SemanticConflict, Source } from '../domain/types'

/**
 * What waits for the next merge, as said in agent sessions. Nothing here has code yet:
 * the sessions produced requirements, and code is written only for what a person picks.
 */
export const ASKS: Ask[] = [
  {
    sessionId: 'S-31',
    author: 'Maya Chen',
    agent: 'Claude Code',
    title: 'Instant delivery for returning buyers',
    ask: 'Returning buyers keep complaining that they wait every single time. If someone has 3 orders and never did a chargeback, give them the codes right away, no hold. Show them at checkout that it is instant. New buyers stay as they are.',
    at: '2026-12-11',
  },
  {
    sessionId: 'S-29',
    author: 'Jonas Weber',
    agent: 'Claude Code',
    title: 'Self-service refunds',
    ask: 'Support spends half the day refunding codes nobody opened. Let buyers refund an order themselves if they have not revealed any code, two weeks max. Put a button in the order history.',
    at: '2026-12-09',
  },
]

const said = (ask: Ask, quote: string): Source => ({
  kind: 'stated',
  author: ask.author,
  at: ask.at,
  sessionId: ask.sessionId,
  quote,
})
const [maya, jonas] = ASKS

export const ASK_PROPOSALS: Proposal[] = [
  {
    id: 'RSK-6',
    kind: 'added',
    reqId: 'RSK-6',
    module: 'risk',
    section: 'Holds',
    after: 'A buyer with 3 or more completed orders and no chargebacks is trusted.',
    source: said(maya, 'If someone has 3 orders and never did a chargeback'),
    dependsOn: ['ACC-3'],
    origin: 'S-31',
    needsCode: true,
  },
  {
    id: 'RSK-7',
    kind: 'added',
    reqId: 'RSK-7',
    module: 'risk',
    section: 'Holds',
    after: 'Orders from trusted buyers are never held.',
    source: said(maya, 'give them the codes right away, no hold'),
    dependsOn: ['RSK-6'],
    origin: 'S-31',
    needsCode: true,
  },
  {
    id: 'RSK-8',
    kind: 'added',
    reqId: 'RSK-8',
    module: 'risk',
    section: 'Holds',
    after: 'Trust is recalculated when an order completes and when a chargeback arrives.',
    source: {
      kind: 'inferred',
      agent: 'Claude Code',
      at: '2026-12-11',
      basis: 'The agent added this so trust does not go stale. Maya did not ask for it.',
    },
    dependsOn: ['RSK-6'],
    origin: 'S-31',
    needsCode: true,
  },
  {
    id: 'FUL-3',
    kind: 'modified',
    reqId: 'FUL-3',
    module: 'fulfillment',
    section: 'Delivery',
    before: 'Codes are delivered when the risk hold has ended and the payment is authorized.',
    after: 'Codes are delivered within a minute of the payment being authorized, unless the order is on a risk hold.',
    source: said(maya, 'give them the codes right away'),
    origin: 'S-31',
    needsCode: true,
  },
  {
    id: 'CHK-6',
    kind: 'added',
    reqId: 'CHK-6',
    module: 'checkout',
    section: 'Order',
    after: 'Trusted buyers see an `Instant delivery` label at checkout.',
    source: said(maya, 'Show them at checkout that it is instant'),
    dependsOn: ['RSK-6'],
    origin: 'S-31',
    needsCode: true,
  },
  {
    id: 'PAY-5',
    kind: 'added',
    reqId: 'PAY-5',
    module: 'payments',
    section: 'Refunds',
    after: 'A buyer can refund their own order within 14 days of delivery if none of its codes has been revealed.',
    source: said(jonas, 'Let buyers refund an order themselves if they have not revealed any code, two weeks max'),
    dependsOn: ['PAY-4'],
    origin: 'S-29',
    needsCode: true,
  },
  {
    id: 'ACC-5',
    kind: 'added',
    reqId: 'ACC-5',
    module: 'accounts',
    section: 'History',
    after: 'Orders the buyer can still refund have a `Refund` button in the order history.',
    source: said(jonas, 'Put a button in the order history.'),
    dependsOn: ['PAY-5'],
    origin: 'S-29',
    needsCode: true,
  },
]

/**
 * Found by checking the queue against main as it is today. Maya said RSK-7 on 11 Dec; RSK-4 landed
 * on 15 Dec after a chargeback wave. Both are fine alone. Together a trusted buyer's $162 order is
 * both "never held" and "held for manual review".
 */
export const CONFLICTS: SemanticConflict[] = [
  {
    id: 'C-1',
    ours: 'RSK-7',
    theirs: 'RSK-4',
    landedAt: '2026-12-15',
    collision: 'Both decide whether a trusted buyer’s order above $100 is held.',
    example:
      'A trusted buyer orders 3 × Nimbus 50 USD = $162. RSK-7 says deliver now. RSK-4 says send it to manual review.',
    suggestion: 'Orders of $100 or less from trusted buyers are never held.',
    overrideTheirs: 'Orders above $100 are held for manual review, unless the buyer is trusted.',
  },
]
