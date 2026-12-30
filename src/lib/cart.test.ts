import { describe, expect, it } from 'vitest'
import { calcAmount, computeTotals } from './cart'
import type { Unit } from '../types'

const line = (qty: number, price: number, unit: Unit) => ({ qty, price, unit })

describe('calcAmount', () => {
  it('multiplies qty by price for piece units', () => {
    expect(calcAmount(line(3, 250, 'piece'))).toBe(750)
  })

  it('prices grams per kilogram', () => {
    expect(calcAmount(line(500, 1200, 'g'))).toBe(600)
    expect(calcAmount(line(250, 1200, 'g'))).toBe(300)
  })

  it('treats rupees unit as a direct amount', () => {
    expect(calcAmount(line(450, 999, 'rupees'))).toBe(450)
  })

  it('rounds to two decimals and handles non-finite values', () => {
    expect(calcAmount(line(0.333, 10, 'piece'))).toBe(3.33)
    expect(calcAmount(line(Number.NaN, 100, 'piece'))).toBe(0)
    expect(calcAmount(line(2, Number.POSITIVE_INFINITY, 'piece'))).toBe(0)
  })
})

describe('computeTotals', () => {
  const cart = [line(2, 500, 'piece'), line(500, 800, 'g'), line(100, 1, 'rupees')]

  it('sums cart lines with mixed units', () => {
    const t = computeTotals(cart, 'none', 10)
    expect(t.subtotal).toBe(1500)
    expect(t.discountValue).toBe(0)
    expect(t.discountAmount).toBe(0)
    expect(t.total).toBe(1500)
  })

  it('applies percentage discounts and clamps to 100%', () => {
    expect(computeTotals(cart, 'pct', 10)).toMatchObject({
      discountAmount: 150,
      total: 1350,
    })
    expect(computeTotals(cart, 'pct', 250)).toMatchObject({
      discountValue: 100,
      discountAmount: 1500,
      total: 0,
    })
  })

  it('clamps flat discounts to the subtotal', () => {
    expect(computeTotals(cart, 'flat', 200)).toMatchObject({
      discountAmount: 200,
      total: 1300,
    })
    expect(computeTotals(cart, 'flat', 99999)).toMatchObject({
      discountAmount: 1500,
      total: 0,
    })
  })

  it('handles empty carts and negative discounts', () => {
    expect(computeTotals([], 'pct', 10)).toEqual({
      subtotal: 0,
      discountValue: 10,
      discountAmount: 0,
      total: 0,
    })
    expect(computeTotals(cart, 'flat', -50).total).toBe(1500)
  })
})
