import { describe, expect, it } from 'vitest'
import type { Profile } from '../backend/types'
import { itemGrams, panFood, rawWeight } from '../pan'
import { itemFuel, toItem, type Amount, type PlateFood } from '../plate'
import { readMeals, teamMeals, writeMeal } from '../teamMeals'

const food = (name: string, per100: number, serving = ''): PlateFood => ({ name, per100, perServing: per100, serving, source: 'library' })
const weigh = (grams: number): Amount => ({ kind: 'weight', grams })
const stamppot = [
  toItem(food('Aardappel', 2), weigh(600)),
  toItem(food('Wortel', 0.8), weigh(300)),
  toItem({ ...food('Melkvervanger', 0.4, 'glas (200 ml)'), perServing: 0.8 }, { kind: 'portion', qty: 0.5 }),
]

describe('one pan for the whole family', () => {
  it('knows the weight of portions too', () => {
    expect(stamppot.map(itemGrams)).toEqual([600, 300, 100])
    expect(rawWeight(stamppot)).toEqual({ grams: 1000, complete: true })
  })
  it('says when a weight is missing', () => {
    expect(rawWeight([...stamppot, toItem(food('Snufje iets', 0, '1 snufje'))]).complete).toBe(false)
  })
  it('divides the protein over what is on the table', () => {
    const pan = panFood('Stamppot', stamppot, 900)!
    expect(pan.per100).toBeCloseTo(14.8 / 9, 2)
    // A portion of a third holds a third of the pan.
    expect(itemFuel(toItem(pan, weigh(300)))).toBeCloseTo(14.8 / 3, 1)
  })
  it('needs a weight and something in the pan', () => {
    expect(panFood('Stamppot', stamppot, 0)).toBeNull()
    expect(panFood('Leeg', [], 500)).toBeNull()
  })
})

describe('named meals of the family', () => {
  const who = (id: string, meals: unknown) => ({ id, gear: { meals } }) as unknown as Profile
  const one = [toItem(food('Friet', 3.5), weigh(100))]

  it('replaces a meal under the same name', () => {
    const book = writeMeal(writeMeal([], 'Pastadag', one, '2026-01-01T10:00:00Z'), ' pastadag ', stamppot, '2026-01-02T10:00:00Z')
    expect(book).toHaveLength(1)
    expect(teamMeals([who('a', book)])[0]).toMatchObject({ name: 'pastadag' })
    expect(teamMeals([who('a', book)])[0].items).toHaveLength(3)
  })
  it('joins both parents, and the newest one decides', () => {
    const a = writeMeal([], 'Pastadag', one, '2026-01-01T10:00:00Z')
    const gone = writeMeal([], 'Pastadag', [], '2026-01-03T10:00:00Z')
    expect(teamMeals([who('a', a)])).toHaveLength(1)
    expect(teamMeals([who('a', a), who('b', gone)])).toHaveLength(0)
  })
  it('survives broken data', () => {
    expect(readMeals([null, { name: 3 }, { name: 'Goed', at: 'x', items: [null, { name: 'Friet' }] }])).toEqual([{ name: 'Goed', at: 'x', items: [] }])
    expect(readMeals('nope')).toEqual([])
  })
})
