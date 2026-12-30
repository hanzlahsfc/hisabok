import { describe, expect, it } from 'vitest'
import {
  formatStock,
  isLowStock,
  itemMargin,
  pricePerDozen,
  pricePerPiece,
  splitStock,
  stockValue,
  toPieces,
} from './inventory'
import type { InventoryItem } from '../types'

const item = (overrides: Partial<InventoryItem> = {}): InventoryItem => ({
  id: 'i1',
  name: 'Good Day Biscuits',
  sku: 'GD-1',
  stockPcs: 24,
  costPrice: 600,
  costUnit: 'dozen',
  salePrice: 60,
  saleUnit: 'piece',
  lowStockAt: 6,
  notes: '',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
})

describe('unit conversion', () => {
  it('converts dozens to pieces', () => {
    expect(toPieces(2, 'dozen')).toBe(24)
    expect(toPieces(5, 'piece')).toBe(5)
    expect(toPieces(-3, 'dozen')).toBe(0)
  })

  it('splits and formats stock as dozens plus pieces', () => {
    expect(splitStock(28)).toEqual({ dozens: 2, pcs: 4 })
    expect(formatStock(28)).toBe('2 dozen + 4 pcs')
    expect(formatStock(24)).toBe('2 dozen')
    expect(formatStock(5)).toBe('5 pcs')
    expect(formatStock(0)).toBe('0 pcs')
  })

  it('computes per-piece and per-dozen prices', () => {
    expect(pricePerPiece(600, 'dozen')).toBe(50)
    expect(pricePerPiece(60, 'piece')).toBe(60)
    expect(pricePerDozen(60, 'piece')).toBe(720)
    expect(pricePerDozen(600, 'dozen')).toBe(600)
  })
})

describe('inventory math', () => {
  it('computes margin and markup from mixed units', () => {
    const m = itemMargin(item())
    expect(m.costPcs).toBe(50)
    expect(m.salePcs).toBe(60)
    expect(m.profitPcs).toBe(10)
    expect(m.marginPct).toBeCloseTo(16.6667, 3)
    expect(m.markupPct).toBeCloseTo(20, 5)
  })

  it('returns finite margins when prices are zero', () => {
    const m = itemMargin(item({ costPrice: 0, salePrice: 0 }))
    expect(m.marginPct).toBe(0)
    expect(m.markupPct).toBe(0)
  })

  it('values stock at per-piece cost and sale prices', () => {
    const v = stockValue([
      item({ stockPcs: 24 }),
      item({ id: 'i2', stockPcs: 10, costPrice: 30, costUnit: 'piece', salePrice: 50, saleUnit: 'piece' }),
    ])
    expect(v).toEqual({ cost: 1500, sale: 1940, profit: 440 })
  })

  it('flags low stock only when threshold is enabled', () => {
    expect(isLowStock(item({ stockPcs: 6, lowStockAt: 6 }))).toBe(true)
    expect(isLowStock(item({ stockPcs: 7, lowStockAt: 6 }))).toBe(false)
    expect(isLowStock(item({ stockPcs: 0, lowStockAt: 0 }))).toBe(false)
  })
})
