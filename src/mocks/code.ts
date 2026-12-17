import type { SourceFile } from '../domain/types'

/** Source files of kardz on main. Requirements point into them by anchor text (see requirements.ts). */
export const FILES: SourceFile[] = [
  // ── catalog ───────────────────────────────────────────────────────────
  {
    path: 'src/catalog/products.ts',
    module: 'catalog',
    content: `import { db } from '../db'
import type { Brand, Region } from './types'

export interface Product {
  sku: string
  brand: Brand
  faceValue: number
  currency: string
  region: Region
}

export function productTitle(p: Product): string {
  return \`\${p.brand} \${p.faceValue} \${p.currency} (\${p.region})\`
}

export async function listProducts(filter: { brand?: Brand; region?: Region }) {
  const rows = await db.products.findMany({ where: filter, orderBy: ['brand', 'faceValue'] })
  return rows.map((p) => ({ ...p, title: productTitle(p), regionBadge: p.region }))
}

export async function getProduct(sku: string) {
  return db.products.findUniqueOrThrow({ where: { sku } })
}
`,
  },
  {
    path: 'src/catalog/pricing.ts',
    module: 'catalog',
    content: `import { rates } from '../fx'
import type { Product } from './products'

const MARKUP: Record<string, number> = {
  Nimbus: 0.08,
  Pixelport: 0.1,
  Arcadia: 0.12,
}

export function price(p: Product): number {
  const markup = Math.min(Math.max(MARKUP[p.brand] ?? 0.1, 0), 0.12)
  return round2(p.faceValue * (1 + markup))
}

export function displayPrice(p: Product, buyerCurrency: string) {
  const charged = price(p)
  if (buyerCurrency === p.currency) return { charged, shown: charged, currency: p.currency }
  const shown = round2(charged * rates.today(p.currency, buyerCurrency))
  return { charged, shown, currency: buyerCurrency }
}

const round2 = (n: number) => Math.round(n * 100) / 100
`,
  },
  {
    path: 'src/catalog/stock.ts',
    module: 'catalog',
    content: `import { suppliers } from '../fulfillment/suppliers'
import type { Product } from './products'

const LOW_STOCK = 5

export async function availability(p: Product) {
  const counts = await Promise.all(suppliers.map((s) => s.stock(p.sku)))
  const total = counts.reduce((a, b) => a + b, 0)
  return { inStock: total >= LOW_STOCK, total }
}
`,
  },

  // ── accounts ──────────────────────────────────────────────────────────
  {
    path: 'src/accounts/signin.ts',
    module: 'accounts',
    content: `import { mail } from '../mail'
import { codes, sessions } from './store'

export async function requestCode(email: string) {
  const code = codes.create(email, { ttlMinutes: 10, digits: 6 })
  await mail.send(email, 'signin-code', { code })
}

export async function verifyCode(email: string, code: string) {
  if (!codes.consume(email, code)) throw new SignInError('invalid-code')
  return sessions.create(email)
}

export class SignInError extends Error {}
`,
  },
  {
    path: 'src/accounts/buyer.ts',
    module: 'accounts',
    content: `import { db } from '../db'

export interface Buyer {
  id: string
  email: string
  region: string | null
  openChargebacks: number
}

export async function setRegionFromPayment(buyer: Buyer, country: string) {
  if (buyer.region) return buyer
  return db.buyers.update({ where: { id: buyer.id }, data: { region: country } })
}

export function canOrder(buyer: Buyer) {
  return buyer.openChargebacks === 0
}

export async function orderHistory(buyerId: string) {
  const orders = await db.orders.findMany({ where: { buyerId }, include: { codes: true } })
  return orders.map((o) => ({
    ...o,
    codes: o.codes.map((c) => '•••• ' + c.value.slice(-4)),
  }))
}
`,
  },

  // ── checkout ──────────────────────────────────────────────────────────
  {
    path: 'src/checkout/cart.ts',
    module: 'checkout',
    content: `import type { Buyer } from '../accounts/buyer'
import type { Product } from '../catalog/products'
import { spentToday } from './ledger'

export const MAX_ITEMS = 5
export const DAILY_LIMIT_USD = 500

export function addToCart(cart: Product[], p: Product, buyer: Buyer) {
  if (cart.length >= MAX_ITEMS) throw new CartError('too-many-items')
  if (buyer.region && p.region !== buyer.region) throw new CartError('wrong-region')
  return [...cart, p]
}

export async function checkLimit(buyer: Buyer, totalUsd: number) {
  const spent = await spentToday(buyer.id)
  if (spent + totalUsd > DAILY_LIMIT_USD) throw new CartError('daily-limit')
}

export class CartError extends Error {}
`,
  },
  {
    path: 'src/checkout/order.ts',
    module: 'checkout',
    content: `import { db } from '../db'
import { scoreOrder } from '../risk/score'
import { authorize } from '../payments/authorize'

const PAY_WITHIN_MIN = 15

export async function placeOrder(buyerId: string, items: string[]) {
  const order = await db.orders.create({
    data: { buyerId, items, status: 'awaiting-payment', expiresAt: minutesFromNow(PAY_WITHIN_MIN) },
  })
  const risk = await scoreOrder(order)
  if (risk.decision === 'decline') return db.orders.update({ where: { id: order.id }, data: { status: 'declined' } })
  return { order, payment: await authorize(order) }
}

const minutesFromNow = (m: number) => new Date(Date.now() + m * 60_000)
`,
  },
  {
    path: 'src/checkout/OrderStatus.tsx',
    module: 'checkout',
    content: `import { useOrder } from './useOrder'

export function OrderStatus({ id }: { id: string }) {
  const order = useOrder(id, { live: true })
  return (
    <section>
      <h1>Order {order.number}</h1>
      <StatusLine status={order.status} holdUntil={order.holdUntil} />
      <CodeList codes={order.codes} />
    </section>
  )
}
`,
  },

  // ── payments ──────────────────────────────────────────────────────────
  {
    path: 'src/payments/authorize.ts',
    module: 'payments',
    content: `import { psp } from './psp'
import type { Order } from '../checkout/types'

const THREE_DS_ABOVE_USD = 100

export async function authorize(order: Order) {
  const needs3ds = order.totalUsd > THREE_DS_ABOVE_USD
  return psp.authorize({ amount: order.total, currency: order.currency, threeDS: needs3ds })
}

export async function capture(order: Order) {
  if (order.status !== 'delivered') throw new Error('capture before delivery')
  return psp.capture(order.paymentId)
}

export async function voidAuthorization(order: Order) {
  return psp.void(order.paymentId)
}
`,
  },
  {
    path: 'src/payments/refund.ts',
    module: 'payments',
    content: `import { psp } from './psp'
import type { Order } from '../checkout/types'

export async function refund(order: Order) {
  if (order.codes.some((c) => c.revealedAt)) throw new RefundError('code-revealed')
  return psp.refund(order.paymentId, order.total)
}

export class RefundError extends Error {}
`,
  },

  // ── risk ──────────────────────────────────────────────────────────────
  {
    path: 'src/risk/score.ts',
    module: 'risk',
    content: `import { signals } from './signals'
import type { Order } from '../checkout/types'

const DECLINE_ABOVE = 70

export async function scoreOrder(order: Order) {
  const s = await signals(order)
  const score = clamp(s.ipMismatch * 30 + s.newDevice * 20 + s.velocity * 35 + s.cardAge * 15, 0, 100)
  return { score, decision: score > DECLINE_ABOVE ? 'decline' : 'accept' } as const
}

const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi)
`,
  },
  {
    path: 'src/risk/hold.ts',
    module: 'risk',
    content: `import type { Buyer } from '../accounts/buyer'
import type { Order } from '../checkout/types'
import { completedOrders } from './history'

const FIRST_ORDER_HOLD_MIN = 30
const MANUAL_REVIEW_ABOVE_USD = 100

export async function holdFor(order: Order, buyer: Buyer) {
  if (order.totalUsd > MANUAL_REVIEW_ABOVE_USD) return { kind: 'manual-review' } as const

  const previous = await completedOrders(buyer.id)
  if (previous === 0) return { kind: 'timer', minutes: FIRST_ORDER_HOLD_MIN } as const

  return null
}
`,
  },
  {
    path: 'src/risk/blocking.ts',
    module: 'risk',
    content: `import { failedPayments, block } from './store'

export async function onPaymentFailed(buyerId: string) {
  const fails = await failedPayments(buyerId, { withinMinutes: 60 })
  if (fails > 3) await block(buyerId, { hours: 24 })
}
`,
  },

  // ── fulfillment ───────────────────────────────────────────────────────
  {
    path: 'src/fulfillment/source.ts',
    module: 'fulfillment',
    content: `import { primary, fallback } from './suppliers'
import type { Order } from '../checkout/types'

export async function buyCodes(order: Order) {
  if (order.paymentStatus !== 'authorized') throw new Error('not authorized')
  try {
    return await primary.buy(order.items)
  } catch (err) {
    log.warn('primary supplier failed, trying fallback', err)
    return fallback.buy(order.items)
  }
}
`,
  },
  {
    path: 'src/fulfillment/deliver.ts',
    module: 'fulfillment',
    content: `import { holdFor } from '../risk/hold'
import { capture, voidAuthorization } from '../payments/authorize'
import { buyCodes } from './source'
import { vault } from './vault'
import { mail } from '../mail'

export async function deliver(order: Order, buyer: Buyer) {
  const hold = await holdFor(order, buyer)
  if (hold) return schedule(order, hold)
  if (order.paymentStatus !== 'authorized') return

  try {
    const codes = await buyCodes(order)
    await vault.store(order.id, codes)
  } catch {
    await voidAuthorization(order)
    return markFailed(order)
  }

  await capture(order)
  await mail.send(order.email, 'codes-ready', { orderNumber: order.number })
}
`,
  },
  {
    path: 'src/fulfillment/reveal.ts',
    module: 'fulfillment',
    content: `import { vault } from './vault'

export async function reveal(orderId: string, codeId: string) {
  const code = await vault.get(orderId, codeId)
  if (code.revealedAt) return { value: mask(code.value), revealed: false }

  const value = await vault.decrypt(code)
  await vault.markRevealed(code.id, new Date())
  return { value, revealed: true }
}

const mask = (v: string) => '•••• ' + v.slice(-4)
`,
  },
]

export const fileByPath = Object.fromEntries(FILES.map((f) => [f.path, f]))
