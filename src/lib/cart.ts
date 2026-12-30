import type { Bill, CartLine, Unit } from '../types'

const safeNum = (v: number, fallback = 0) => (Number.isFinite(v) ? v : fallback)
const round2 = (n: number) => Math.round(n * 100) / 100

// 'g' unit: price is per kg, qty is in grams → amount = qty/1000 × price
// 'rupees' unit: qty IS the rupee amount → amount = qty
export const calcAmount = (l: { qty: number; price: number; unit: Unit }) => {
  const qty = safeNum(l.qty)
  const price = safeNum(l.price)
  const raw = l.unit === 'g' ? (qty / 1000) * price : l.unit === 'rupees' ? qty : qty * price
  return round2(raw)
}

export const lineAmount = calcAmount

export interface CartTotals {
  subtotal: number
  discountValue: number
  discountAmount: number
  total: number
}

export function computeTotals(
  lines: Pick<CartLine, 'qty' | 'price' | 'unit'>[],
  discountType: Bill['discountType'],
  rawDiscountValue: number,
): CartTotals {
  const subtotal = round2(lines.reduce((a, l) => a + calcAmount(l), 0))
  let discountValue = Math.max(0, safeNum(rawDiscountValue))
  if (discountType === 'pct') discountValue = Math.min(100, discountValue)
  if (discountType === 'none') discountValue = 0

  let discountAmount = 0
  if (discountType === 'pct') discountAmount = (subtotal * discountValue) / 100
  if (discountType === 'flat') discountAmount = discountValue
  discountAmount = Math.min(round2(discountAmount), subtotal)
  const total = Math.max(0, round2(subtotal - discountAmount))
  return { subtotal, discountValue, discountAmount, total }
}
