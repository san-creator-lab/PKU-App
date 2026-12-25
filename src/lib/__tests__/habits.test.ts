import { describe, expect, it } from 'vitest'
import type { FoodEntry, MealType } from '../backend/types'
import { usualFoods, usualPlates } from '../habits'
import { doubtAbout, reviewLogs } from '../logCheck'
import { toItem, type PlateFood } from '../plate'

const TODAY = '2026-03-10'
let n = 0
function row(date: string, meal: MealType, name: string, grams: number, time = '08:00', extra: Partial<FoodEntry> = {}): FoodEntry {
  const id = `00000000-0000-4000-8000-${String(++n).padStart(10, '0')}00`
  return {
    id, client_id: id, family_id: 'f', logged_by: 'max', food_name: name, protein_grams: grams, meal_type: meal, source: 'library',
    photo_url: null, date, created_at: `${date}T${time}:00.000Z`, updated_at: `${date}T${time}:00.000Z`, ...extra,
  }
}
const loprofin: PlateFood = { name: 'Loprofin Gesneden witbrood', per100: 0.4, perServing: 0.1, serving: '1 snee (30 g)', source: 'library' }
const find = (name: string) => (name === loprofin.name ? loprofin : undefined)

describe('usual food', () => {
  const entries = [
    row('2026-03-07', 'breakfast', 'Loprofin Gesneden witbrood ×2', 0.2),
    row('2026-03-07', 'breakfast', 'Jam / marmelade', 0.1),
    row('2026-03-08', 'breakfast', 'Eiwitarme pannenkoek ×2', 0.6),
    row('2026-03-09', 'breakfast', 'Jam / marmelade', 0.1),
    row('2026-03-09', 'breakfast', 'Loprofin Gesneden witbrood ×2', 0.2),
    row('2026-03-09', 'dinner', 'Friet (150 g)', 4.95),
  ]

  it('offers yesterday first and counts a repeated breakfast once', () => {
    const plates = usualPlates(entries, 'breakfast', TODAY, find)
    expect(plates.map((p) => [p.label, p.count, p.fuel])).toEqual([
      ['Gisteren', 2, 0.3],
      ['Zondag', 1, 0.6],
    ])
    expect(plates[0].items.map((i) => i.name)).toEqual(['Jam / marmelade', 'Loprofin Gesneden witbrood'])
  })

  it('ranks products by moment, frequency and freshness, with the last amount', () => {
    const [first, second] = usualFoods(entries, 'breakfast', TODAY, find)
    expect([first.food.name, second.food.name].sort()).toEqual(['Jam / marmelade', 'Loprofin Gesneden witbrood'])
    const bread = [first, second].find((h) => h.food.name.startsWith('Loprofin'))!
    expect(bread.amount).toEqual({ kind: 'portion', qty: 2 })
    expect(bread.food.serving).toBe('1 snee (30 g)')
    expect(usualFoods(entries, 'dinner', TODAY, find)[0].food.name).not.toBe('Eiwitarme pannenkoek')
  })

  it('has nothing to offer a new family', () => {
    expect(usualPlates([], 'lunch', TODAY, find)).toEqual([])
    expect(usualFoods([], 'lunch', TODAY, find)).toEqual([])
  })
})

describe('doubtAbout', () => {
  const ctx = { today: [], meal: 'lunch' as const, history: [], limit: 8 }
  const banana: PlateFood = { name: 'Banaan', per100: 1.1, perServing: 1.3, serving: '', source: 'library' }

  it('spots a slip with the comma', () => {
    expect(doubtAbout(toItem({ ...banana, source: 'manual', per100: 52 }, { kind: 'weight', grams: 10 }), ctx)).toBe('label')
    expect(doubtAbout(toItem(banana, { kind: 'weight', grams: 1200 }), ctx)).toBe('weight')
  })

  it('compares with what is usual for this product', () => {
    const history = [row('2026-03-01', 'lunch', 'Banaan (60 g)', 0.7), row('2026-03-02', 'lunch', 'Banaan (70 g)', 0.8)]
    expect(doubtAbout(toItem(banana, { kind: 'weight', grams: 300 }), { ...ctx, history })).toBe('weight')
    expect(doubtAbout(toItem(banana, { kind: 'weight', grams: 110 }), { ...ctx, history })).toBeNull()
  })

  it('asks about the same thing twice, only at the same moment', () => {
    const today = [row(TODAY, 'lunch', 'Banaan', 1.3)]
    expect(doubtAbout(toItem(banana), { ...ctx, today })).toBe('again')
    expect(doubtAbout(toItem(banana), { ...ctx, today, meal: 'snack' })).toBeNull()
  })
})

describe('reviewLogs', () => {
  const base = { heroId: 'max', limit: 8, today: TODAY, checked: new Set<string>() }
  const usual = ['2026-03-05', '2026-03-06', '2026-03-07', '2026-03-08'].map((d) => row(d, 'breakfast', loprofin.name, 0.1))

  it('finds ordinary bread where it is always low-protein bread', () => {
    const white = row(TODAY, 'breakfast', 'Wit brood', 3)
    expect(reviewLogs({ ...base, entries: [...usual, white] })).toEqual([{ entry: white, reason: 'other', usual: loprofin.name }])
  })

  it('finds a double tap, but not two parts of one plate or a second helping later', () => {
    const one = row(TODAY, 'snack', 'Banaan', 1.3, '15:00')
    const two = row(TODAY, 'snack', 'Banaan', 1.3, '15:03')
    const later = row(TODAY, 'dinner', 'Banaan', 1.3, '18:00')
    expect(reviewLogs({ ...base, entries: [one, two, later] }).map((r) => [r.entry.id, r.reason])).toEqual([[two.id, 'double']])
  })

  it('finds an amount far above normal and a big log without comparison', () => {
    const history = ['2026-03-01', '2026-03-02', '2026-03-03'].map((d) => row(d, 'dinner', 'Friet', 1.6))
    const much = row(TODAY, 'dinner', 'Friet ×3', 4.7)
    const big = row(TODAY, 'lunch', 'Iets van oma', 5)
    expect(reviewLogs({ ...base, entries: [...history, much, big] }).map((r) => r.reason).sort()).toEqual(['amount', 'big'])
  })

  it('leaves out what parents wrote, what was approved and old days', () => {
    const big = row(TODAY, 'lunch', 'Iets van oma', 5)
    expect(reviewLogs({ ...base, entries: [big], checked: new Set([big.id]) })).toEqual([])
    expect(reviewLogs({ ...base, entries: [{ ...big, logged_by: 'mama' }] })).toEqual([])
    expect(reviewLogs({ ...base, entries: [{ ...big, date: '2026-03-07' }] })).toEqual([])
    expect(reviewLogs({ ...base, entries: usual })).toEqual([])
  })
})
