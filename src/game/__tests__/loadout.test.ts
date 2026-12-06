import { describe, expect, it } from 'vitest'
import type { FoodEntry, MealType, StoryProgress } from '@/lib/backend/types'
import season1Raw from '../content/season-1.json'
import type { SeasonDef } from '../content/types'
import { isLevelUnlocked, powerLoadoutForDay } from '../loadout'

function entry(date: string, meal: MealType, grams: number): FoodEntry {
  return {
    id: `${date}-${meal}-${grams}`,
    family_id: 'fam-1',
    logged_by: 'hero-1',
    food_name: 'Test',
    protein_grams: grams,
    meal_type: meal,
    source: 'library',
    photo_url: null,
    date,
    client_id: null,
    created_at: `${date}T10:00:00Z`,
    updated_at: `${date}T10:00:00Z`,
  }
}

describe('powerLoadoutForDay & level unlock (M1)', () => {
  it('allows playing with 0 logs and 0 potions (3 base hearts + 1 free Superkracht charge)', () => {
    const loadout = powerLoadoutForDay([], 0, '2026-12-04')
    expect(loadout).toEqual({
      boots: false,
      shield: false,
      magnet: false,
      extraHeart: false,
      maxHearts: 3,
      superCharges: 1,
    })
  })

  it('grants all powers when all 4 meal types + 2 Superdrankjes are logged — even well over protein budget', () => {
    const entries = [
      entry('2026-12-04', 'breakfast', 4.0),
      entry('2026-12-04', 'lunch', 4.5),
      entry('2026-12-04', 'dinner', 5.0),
      entry('2026-12-04', 'snack', 2.0), // 15.5g > 8.0g budget!
    ]
    const loadout = powerLoadoutForDay(entries, 2, '2026-12-04')
    expect(loadout).toEqual({
      boots: true,
      shield: true,
      magnet: true,
      extraHeart: true,
      maxHearts: 4,
      superCharges: 2,
    })
  })

  it('ignores entries from other dates', () => {
    const entries = [entry('2026-12-03', 'breakfast', 0.5)]
    const loadout = powerLoadoutForDay(entries, 1, '2026-12-04')
    expect(loadout.boots).toBe(false)
    expect(loadout.superCharges).toBe(1)
  })

  it('always unlocks Level 1 even with 0 logged days', () => {
    expect(
      isLevelUnlocked({
        level: { id: 'ch1-l1', unlockDayIndex: 1, requiresLevelId: null },
        storyProgress: [],
        distinctLoggedDays: 0,
      }),
    ).toBe(true)
  })

  it('unlocks Level 2 once Level 1 is completed and 2 distinct days were logged', () => {
    const doneL1: StoryProgress = {
      id: 'sp-1',
      family_id: 'fam-1',
      profile_id: 'hero-1',
      season_id: 's1',
      chapter_id: 'stroomhuis',
      level_id: 'ch1-l1',
      completed_at: '2026-12-04T15:00:00Z',
      stars_earned: 30,
      bolts_found: [1, 2],
      attempts: 1,
      best_time_ms: 48000,
      created_at: '2026-12-04T15:00:00Z',
      updated_at: '2026-12-04T15:00:00Z',
    }
    expect(
      isLevelUnlocked({
        level: { id: 'ch1-l2', unlockDayIndex: 2, requiresLevelId: 'ch1-l1' },
        storyProgress: [doneL1],
        distinctLoggedDays: 1,
      }),
    ).toBe(false)
    expect(
      isLevelUnlocked({
        level: { id: 'ch1-l2', unlockDayIndex: 2, requiresLevelId: 'ch1-l1' },
        storyProgress: [doneL1],
        distinctLoggedDays: 2,
      }),
    ).toBe(true)
  })

  it('defines all 6 chapters (20 levels) culminating in Dr. Duister finale', () => {
    const season = season1Raw as SeasonDef
    expect(season.chapters).toHaveLength(6)
    const totalLevels = season.chapters.reduce((sum, ch) => sum + ch.levels.length, 0)
    expect(totalLevels).toBe(20)
    const ch1 = season.chapters[0]
    expect(ch1.levels[4].panels[4].boss?.name).toBe('Mega-Vonk')
    const finale = season.chapters[5].levels[2]
    expect(finale.isBossLevel).toBe(true)
    expect(finale.panels[4].boss?.name).toBe('Dr. Duister')
    expect(finale.panels[4].boss?.maxHits).toBe(4)
    for (const ch of season.chapters) {
      expect(ch.levels.length).toBeGreaterThanOrEqual(3)
      for (const lvl of ch.levels) {
        expect(lvl.panels).toHaveLength(5)
        expect(lvl.storyCard.lines.length).toBeGreaterThanOrEqual(3)
      }
    }
  })
})
