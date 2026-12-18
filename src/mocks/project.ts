import type { Module, Session } from '../domain/types'

/**
 * Synthetic project "kardz": an online shop for prepaid game cards (wallet top-up codes).
 * Card brands are made up: Nimbus, Pixelport, Arcadia.
 */
export const PROJECT = { name: 'kardz', repo: 'kardz/shop', main: 'main' }

export const MODULES: Module[] = [
  {
    id: 'checkout',
    name: 'Checkout',
    path: 'src/checkout',
    summary: 'Cart, order limits and the order status page. Where a buyer turns a choice into an order.',
    owner: 'Maya Chen',
    sections: ['Cart', 'Limits', 'Order'],
    pos: { col: 1, row: 0 },
  },
  {
    id: 'catalog',
    name: 'Catalog',
    path: 'src/catalog',
    summary: 'Which cards exist, what they cost and whether they can be bought right now.',
    owner: 'Jonas Weber',
    sections: ['Products', 'Pricing', 'Stock'],
    pos: { col: 0, row: 1 },
  },
  {
    id: 'risk',
    name: 'Risk',
    path: 'src/risk',
    summary: 'Decides whether an order can go through now, later, or not at all.',
    owner: 'Alex Kim',
    sections: ['Scoring', 'Holds', 'Blocking'],
    pos: { col: 2, row: 1 },
  },
  {
    id: 'fulfillment',
    name: 'Fulfillment',
    path: 'src/fulfillment',
    summary: 'Buys codes from suppliers, stores them and hands them to the buyer.',
    owner: 'Maya Chen',
    sections: ['Sourcing', 'Delivery', 'Reveal'],
    pos: { col: 1, row: 1 },
  },
  {
    id: 'accounts',
    name: 'Accounts',
    path: 'src/accounts',
    summary: 'Who the buyer is, where they are and what they bought before.',
    owner: 'Jonas Weber',
    sections: ['Sign-in', 'Region', 'History'],
    pos: { col: 0, row: 2 },
  },
  {
    id: 'payments',
    name: 'Payments',
    path: 'src/payments',
    summary: 'Authorizes, captures, voids and refunds card payments.',
    owner: 'Alex Kim',
    sections: ['Authorization', 'Refunds'],
    pos: { col: 2, row: 2 },
  },
]

export const moduleById = Object.fromEntries(MODULES.map((m) => [m.id, m])) as Record<
  Module['id'],
  Module
>

export const SESSIONS: Session[] = [
  { id: 'S-12', author: 'Jonas Weber', agent: 'Claude Code', title: 'Catalog and pricing', at: '2026-09-03', ask: "Let’s set up the catalog. Every card is brand + amount + region, and the title should just say that, like \"Nimbus 50 USD (US)\". Pricing is markup per brand, never above 12% — above that people go to the official store. And make the region impossible to miss, we get refund requests from people who bought the wrong one." },
  { id: 'S-14', author: 'Maya Chen', agent: 'Claude Code', title: 'Checkout limits', at: '2026-09-10', ask: "Checkout needs limits. Five cards per order max. You can only buy cards for your own region, otherwise they will not activate. And a daily cap, 500 dollars." },
  { id: 'S-17', author: 'Alex Kim', agent: 'Codex', title: 'Risk scoring v1', at: '2026-09-24', ask: "Let’s do risk properly. Score every order 0 to 100 before we even talk to the payment provider. If it is above 70 just decline. And first orders are where the fraud is. Hold them 30 minutes, most stolen cards get reported by then." },
  { id: 'S-19', author: 'Maya Chen', agent: 'Claude Code', title: 'Supplier fallback', at: '2026-10-08', ask: "Suppliers keep failing us, so some rules. Never buy a code before the money is authorized, we are not a bank. If the main supplier is down, try the backup once. Not in a loop. Deliver when the hold is over and the payment is authorized, in that order. And send an email when it is ready but no codes in the email, mailboxes get hacked." },
  { id: 'S-22', author: 'Jonas Weber', agent: 'Claude Code', title: 'Passwordless sign-in', at: '2026-10-15', ask: "Sign-in: no passwords at all. Email, 6 digits, valid for ten minutes. And the buyer’s region = country of the first card that worked. Not editable, that is the whole point." },
  { id: 'S-25', author: 'Alex Kim', agent: 'Codex', title: 'Payment flow', at: '2026-10-29', ask: "Payment flow: authorize up front, capture only when the codes are actually delivered. If we cannot deliver, void it, the customer must never pay for nothing. 3DS for anything over 50. And refund only if the code was never shown, otherwise it is free money." },
  { id: 'S-28', author: 'Maya Chen', agent: 'Claude Code', title: 'One-time reveal', at: '2026-11-12', ask: "Codes leak from screenshots. Show the full code exactly once. After that, last four characters only. Same in the history: in the history only the last four characters, the full code is shown once and that is it." },
  { id: 'S-29', author: 'Jonas Weber', agent: 'Claude Code', title: 'Self-service refunds', at: '2026-12-09', ask: "Support spends half the day refunding codes nobody opened. Let buyers refund an order themselves if they have not revealed any code, two weeks max. Put a button in the order history." },
  { id: 'S-30', author: 'Alex Kim', agent: 'Codex', title: 'Chargeback wave', at: '2026-12-15', ask: "Rule change after last week’s chargebacks: anything above 100 dollars goes to manual review. No exceptions, also for old customers." },
  { id: 'S-31', author: 'Maya Chen', agent: 'Claude Code', title: 'Instant delivery', at: '2026-12-11', ask: "Returning buyers keep complaining that they wait every single time. If someone has 3 orders and never did a chargeback, give them the codes right away, no hold. Show them at checkout that it is instant. New buyers stay as they are." },
]

export const sessionById = Object.fromEntries(SESSIONS.map((s) => [s.id, s]))

/**
 * Merges that brought an agent's descriptions of existing code onto main. kardz had code before it had
 * requirements; an agent read main, a part at a time, and wrote down what the code does. Nothing in the code
 * changed, so each merge only accepted that the descriptions match the code, not that the behaviour is intended.
 * Newest first.
 */
export const DESCRIBE_PRS = [
  {
    id: 'PR-19',
    title: 'Describe checkout and risk as they are',
    agent: 'Claude Code',
    mergedBy: 'Maya Chen',
    at: '2026-11-27',
  },
  {
    id: 'PR-12',
    title: 'Describe catalog and accounts as they are',
    agent: 'Claude Code',
    mergedBy: 'Sam Ortiz',
    at: '2026-11-20',
  },
]

export const describePrById = Object.fromEntries(DESCRIBE_PRS.map((p) => [p.id, p]))

/** The signed-in reviewer. */
export const ME = 'Sam Ortiz'
/** "Today" for the demo. */
export const TODAY = '2026-12-17'
