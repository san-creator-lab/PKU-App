import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { seedFoods } from '../data/seedFoods'
import { foodGlyph } from '../foodGlyph'
import { listNL } from '../format'
import { reviewLogs } from '../logCheck'
import { readMeal, withTable } from '../mealText'
import { readableName } from '../nevo'
import { isStillAhead } from '../nextUp'
import { asPlateFood, toItem, type PlateFood } from '../plate'

const library = seedFoods.map((f) => asPlateFood(f as never))
const raw = JSON.parse(readFileSync('public/data/nevo-2025.json', 'utf8')) as {
  groups: string[]
  items: Array<[number, string, number, number, number?, string?]>
}
const table: PlateFood[] = raw.items.map(([, name, group, per100, , synonym]) => ({
  name: readableName(name),
  aliases: [name, synonym].filter((n): n is string => Boolean(n)),
  per100,
  perServing: per100,
  serving: '100 g',
  category: raw.groups[group],
  source: 'library',
}))
const read = (text: string, usual: (f: PlateFood) => number = () => 0) => withTable(readMeal(text, { library, usual }), table)

describe('the national food table speaks Dutch', () => {
  it('turns the library order around', () => {
    expect(readableName('Saus soja-')).toBe('Sojasaus')
    expect(readableName('Melk chocolade- halfvolle')).toBe('Chocolademelk halfvolle')
    expect(readableName('Kip m vel rauw')).toBe('Kip met vel rauw')
    expect(readableName('Kipfilet bereid')).toBe('Kipfilet bereid')
  })

  it('never lets two different foods end up with one name and another value', () => {
    const seen = new Map<string, number>()
    const clash = raw.items.filter(([, name, , per100]) => {
      const key = readableName(name).toLowerCase()
      const before = seen.get(key)
      seen.set(key, per100)
      return before !== undefined && Math.abs(before - per100) > 1
    })
    expect(clash.map((c) => c[1])).toEqual([])
  })
})

describe('a stand-in is never taken for the ordinary food', () => {
  it.each([
    ['stukje kaas', /^kaas/i],
    ['glas melk', /^melk/i],
    ['1 ei', /^kippenei/i],
    ['bakje yoghurt', /^yoghurt/i],
    ['chocola', /chocola/i],
    ['cornflakes', /cornflakes/i],
  ])('asks what kind: %s', (text, ordinary) => {
    const [item] = read(text)
    expect(item.status).toBe('choose')
    expect(item.options.some((f) => ordinary.test(f.name) && f.per100 > 3)).toBe(true)
    // Coconut yoghurt is 1.5 in the national table; the ordinary kinds start above 3.
    expect(item.options.some((f) => f.per100 < 2)).toBe(true)
  })

  it('also when the table could not be loaded', () => {
    expect(readMeal('stukje kaas', { library, usual: () => 0 })[0].status).toBe('choose')
  })

  it('does not ask a family that always has the vegan slices', () => {
    const [item] = read('plakje kaas', (f) => (/violife plakjes/i.test(f.name) ? 1 : 0))
    expect([item.status, item.food?.name]).toEqual(['ok', 'Violife plakjes (original)'])
  })

  it('knows when another word is just another word', () => {
    expect(read('patat 100 g')[0]).toMatchObject({ status: 'ok', food: { name: 'Friet' } })
    expect(read('ranja')[0].status).toBe('ok')
    expect(read('kopje thee met suiker').map((i) => i.status)).toEqual(['ok', 'ok'])
  })

  it('finds what the handbook does not have', () => {
    expect(read('1 el sojasaus')[0]).toMatchObject({ food: { name: 'Sojasaus', per100: 5.5 }, amount: { kind: 'weight', grams: 15 } })
    expect(read('150 g prei')[0].status).toBe('choose')
  })
})

describe('what goes on bread', () => {
  const always = (f: PlateFood) => (/^(Eiwitarm brood|Violife plakjes)/.test(f.name) ? 1 : 0)
  it('goes on every slice, unless it says how many', () => {
    expect(read('2 boterhammen met kaas', always).map((i) => i.amount)).toEqual([
      { kind: 'portion', qty: 2 },
      { kind: 'portion', qty: 2 },
    ])
    expect(read('2 boterhammen met 1 plakje kaas', always)[1].amount).toEqual({ kind: 'portion', qty: 1 })
  })
})

describe('kitchen measures', () => {
  it('takes a spoon of almost nothing without a question', () => {
    expect(read('1 el margarine')[0]).toMatchObject({ status: 'ok', amount: { kind: 'weight', grams: 15 } })
    expect(read('2 tl suiker')[0]).toMatchObject({ status: 'ok', amount: { kind: 'weight', grams: 10 } })
  })
  it('asks when a spoon does matter', () => {
    expect(read('1 eetlepel pindakaas')[0].status).toBe('amount')
  })
})

describe('small things that must be right', () => {
  it('sees a slice as bread, not as butter', () => {
    expect(foodGlyph('Volkoren boterham')).toBe('bread')
  })

  it('finds ordinary bread between the low-protein bread', () => {
    const log = (id: string, date: string, food_name: string, protein_grams: number) =>
      ({ id, date, food_name, protein_grams, meal_type: 'lunch', logged_by: 'kid', created_at: `${date}T12:00:0${id}Z` }) as never
    const entries = [
      ...[1, 2, 3, 4, 5].map((n) => log(String(n), `2026-03-0${n}`, 'Loprofin Gesneden witbrood (1 snee)', 0.2)),
      log('9', '2026-03-12', 'Volkoren boterham', 2.7),
    ]
    const found = reviewLogs({ entries, heroId: 'kid', limit: 8, today: '2026-03-12', checked: new Set() })
    expect(found.map((r) => [r.entry.food_name, r.reason])).toEqual([['Volkoren boterham', 'other']])
  })

  it('says a list the way people do', () => {
    expect(listNL(['ontbijt'])).toBe('ontbijt')
    expect(listNL(['ontbijt', 'lunch', 'avondeten'])).toBe('ontbijt, lunch en avondeten')
  })

  it('knows what is still to come today', () => {
    const evening = new Date('2026-03-12T19:45:00')
    expect(isStillAhead('breakfast', evening)).toBe(false)
    expect(isStillAhead('breakfast', new Date('2026-03-12T07:00:00'))).toBe(true)
    expect(isStillAhead('dinner', new Date('2026-03-12T14:00:00'))).toBe(true)
  })

  it('does not store the search names on the plate', () => {
    expect(toItem(table[5])).not.toHaveProperty('aliases')
  })
})
