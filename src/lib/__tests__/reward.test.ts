import { describe, expect, it } from 'vitest'
import { BADGES } from '@/lib/gamification'
import { CARD_GOAL, cardProgress, type CardStats } from '@/lib/cards'
import { rewardCopy, streakStep, xpGain } from '@/lib/reward'

const meal = { kind: 'meal', meal: 'dinner', isCrit: false, newStamp: null } as const

describe('rewardCopy', () => {
  it('names the moment and says the card is full on the fourth stamp', () => {
    expect(rewardCopy({ ...meal, newStamp: 'dinner' }, 4)).toEqual({
      label: 'Avondeten gelogd',
      title: 'Ka-boem!',
      subtitle: 'Alle 4 stempels vol',
    })
  })
  it('does not repeat "vol" for an extra snack after the fourth stamp', () => {
    expect(rewardCopy(meal, 4).subtitle).toBe('Brandstof gelogd')
  })
  it('celebrates a double reward', () => {
    expect(rewardCopy({ ...meal, isCrit: true }, 1)).toMatchObject({
      title: 'Voltreffer!',
      subtitle: 'Dubbele buit!',
    })
  })
  it('counts superdrankjes', () => {
    const potion = { ...meal, kind: 'potion', meal: null, potions: { taken: 2, target: 2 } } as const
    expect(rewardCopy(potion, 0)).toMatchObject({
      label: 'Superdrankje 2 van 2',
      subtitle: 'Volle superkracht vandaag',
    })
  })
})

describe('streakStep', () => {
  const day = { meals: 4, potions: 1, potionTarget: 2, streak: 5 }
  it('asks only for what is still open', () => {
    expect(streakStep(day)).toEqual({
      done: false,
      text: 'Nog 1 superdrankje, dan is dit dag 6 van je streak',
    })
    expect(streakStep({ ...day, meals: 1, potions: 0 }).text).toBe(
      'Nog 2 keer loggen en 2 superdrankjes, dan is dit dag 6 van je streak',
    )
  })
  it('is done with three moments and all superdrankjes, or a parent sign-off', () => {
    expect(streakStep({ ...day, meals: 3, potions: 2 }).done).toBe(true)
    expect(streakStep({ ...day, meals: 0, potions: 0, approved: true }).done).toBe(true)
    expect(streakStep({ ...day, potions: 0, potionTarget: 0 }).done).toBe(true)
  })
})

describe('xpGain', () => {
  it('splits the bar in old and new', () => {
    expect(xpGain(930, 10)).toMatchObject({ level: 10, from: 20, to: 30, leveledUp: false })
  })
  it('starts at zero after a level up', () => {
    expect(xpGain(1005, 20)).toMatchObject({ level: 11, from: 0, to: 5, leveledUp: true })
  })
})

describe('cards', () => {
  const stats: CardStats = {
    streak: 5, level: 4, scans: 9, coinsEarned: 0, allDailies: 0, potions: 0, hiscore: 0, jumpHiscore: 0, stampsToday: 3,
  }
  it('tells how much is left in words', () => {
    expect(cardProgress('on_fire', stats)?.hint).toBe('Nog 2 dagen')
    expect(cardProgress('level_5', stats)?.hint).toBe('Nog 1 level')
    expect(cardProgress('century_hero', stats)).toMatchObject({ current: 5, target: 100 })
  })
  it('gives every card either a counter or a goal', () => {
    for (const badge of BADGES) {
      expect(cardProgress(badge.type, stats)?.hint ?? CARD_GOAL[badge.type], badge.type).toBeTruthy()
    }
  })
})
