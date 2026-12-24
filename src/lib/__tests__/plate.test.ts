import { describe, expect, it } from 'vitest'
import {
  amountText,
  byTime,
  entryName,
  entryToItem,
  fuelOf,
  mostThatFits,
  parseEntryName,
  perPlate,
  plateFuel,
  plateIds,
  plateKey,
  qtyText,
  stepAmount,
  toItem,
  toNewEntries,
  type PlateFood,
} from '../plate'

const bread: PlateFood = { name: 'Eiwitarm brood', per100: 0.5, perServing: 0.2, serving: '1 snee (30 g)', source: 'library' }
const banana: PlateFood = { name: 'Banaan', per100: 1.1, perServing: 1.3, serving: '1 banaan (120 g)', source: 'library' }

describe('amounts', () => {
  it('counts portions and weight, precise to two decimals', () => {
    expect(fuelOf(banana, { kind: 'portion', qty: 1.5 })).toBe(1.95)
    expect(fuelOf(bread, { kind: 'weight', grams: 8 })).toBe(0.04)
    // Many small things add up instead of all rounding to nothing.
    const crumbs = Array.from({ length: 5 }, () => toItem(bread, { kind: 'weight', grams: 8 }))
    expect(plateFuel(crumbs)).toBe(0.2)
  })

  it('writes amounts the way a child reads them', () => {
    expect([0.25, 0.5, 1, 1.5, 2.75, 0.3].map(qtyText)).toEqual(['¼', '½', '1', '1½', '2¾', '0,3'])
    expect(amountText({ kind: 'weight', grams: 82.5 })).toBe('82,5 g')
  })

  it('steps to round values and stays in bounds', () => {
    expect(stepAmount({ kind: 'weight', grams: 83 }, 1)).toEqual({ kind: 'weight', grams: 85 })
    expect(stepAmount({ kind: 'weight', grams: 83 }, -1)).toEqual({ kind: 'weight', grams: 80 })
    expect(stepAmount({ kind: 'portion', qty: 0.75 }, 1)).toEqual({ kind: 'portion', qty: 1 })
    expect(stepAmount({ kind: 'portion', qty: 0.5 }, -1)).toEqual({ kind: 'portion', qty: 0.5 })
  })

  it('knows how much still fits', () => {
    expect(mostThatFits(banana, 'weight', 1)).toEqual({ kind: 'weight', grams: 90 })
    expect(mostThatFits(banana, 'portion', 2)).toEqual({ kind: 'portion', qty: 1.5 })
    expect(mostThatFits({ per100: 0, perServing: 0 }, 'weight', 1)).toBeNull()
    expect(mostThatFits(banana, 'weight', -1)).toEqual({ kind: 'weight', grams: 0 })
  })
})

describe('diary names', () => {
  it('round-trips product and amount', () => {
    for (const amount of [
      { kind: 'portion', qty: 1 },
      { kind: 'portion', qty: 1.5 },
      { kind: 'weight', grams: 82.5 },
    ] as const) {
      expect(parseEntryName(entryName('Meloen (galia/cantaloupe)', amount))).toEqual({
        name: 'Meloen (galia/cantaloupe)',
        amount,
      })
    }
  })

  it('never exceeds what the server accepts and keeps the amount', () => {
    const name = entryName('x'.repeat(200), { kind: 'weight', grams: 120 })
    expect(name).toHaveLength(120)
    expect(name.endsWith('(120 g)')).toBe(true)
  })

  it('puts a log back on the plate with the handbook product', () => {
    const find = (name: string) => (name === 'Banaan' ? banana : undefined)
    const item = entryToItem({ food_name: 'Banaan (90 g)', protein_grams: 1, source: 'library' }, find)
    expect(item).toMatchObject({ name: 'Banaan', serving: '1 banaan (120 g)', amount: { kind: 'weight', grams: 90 } })
  })

  it('keeps the logged value when the handbook changed since', () => {
    const item = entryToItem({ food_name: 'Banaan ×2', protein_grams: 4, source: 'library' }, () => banana)
    expect(item.perServing).toBe(2)
    expect(plateFuel([item])).toBe(4)
  })
})

describe('one plate, several rows', () => {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

  it('gives every row a valid id that shows the plate', () => {
    const ids = plateIds(16)
    expect(new Set(ids).size).toBe(16)
    for (const id of ids) expect(id).toMatch(uuid)
    expect(new Set(ids.map((id) => plateKey({ id: 'x', client_id: id }))).size).toBe(1)
    expect(plateKey({ id: 'x', client_id: plateIds(1)[0] })).not.toBe(plateKey({ id: 'x', client_id: ids[0] }))
  })

  it('counts a plate once, also next to older logs', () => {
    const rows = toNewEntries([toItem(bread), toItem(banana), toItem(bread)], 'breakfast', '2026-03-02').map((r) => ({
      ...r,
      id: r.client_id,
    }))
    const old = { id: 'a', client_id: null, date: '2026-03-02', meal_type: 'lunch' as const }
    expect(perPlate([...rows, old])).toHaveLength(2)
    // A part that was moved to another moment is a log of its own.
    expect(perPlate([rows[0], { ...rows[1], meal_type: 'snack' as const }])).toHaveLength(2)
  })

  it('keeps the order of the plate when all rows have the same time', () => {
    const at = '2026-03-02T08:00:00Z'
    const rows = plateIds(3).map((client_id) => ({ id: client_id, client_id, created_at: at }))
    expect([rows[2], rows[0], rows[1]].sort(byTime)).toEqual(rows)
  })
})
