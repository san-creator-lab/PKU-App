import { describe, expect, it } from 'vitest'
import type { FoodEntry } from '@/lib/backend/types'
import { computeStreakEvaluation, isCompleteLogDay, repairedStreak } from '@/lib/gamification'

function makeEntry(date: string, grams: number, idx: number): FoodEntry {
  return {
    id: `${date}-${idx}`,
    family_id: 'fam-1',
    logged_by: 'hero-1',
    food_name: `Maaltijd ${idx}`,
    protein_grams: grams,
    meal_type: idx === 0 ? 'breakfast' : idx === 1 ? 'lunch' : 'dinner',
    source: 'library',
    photo_url: null,
    date,
    client_id: null,
    created_at: `${date}T12:00:00Z`,
    updated_at: `${date}T12:00:00Z`,
  }
}

describe('Logstreak (M0.1)', () => {
  it('counts a day OVER protein budget as complete when >=3 meals and potions are logged', () => {
    // 14.0g total > 8.0g daily budget — must still be rewarded for honest, complete logging!
    const entries = [
      makeEntry('2026-12-03', 4.5, 0),
      makeEntry('2026-12-03', 5.0, 1),
      makeEntry('2026-12-03', 4.5, 2),
    ]

    expect(
      isCompleteLogDay({
        entries,
        date: '2026-12-03',
        potionsTaken: 2,
        potionTarget: 2,
      }),
    ).toBe(true)

    const result = computeStreakEvaluation({
      entries,
      hero: {
        streak_current: 2,
        streak_best: 2,
        streak_shields: 1,
        streak_last_date: '2026-12-02',
        shields_refilled_on: '2026-11-30',
      },
      gear: {
        potionTarget: 2,
        daily: {
          date: '2026-12-04',
          claimed: [],
          chestOpened: false,
          crystalOpened: false,
          stampBonusClaimed: false,
          gamesPlayed: 0,
          potionsTaken: 0,
          playSecondsToday: 0,
        },
        dailyLog: {
          '2026-12-03': { potions: 2 },
        },
      },
      today: '2026-12-04',
    })

    expect(result.streak).toBe(3)
    expect(result.best).toBe(3)
    expect(result.milestonesHit).toContain('streak_3')
    expect(result.shields).toBe(1)
  })

  it('does NOT extend streak for a day UNDER budget with only 1 log (never rewards eating less)', () => {
    // Only 0.5g logged (well under 8.0g budget), but incomplete logging
    const entries = [makeEntry('2026-12-03', 0.5, 0)]

    expect(
      isCompleteLogDay({
        entries,
        date: '2026-12-03',
        potionsTaken: 2,
        potionTarget: 2,
      }),
    ).toBe(false)

    const result = computeStreakEvaluation({
      entries,
      hero: {
        streak_current: 4,
        streak_best: 4,
        streak_shields: 0,
        streak_last_date: '2026-12-02',
        shields_refilled_on: '2026-11-30',
      },
      gear: {
        potionTarget: 2,
        daily: {
          date: '2026-12-04',
          claimed: [],
          chestOpened: false,
          crystalOpened: false,
          stampBonusClaimed: false,
          gamesPlayed: 0,
          potionsTaken: 0,
          playSecondsToday: 0,
        },
        dailyLog: {
          '2026-12-03': { potions: 2 },
        },
      },
      today: '2026-12-04',
    })

    expect(result.streak).toBe(0)
  })

  it('does NOT count a day with >=3 meals if Superdrankje target is missed (consumes shield)', () => {
    const entries = [
      makeEntry('2026-12-03', 2.0, 0),
      makeEntry('2026-12-03', 2.0, 1),
      makeEntry('2026-12-03', 2.0, 2),
    ]

    expect(
      isCompleteLogDay({
        entries,
        date: '2026-12-03',
        potionsTaken: 1,
        potionTarget: 2,
      }),
    ).toBe(false)

    const result = computeStreakEvaluation({
      entries,
      hero: {
        streak_current: 5,
        streak_best: 5,
        streak_shields: 1,
        streak_last_date: '2026-12-02',
        shields_refilled_on: '2026-11-30',
      },
      gear: {
        potionTarget: 2,
        daily: {
          date: '2026-12-04',
          claimed: [],
          chestOpened: false,
          crystalOpened: false,
          stampBonusClaimed: false,
          gamesPlayed: 0,
          potionsTaken: 0,
          playSecondsToday: 0,
        },
        dailyLog: {
          '2026-12-03': { potions: 1 },
        },
      },
      today: '2026-12-04',
    })

    // Shield absorbs the missed day; streak survives at 5 without incrementing
    expect(result.streak).toBe(5)
    expect(result.shields).toBe(0)
  })

  it('extends streak when a parent signed off the day in HQ (even with 0 entries)', () => {
    expect(
      isCompleteLogDay({
        entries: [],
        date: '2026-12-03',
        potionsTaken: 0,
        potionTarget: 2,
        parentApproved: true,
      }),
    ).toBe(true)

    const result = computeStreakEvaluation({
      entries: [],
      hero: {
        streak_current: 6,
        streak_best: 6,
        streak_shields: 1,
        streak_last_date: '2026-12-02',
        shields_refilled_on: '2026-11-30',
      },
      gear: {
        potionTarget: 2,
        daily: {
          date: '2026-12-04',
          claimed: [],
          chestOpened: false,
          crystalOpened: false,
          stampBonusClaimed: false,
          gamesPlayed: 0,
          potionsTaken: 0,
          playSecondsToday: 0,
        },
        dailyLog: {
          '2026-12-03': { approved: true },
        },
      },
      today: '2026-12-04',
    })

    expect(result.streak).toBe(7)
    expect(result.best).toBe(7)
    expect(result.milestonesHit).toContain('on_fire')
  })
})

describe('repairedStreak: a past day completed late', () => {
  const today = '2026-12-10'
  const day = (n: number) => `2026-12-${String(10 - n).padStart(2, '0')}`
  const full = (n: number) => [0, 1, 2].map((i) => makeEntry(day(n), 1, i))
  const approved = (...days: number[]) => Object.fromEntries(days.map((n) => [day(n), { approved: true }]))
  const run = (entries: FoodEntry[], streak: number, dailyLog = {}) =>
    repairedStreak({ entries, streak, gear: { potionTarget: 0, dailyLog }, today })

  it('joins both halves when the gap is signed off', () => {
    const entries = [...full(1), ...full(2), ...full(4), ...full(5), ...full(6)]
    expect(run(entries, 2)).toBeNull()
    expect(run(entries, 2, approved(3))).toBe(6)
  })

  it('joins them when the gap is filled in', () => {
    expect(run([...full(1), ...full(2), ...full(3)], 1)).toBe(3)
  })

  it('keeps days counted across a gap the shield covered', () => {
    // 1, 2 and 4 count (3 was shielded); day 5 is signed off now.
    expect(run([...full(1), ...full(2), ...full(4)], 3, approved(5))).toBe(4)
  })

  it('counts the shielded day itself once it is completed', () => {
    expect(run([...full(1), ...full(2), ...full(3), ...full(4)], 3)).toBe(4)
  })

  it('starts a streak from yesterday', () => {
    expect(run([], 0, approved(1))).toBe(1)
    expect(run([], 0, approved(2))).toBeNull()
  })

  it('never lowers a streak that is older than the loaded days', () => {
    expect(run(full(1), 45)).toBeNull()
  })
})
