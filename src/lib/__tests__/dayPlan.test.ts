import { describe, expect, it } from 'vitest'
import type { FoodEntry, Profile } from '../backend/types'
import { openPlans, planFuel, plannedMeals, readPlan, reservedFuel, writePlan } from '../dayPlan'
import { toItem, type PlateFood } from '../plate'

const TODAY = '2026-03-10'
const pasta: PlateFood = { name: 'Loprofin Pasta', per100: 0.5, perServing: 0.4, serving: 'portie (75 g)', source: 'library' }
const sauce: PlateFood = { name: 'Tomatensaus', per100: 1.4, perServing: 1.1, serving: 'portie saus (80 g)', source: 'library' }
const profile = (id: string, plan: unknown) => ({ id, gear: { plan } }) as unknown as Profile
const at = (h: string) => `${TODAY}T${h}:00.000Z`

describe('day plan', () => {
  const dinner = [toItem(pasta), toItem(sauce, { kind: 'weight', grams: 100 })]

  it('survives storage as json and drops days that are over', () => {
    let book = writePlan({}, '2026-03-09', 'dinner', dinner, at('09:00'), '2026-03-09')
    book = writePlan(book, TODAY, 'dinner', dinner, at('09:00'), TODAY)
    const back = readPlan(JSON.parse(JSON.stringify(book)))
    expect(Object.keys(back)).toEqual([TODAY])
    expect(planFuel({ ...back[TODAY].dinner!, by: 'x' })).toBe(1.8)
  })

  it('lets the newest plan win, whoever made it, also an empty one', () => {
    const mama = profile('mama', writePlan({}, TODAY, 'dinner', dinner, at('09:00'), TODAY))
    const papa = profile('papa', writePlan({}, TODAY, 'dinner', [toItem(pasta)], at('10:00'), TODAY))
    expect(plannedMeals([mama, papa], TODAY).dinner).toMatchObject({ by: 'papa', items: [{ name: 'Loprofin Pasta' }] })
    const cleared = profile('mama', writePlan({}, TODAY, 'dinner', [], at('11:00'), TODAY))
    expect(plannedMeals([cleared, papa], TODAY)).toEqual({})
  })

  it('keeps fuel reserved until the plan is eaten', () => {
    const mama = profile('mama', writePlan({}, TODAY, 'dinner', dinner, at('09:00'), TODAY))
    const log = (name: string, time: string): FoodEntry =>
      ({ id: name, client_id: name, date: TODAY, meal_type: 'dinner', food_name: name, created_at: at(time) }) as FoodEntry
    expect(reservedFuel(openPlans([mama], [], TODAY))).toBe(1.8)
    expect(reservedFuel(openPlans([mama], [], TODAY), 'dinner')).toBe(0)
    // Something else, or something from before the plan, leaves it waiting.
    expect(openPlans([mama], [log('Appel', '17:00'), log('Loprofin Pasta', '08:00')], TODAY).dinner).toBeDefined()
    expect(openPlans([mama], [log('Loprofin Pasta ×2', '17:30')], TODAY).dinner).toBeUndefined()
  })

  it('ignores broken data', () => {
    expect(readPlan(null)).toEqual({})
    expect(readPlan({ [TODAY]: { dinner: { at: at('09:00'), items: [{ name: 3 }, null] } }, rommel: 5 })).toEqual({
      [TODAY]: { dinner: { items: [], at: at('09:00') } },
    })
  })
})
