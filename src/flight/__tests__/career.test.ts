import { describe, expect, it } from 'vitest'
import type { StoryProgress } from '@/lib/backend/types'
import { careerFrom, DISTRICT_NEEDS, dailyFlight, FLIGHT_PAY, flightRewards, isDistrictOpen, isMissionOpen, nextMission, pagesRow, progressRow, rankFor } from '../career'
import { MISSIONS } from '../sim/missions'

const row = (id: string, bolts: number[], extra: Partial<StoryProgress> = {}): StoryProgress => ({
  id, family_id: 'f', profile_id: 'p', season_id: 's2', chapter_id: MISSIONS.find((m) => m.id === id)?.district ?? 'pages', level_id: id,
  completed_at: '2026-01-01T10:00:00Z', stars_earned: bolts.length, bolts_found: bolts, attempts: 1, best_time_ms: 20000,
  created_at: '', updated_at: '', ...extra,
} as StoryProgress)

describe('flight campaign', () => {
  it('starts with the first mission open and nothing else', () => {
    const c = careerFrom([])
    expect(MISSIONS.filter((m) => isMissionOpen(c, m)).map((m) => m.id)).toEqual(['s2-1'])
    expect(nextMission(c).id).toBe('s2-1')
  })

  it('ignores the 2D comic season', () => {
    const c = careerFrom([row('s2-1', [1, 2]), row('ch1-l1', [1, 2, 3], { season_id: 's1' })])
    expect(c.total).toBe(2)
  })

  it('never dead-ends: one bolt per mission reaches the third district, replaying opens the rest', () => {
    for (let d = 1; d < DISTRICT_NEEDS.length; d++) {
      const threeEach = careerFrom(MISSIONS.slice(0, d * 5).map((m) => row(m.id, [1, 2, 3])))
      expect(isDistrictOpen(threeEach, d)).toBe(true)
      const twoEach = careerFrom(MISSIONS.slice(0, d * 5).map((m) => row(m.id, [1, 2])))
      expect(isDistrictOpen(twoEach, d)).toBe(true)
    }
    for (const d of [1, 2, 3]) {
      expect(isDistrictOpen(careerFrom(MISSIONS.slice(0, d * 5).map((m) => row(m.id, [1]))), d)).toBe(true)
    }
  })

  it('pays for new goals only', () => {
    const fresh = flightRewards(careerFrom([]), 's2-1', [true, true, false], 21000)
    expect(fresh).toMatchObject({ first: true, newBolts: [1, 2], coins: 2 * FLIGHT_PAY.bolt })
    const c = careerFrom([row('s2-1', [1, 2])])
    expect(flightRewards(c, 's2-1', [true, true, false], 25000)).toMatchObject({ coins: 0, xp: 0, record: false })
    expect(flightRewards(c, 's2-1', [true, true, false], 18000)).toMatchObject({ coins: FLIGHT_PAY.record, record: true })
    expect(flightRewards(c, 's2-1', [true, true, true], 15000)).toMatchObject({ coins: FLIGHT_PAY.bolt, newBolts: [3] })
  })

  it('keeps the best of old and new results', () => {
    const c = careerFrom([row('s2-1', [1, 3])])
    const r = progressRow(c, MISSIONS[0], [true, true, false], 30000, 'now', 'then')
    expect(r).toMatchObject({ bolts_found: [1, 2, 3], best_time_ms: 20000, attempts: 2, completed_at: 'then' })
    expect(pagesRow({ ...c, pages: [3] }, [1, 3], 'now').bolts_found).toEqual([1, 3])
  })

  it('has a stable daily flight and rising ranks', () => {
    const c = careerFrom(MISSIONS.slice(0, 8).map((m) => row(m.id, [1])))
    expect(dailyFlight(c, '2026-05-01', 'p').mission.id).toBe(dailyFlight(c, '2026-05-01', 'p').mission.id)
    expect(c.done.has(dailyFlight(c, '2026-05-02', 'p').mission.id)).toBe(true)
    expect(rankFor(0).name).not.toBe(rankFor(10).name)
    expect(rankFor(90).next).toBeNull()
  })
})
