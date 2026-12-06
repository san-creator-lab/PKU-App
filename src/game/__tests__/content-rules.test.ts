import { describe, expect, it } from 'vitest'
import season1Raw from '../content/season-1.json'
import type { SeasonDef } from '../content/types'
import { computeStripRewards, isLevelUnlocked, powerLoadoutForDay } from '../loadout'

const season = season1Raw as SeasonDef

describe('Season 1 Level Design Acceptance Checks (M5)', () => {
  it('guarantees >= 1 free Superkracht charge even with 0 logs and 0 potions', () => {
    const loadout = powerLoadoutForDay([], 0, '2026-12-06')
    expect(loadout.superCharges).toBeGreaterThanOrEqual(1)
  })

  it('sums weekly Superdrankjes across Monday..today for superCharges', () => {
    const loadout = powerLoadoutForDay([], 1, '2026-12-04', {
      '2026-11-30': { potions: 2 }, // Mon
      '2026-12-01': { potions: 2 }, // Tue
      '2026-12-02': { potions: 2 }, // Wed
      '2026-12-03': { potions: 2 }, // Thu
      '2026-12-04': { potions: 1 }, // Fri
    })
    expect(loadout.superCharges).toBe(9)
  })

  it('enforces no duplicate geometry across Chapter 1 levels', () => {
    const ch1 = season.chapters[0]
    expect(ch1.levels).toHaveLength(5)
    const fingerprints = new Set<string>()
    for (const lvl of ch1.levels) {
      const fp = JSON.stringify(
        lvl.panels.map((p) => ({
          w: p.width,
          gaps: p.gaps ?? [],
          plats: p.platforms,
          walls: p.breakableWalls ?? [],
          enemies: p.enemies.map((e) => [e.kind, e.xRatio]),
        })),
      )
      expect(fingerprints.has(fp)).toBe(false)
      fingerprints.add(fp)
    }
  })

  it('enforces 5 panels, 3 Bliksemmunten, and gaps in every Chapter 1 level', () => {
    const ch1 = season.chapters[0]
    for (const lvl of ch1.levels) {
      expect(lvl.panels).toHaveLength(5)
      const bolts = lvl.panels.filter((p) => Boolean(p.bolt)).map((p) => p.bolt!.index)
      expect(bolts.sort()).toEqual([1, 2, 3])
      const totalGaps = lvl.panels.reduce((sum, p) => sum + (p.gaps?.length ?? 0), 0)
      expect(totalGaps).toBeGreaterThanOrEqual(2)
    }
  })

  it('enforces telegraphMs >= 800 on all hazards and 2-phase shield on Mega-Vonk', () => {
    for (const ch of season.chapters) {
      for (const lvl of ch.levels) {
        for (const panel of lvl.panels) {
          for (const h of panel.hazards ?? []) {
            expect(h.telegraphMs).toBeGreaterThanOrEqual(800)
          }
        }
      }
    }
    const boss = season.chapters[0].levels[4].panels[4].boss
    expect(boss?.name).toBe('Mega-Vonk')
    expect(boss?.phases).toHaveLength(2)
    expect(boss?.phases?.[1].shield).toBe(true)
  })

  it('opens chapter boss on Friday at earliest unless player caught up later', () => {
    const doneL4 = {
      id: 'sp-4',
      family_id: 'f',
      profile_id: 'h',
      season_id: 's1',
      chapter_id: 'stroomhuis',
      level_id: 'ch1-l4',
      completed_at: '2026-12-03T12:00:00Z',
      stars_earned: 30,
      bolts_found: [1],
      attempts: 1,
      best_time_ms: 60000,
      created_at: '2026-12-03T12:00:00Z',
      updated_at: '2026-12-03T12:00:00Z',
    }
    const bossLevel = season.chapters[0].levels[4]
    // Thursday (2026-12-03) -> locked until Friday
    expect(
      isLevelUnlocked({
        level: bossLevel,
        storyProgress: [doneL4],
        distinctLoggedDays: 5,
        todayIso: '2026-12-03',
      }),
    ).toBe(false)
    // Friday (2026-12-04) -> unlocked!
    expect(
      isLevelUnlocked({
        level: bossLevel,
        storyProgress: [doneL4],
        distinctLoggedDays: 5,
        todayIso: '2026-12-04',
      }),
    ).toBe(true)
  })

  it('awards full stars only on first clear, and only new-bolt stars on replay (no star farming)', () => {
    const first = computeStripRewards(undefined, { sparks: 12, boltsFound: [1, 2] })
    expect(first.isFirstClear).toBe(true)
    expect(first.starsToAward).toBe(20 + 12 + 20)

    const replaySame = computeStripRewards(
      { completed_at: '2026-12-06T10:00:00Z', bolts_found: [1, 2] },
      { sparks: 15, boltsFound: [1, 2] },
    )
    expect(replaySame.isFirstClear).toBe(false)
    expect(replaySame.starsToAward).toBe(0)

    const replayNewBolt = computeStripRewards(
      { completed_at: '2026-12-06T10:00:00Z', bolts_found: [1, 2] },
      { sparks: 15, boltsFound: [1, 2, 3] },
    )
    expect(replayNewBolt.starsToAward).toBe(10)
    expect(replayNewBolt.newBolts).toEqual([3])
  })
})
