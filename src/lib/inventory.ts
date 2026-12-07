import type { InventoryItem, StockUnit } from '../types'

export const PCS_PER_DOZEN = 12

const safeNum = (v: unknown, fallback = 0) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Convert a quantity in the given stock unit to an integer number of pieces. */
export function toPieces(qty: number, unit: StockUnit): number {
  const multiplier = unit === 'dozen' ? PCS_PER_DOZEN : 1
  return Math.max(0, Math.round(safeNum(qty) * multiplier))
}

/** Split a piece count into whole dozens and remaining pieces. */
export function splitStock(pcs: number): { dozens: number; pcs: number } {
  const total = Math.max(0, Math.round(safeNum(pcs)))
  return { dozens: Math.floor(total / PCS_PER_DOZEN), pcs: total % PCS_PER_DOZEN }
}

/** Human-readable stock, e.g. "3 dozen + 4 pcs", "3 dozen", "4 pcs", "0 pcs". */
export function formatStock(pcs: number): string {
  const { dozens, pcs: rest } = splitStock(pcs)
  if (dozens > 0 && rest > 0) return `${dozens} dozen + ${rest} pcs`
  if (dozens > 0) return `${dozens} dozen`
  return `${rest} pcs`
}

/** Price of a single piece when the entered price may be per piece or per dozen. */
export function pricePerPiece(price: number, unit: StockUnit): number {
  const p = Math.max(0, safeNum(price))
  return unit === 'dozen' ? p / PCS_PER_DOZEN : p
}

/** Price of a whole dozen when the entered price may be per piece or per dozen. */
export function pricePerDozen(price: number, unit: StockUnit): number {
  const p = Math.max(0, safeNum(price))
  return unit === 'dozen' ? p : p * PCS_PER_DOZEN
}

/** Margin/markup at per-piece prices. Always finite, even when prices are zero. */
export function itemMargin(
  i: Pick<InventoryItem, 'costPrice' | 'costUnit' | 'salePrice' | 'saleUnit'>,
): { costPcs: number; salePcs: number; profitPcs: number; marginPct: number; markupPct: number } {
  const costPcs = pricePerPiece(i.costPrice, i.costUnit)
  const salePcs = pricePerPiece(i.salePrice, i.saleUnit)
  const profitPcs = salePcs - costPcs
  const marginPct = salePcs > 0 ? (profitPcs / salePcs) * 100 : 0
  const markupPct = costPcs > 0 ? (profitPcs / costPcs) * 100 : 0
  return {
    costPcs,
    salePcs,
    profitPcs,
    marginPct: Number.isFinite(marginPct) ? marginPct : 0,
    markupPct: Number.isFinite(markupPct) ? markupPct : 0,
  }
}

/** Total inventory value at per-piece cost/sale prices. */
export function stockValue(items: InventoryItem[]): { cost: number; sale: number; profit: number } {
  let cost = 0
  let sale = 0
  for (const item of items) {
    const pcs = Math.max(0, Math.round(safeNum(item.stockPcs)))
    cost += pricePerPiece(item.costPrice, item.costUnit) * pcs
    sale += pricePerPiece(item.salePrice, item.saleUnit) * pcs
  }
  return { cost: round2(cost), sale: round2(sale), profit: round2(sale - cost) }
}

/** A low-stock alert is enabled when lowStockAt > 0 and stock has reached it. */
export function isLowStock(i: InventoryItem): boolean {
  return safeNum(i.lowStockAt) > 0 && safeNum(i.stockPcs) <= safeNum(i.lowStockAt)
}
