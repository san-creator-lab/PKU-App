import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { formerFoodValues } from '../data/formerFoodValues'
import { seedFoods } from '../data/seedFoods'
import { readItems } from '../dayPlan'
import { usualFoods, usualPlates } from '../habits'
import { asPlateFood, entryToItem, entryToRepeat, itemFuel, type PlateFood } from '../plate'

const sql = readFileSync('supabase/migrations/20260713100011_nevo_food_values.sql', 'utf8')
const rows = [...sql.matchAll(/^\s*\('((?:[^']|'')+)', ([\d.]+), ([\d.]+)\),? -- NEVO (\d+) (.+)$/gm)].map((m) => ({
  name: m[1], per100: Number(m[2]), portion: Number(m[3]), code: Number(m[4]), nevo: m[5],
}))
const table = new Map(
  (JSON.parse(readFileSync('public/data/nevo-2025.json', 'utf8')) as { items: [number, string, number, number][] }).items.map((i) => [i[0], i]),
)
const library = seedFoods.map((f, i): PlateFood => asPlateFood({ id: `${i}`, ...f }))
const find = (name: string) => library.find((f) => f.name.toLowerCase() === name.toLowerCase())

describe('library values from the RIVM table', () => {
  it('reads every row of the migration', () => {
    expect(rows).toHaveLength(67)
    expect(Object.keys(formerFoodValues)).toHaveLength(67)
  })
  it.each(rows)('$name is NEVO $code', ({ name, per100, portion, code, nevo }) => {
    expect(table.get(code)?.[1]).toBe(nevo)
    expect(per100).toBe(table.get(code)?.[3])
    const food = seedFoods.find((f) => f.name === name)!
    expect(food).toMatchObject({ protein_per_100g: per100, protein_per_serving: portion })
    const weight = Number(/([\d.,]+)\s*(?:g|ml)\b/.exec(food.serving_description)![1].replace(',', '.'))
    expect(Math.abs(portion - (weight * per100) / 100)).toBeLessThanOrEqual(0.0501)
    expect(portion).toBeGreaterThan(0)
  })
})

describe('eating something again after a correction', () => {
  const log = (food_name: string, protein_grams: number, source: 'library' | 'manual' = 'library') => ({
    id: food_name, client_id: null, food_name, protein_grams, source, meal_type: 'lunch' as const, date: '2026-12-20', created_at: '2026-12-20T12:00:00Z',
  })
  it('uses the new value for portions and for weighed food', () => {
    expect(itemFuel(entryToRepeat(log('Beschuit ×2', 2), find))).toBe(2.8)
    expect(itemFuel(entryToRepeat(log('Rozijnen (50 g)', 1.15), find))).toBe(1.55)
  })
  it('reaches the tiles and the plates to repeat', () => {
    const history = [log('Beschuit ×2', 2)]
    expect(usualFoods(history, 'lunch', '2026-12-21', find)[0].food.perServing).toBe(1.4)
    expect(usualPlates(history, 'lunch', '2026-12-21', find)[0].fuel).toBe(2.8)
  })
  it('keeps a value somebody took from the pack', () => {
    expect(itemFuel(entryToRepeat(log('Kokosyoghurt', 0.8), find))).toBe(0.8)
    expect(itemFuel(entryToRepeat(log('Kokosyoghurt', 0.5, 'manual'), find))).toBe(0.5)
  })
  it('leaves the log itself alone when it is corrected in the diary', () => {
    expect(itemFuel(entryToItem(log('Beschuit ×2', 2), find))).toBe(2)
  })
  it('renews laid-out and named meals, not what a parent filled in', () => {
    const stored = { name: 'Beschuit', per100: 10, perServing: 1, serving: '1 beschuit (10 g)', source: 'library', amount: { kind: 'portion', qty: 2 } }
    expect(readItems([stored]).map(itemFuel)).toEqual([2.8])
    expect(readItems([{ ...stored, source: 'manual' }, { ...stored, perServing: 1.2 }]).map(itemFuel)).toEqual([2, 2.4])
  })
})
