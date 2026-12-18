import { describe, expect, it } from 'vitest'
import { determineNextUp } from '../nextUp'

function at(hours: number, minutes = 0): Date {
  return new Date(2026, 11, 16, hours, minutes, 0)
}

describe('determineNextUp (ONTWERP.md Ch. 7)', () => {
  it('picks ontbijt in the morning when nothing is logged', () => {
    const res = determineNextUp({
      loggedMeals: [],
      potionsTaken: 0,
      potionTarget: 2,
      now: at(8, 15),
    })
    expect(res).toEqual({
      kind: 'meal',
      meal: 'breakfast',
      title: 'Ontbijt',
      buttonLabel: 'Log ontbijt',
    })
  })

  it('picks middageten after 11:30 once ontbijt is logged', () => {
    const res = determineNextUp({
      loggedMeals: ['breakfast'],
      potionsTaken: 1,
      potionTarget: 2,
      now: at(12, 10),
    })
    expect(res).toEqual({
      kind: 'meal',
      meal: 'lunch',
      title: 'Middageten',
      buttonLabel: 'Log middageten',
    })
  })

  it('picks tussendoor at 15:30 when ontbijt and middageten are logged', () => {
    const res = determineNextUp({
      loggedMeals: ['breakfast', 'lunch'],
      potionsTaken: 2,
      potionTarget: 2,
      now: at(15, 30),
    })
    expect(res).toEqual({
      kind: 'meal',
      meal: 'snack',
      title: 'Tussendoor',
      buttonLabel: 'Log tussendoor',
    })
  })

  it('picks avondeten after 17:00 when the first 3 meals are logged', () => {
    const res = determineNextUp({
      loggedMeals: ['breakfast', 'lunch', 'snack'],
      potionsTaken: 2,
      potionTarget: 2,
      now: at(17, 45),
    })
    expect(res).toEqual({
      kind: 'meal',
      meal: 'dinner',
      title: 'Avondeten',
      buttonLabel: 'Log avondeten',
    })
  })

  it('picks superdrankje when all started meals are logged and a potion is still open', () => {
    const res = determineNextUp({
      loggedMeals: ['breakfast', 'lunch'],
      potionsTaken: 1,
      potionTarget: 2,
      now: at(13, 0),
    })
    expect(res).toEqual({
      kind: 'potion',
      title: 'Superdrankje',
      buttonLabel: 'Superdrankje +1',
    })
  })

  it('returns done when all 4 meals and all potions are logged', () => {
    const res = determineNextUp({
      loggedMeals: ['breakfast', 'lunch', 'snack', 'dinner'],
      potionsTaken: 2,
      potionTarget: 2,
      now: at(19, 0),
    })
    expect(res).toEqual({
      kind: 'done',
      title: 'Alles binnen voor vandaag!',
    })
  })
})
