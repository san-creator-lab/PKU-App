import { describe, expect, it } from 'vitest'
import type { FoodEntry, MealType } from '../backend/types'
import { logTime } from '../dates'
import { needsAttention, selfLogged, trendDays, trendStats } from '../parentInsights'

const HERO = 'hero'
const PAPA = 'papa'
const MAMA = 'mama'
/** A Thursday. */
const TODAY = '2026-12-24'

let n = 0
const entry = (date: string, grams = 1, by = HERO, meal: MealType = 'breakfast'): FoodEntry => ({
  id: `e${++n}`,
  family_id: 'f',
  logged_by: by,
  food_name: 'Appel',
  protein_grams: grams,
  meal_type: meal,
  source: 'library',
  photo_url: null,
  date,
  client_id: `c${n}`,
  created_at: `${date}T10:00:00.000Z`,
  updated_at: `${date}T10:00:00.000Z`,
})
const at = (time: string) => new Date(`${TODAY}T${time}:00`)
const gear = (potionTarget = 0, potionsTaken = 0, dailyLog: Record<string, { potions?: number; approved?: boolean }> = {}) =>
  ({ potionTarget, daily: { potionsTaken }, dailyLog }) as unknown as Parameters<typeof needsAttention>[0]['gear']
const threeLogs = (date: string) => [entry(date, 1), entry(date, 1, HERO, 'lunch'), entry(date, 1, HERO, 'dinner')]

describe('selfLogged', () => {
  it('counts from Monday until today, not the weekend before', () => {
    const rows = [entry('2026-12-20'), entry('2026-12-21'), entry('2026-12-22', 1, PAPA), entry(TODAY)]
    const r = selfLogged(rows, HERO, TODAY)
    expect(r.week).toEqual({ self: 2, total: 3 })
    expect(r.percent).toBe(67)
  })

  it('names every helper of today once', () => {
    const rows = [entry(TODAY), entry(TODAY, 1, PAPA), entry(TODAY, 1, PAPA), entry(TODAY, 1, MAMA)]
    const r = selfLogged(rows, HERO, TODAY)
    expect(r.today).toEqual({ self: 1, total: 4 })
    expect(r.helpersToday).toEqual([PAPA, MAMA])
  })

  it('has no percentage without logs', () => {
    expect(selfLogged([], HERO, TODAY).percent).toBeNull()
  })
})

describe('needsAttention', () => {
  it('shows a moment only after it has begun', () => {
    const logged = [entry(TODAY), entry(TODAY, 1, HERO, 'lunch'), entry(TODAY, 1, HERO, 'snack')]
    expect(needsAttention({ entries: logged, gear: gear(), today: TODAY, now: at('16:59') })).toEqual([])
    expect(needsAttention({ entries: logged, gear: gear(), today: TODAY, now: at('17:00') })).toEqual([
      { kind: 'meal', meal: 'dinner' },
    ])
  })

  it('shows the open drink with its number', () => {
    const items = needsAttention({ entries: [entry(TODAY)], gear: gear(3, 1), today: TODAY, now: at('08:00') })
    expect(items).toEqual([{ kind: 'potion', number: 2, left: 2 }])
  })

  it('is quiet about today once a parent signed it off', () => {
    const items = needsAttention({
      entries: [entry(TODAY)],
      gear: gear(3, 0, { [TODAY]: { approved: true } }),
      today: TODAY,
      now: at('20:00'),
    })
    expect(items).toEqual([])
  })

  it('lists open days of the past week with the reason, newest first', () => {
    const entries = [
      ...threeLogs('2026-12-23'), // drinks missing
      entry('2026-12-22'), // one log
      // 21: nothing
      ...threeLogs('2026-12-20'), // complete
      entry('2026-12-10'),
      ...threeLogs(TODAY),
    ]
    const log = { '2026-12-20': { potions: 2 }, '2026-12-19': { approved: true }, '2026-12-18': { approved: true }, '2026-12-17': { approved: true } }
    const items = needsAttention({ entries, gear: gear(2, 2, log), today: TODAY, now: at('07:00') })
    expect(items).toEqual([
      { kind: 'day', date: '2026-12-23', logs: 3, missing: 'potions' },
      { kind: 'day', date: '2026-12-22', logs: 1, missing: 'meals' },
      { kind: 'day', date: '2026-12-21', logs: 0, missing: 'log' },
    ])
  })

  it('never nags a new family about days before the first log', () => {
    expect(needsAttention({ entries: [], gear: gear(), today: TODAY, now: at('05:00') })).toEqual([])
    expect(needsAttention({ entries: [entry(TODAY)], gear: gear(), today: TODAY, now: at('07:00') })).toEqual([])
  })
})

describe('trend', () => {
  const entries = [entry('2026-12-20', 5), entry('2026-12-22', 6), entry('2026-12-22', 3.2), entry('2026-12-23', 8), entry(TODAY, 2)]
  const days = trendDays(entries, 8, TODAY, 7)

  it('marks every day of the period', () => {
    expect(days.map((d) => d.state)).toEqual(['before', 'before', 'within', 'none', 'over', 'within', 'within'])
    expect(days[4].total).toBe(9.2)
    expect(days[6]).toMatchObject({ date: TODAY, isToday: true })
  })

  it('leaves the running day out of the figures', () => {
    expect(trendStats(days)).toEqual({ average: 7.4, within: 2, over: 1, none: 1 })
  })

  it('has no average without closed days', () => {
    expect(trendStats(trendDays([entry(TODAY)], 8, TODAY, 7)).average).toBeNull()
  })
})

describe('logTime', () => {
  it('hides the time of a log that was filled in later', () => {
    const e = entry(TODAY)
    expect(logTime(e)).toMatch(/^\d{2}:\d{2}$/)
    expect(logTime({ ...e, date: '2026-12-22' })).toBeNull()
  })
})
