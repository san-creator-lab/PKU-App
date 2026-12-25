import { describe, expect, it } from 'vitest'
import { DEFAULT_ALERT_PREFS, dueAlert, isQuiet, openMoment, parseAlertPrefs, type AlertPrefs } from '../alerts'
import type { FoodEntry, MealType } from '../backend/types'

/** A Sunday, so the week review can be tested too. */
const TODAY = '2026-12-20'
const at = (time: string, day = TODAY) => new Date(`${day}T${time}:00`)
const OFF: AlertPrefs = DEFAULT_ALERT_PREFS
const ALL: AlertPrefs = { ...OFF, mealReminder: true, streakSaver: true, nearLimit: true, overLimit: true, weekReview: true }

let n = 0
const entry = (meal: MealType, grams = 0.5, date = TODAY): FoodEntry => ({
  id: `e${++n}`,
  family_id: 'f',
  logged_by: 'hero',
  food_name: 'Appel',
  protein_grams: grams,
  meal_type: meal,
  source: 'library',
  photo_url: null,
  date,
  client_id: `c${n}`,
  created_at: `${date}T08:00:00.000Z`,
  updated_at: `${date}T08:00:00.000Z`,
})

const run = (over: Partial<Parameters<typeof dueAlert>[0]> & { potions?: number; approved?: boolean } = {}) => {
  const { potions = 2, approved, ...rest } = over
  return dueAlert({
    prefs: ALL,
    role: 'sidekick',
    heroName: 'Max',
    limit: 8,
    entries: [],
    gear: { potionTarget: 2, daily: { potionsTaken: potions }, dailyLog: { [TODAY]: { approved } } } as unknown as Parameters<
      typeof dueAlert
    >[0]['gear'],
    today: TODAY,
    now: at('12:00'),
    log: { date: TODAY, sent: [] },
    ...rest,
  })
}
const fullDay = [entry('breakfast'), entry('lunch'), entry('snack'), entry('dinner')]

describe('quiet hours', () => {
  it('crosses midnight', () => {
    expect(isQuiet(at('20:29'), OFF)).toBe(false)
    expect(isQuiet(at('20:30'), OFF)).toBe(true)
    expect(isQuiet(at('03:00'), OFF)).toBe(true)
    expect(isQuiet(at('06:59'), OFF)).toBe(true)
    expect(isQuiet(at('07:00'), OFF)).toBe(false)
  })

  it('works within one day, and equal times switch it off', () => {
    const school = { quietFrom: '08:30', quietTo: '14:30' }
    expect(isQuiet(at('10:00'), school)).toBe(true)
    expect(isQuiet(at('15:00'), school)).toBe(false)
    expect(isQuiet(at('10:00'), { quietFrom: '10:00', quietTo: '10:00' })).toBe(false)
  })

  it('keeps everything silent, budget alerts included', () => {
    expect(run({ now: at('21:00'), entries: [entry('dinner', 9)] })).toBeNull()
  })
})

describe('reminder per moment', () => {
  it('waits until the reminder time and stops once logged', () => {
    expect(openMoment([], at('07:29'))).toBeNull()
    expect(openMoment([], at('07:30'))).toBe('breakfast')
    expect(openMoment(['breakfast'], at('12:00'))).toBeNull()
    expect(openMoment(['breakfast'], at('12:45'))).toBe('lunch')
  })

  it('only looks at the latest moment, never at missed ones', () => {
    expect(openMoment(['snack'], at('16:00'))).toBeNull()
    expect(openMoment([], at('18:45'))).toBe('dinner')
  })

  it('goes off once per moment', () => {
    const first = run({ role: 'hero', now: at('12:45') })
    expect(first?.id).toBe('meal:lunch')
    expect(run({ role: 'hero', now: at('12:46'), log: { date: TODAY, sent: ['meal:lunch'] } })).toBeNull()
  })

  it('starts clean on a new day', () => {
    expect(run({ role: 'hero', now: at('12:45'), log: { date: '2026-12-19', sent: ['meal:lunch'] } })?.id).toBe('meal:lunch')
  })

  it('is quiet on a day that was signed off', () => {
    expect(run({ now: at('18:45'), approved: true })).toBeNull()
  })
})

describe('daily maximum', () => {
  it('stops reminders but lets budget alerts through', () => {
    const prefs = { ...ALL, maxPerDay: 2 }
    const log = { date: TODAY, sent: ['meal:breakfast', 'meal:lunch'] }
    expect(run({ prefs, log, now: at('15:45') })).toBeNull()
    expect(run({ prefs, log, now: at('15:45'), entries: [entry('lunch', 6.5)] })?.id).toBe('near')
  })

  it('does not count budget alerts', () => {
    const prefs = { ...ALL, maxPerDay: 1 }
    expect(run({ prefs, log: { date: TODAY, sent: ['near', 'over'] }, now: at('15:45') })?.id).toBe('meal:snack')
  })
})

describe('budget alerts for parents', () => {
  it('warns from 75% and again when it is full', () => {
    expect(run({ entries: [entry('lunch', 5.9)], prefs: { ...ALL, mealReminder: false } })).toBeNull()
    expect(run({ entries: [entry('lunch', 6)] })?.id).toBe('near')
    expect(run({ entries: [entry('lunch', 8)] })).toMatchObject({ id: 'over', title: 'Budget van vandaag is vol' })
    expect(run({ entries: [entry('lunch', 8.1)] })).toMatchObject({ id: 'over', title: 'Budget van vandaag is op' })
  })

  it('does not say "nearly full" once it is full', () => {
    expect(run({ entries: [entry('lunch', 9)], prefs: { ...OFF, nearLimit: true } })).toBeNull()
  })
})

describe('streak saver and week review', () => {
  it('asks for help at 20:15 when the day is not complete', () => {
    const prefs = { ...OFF, streakSaver: true }
    expect(run({ prefs, now: at('20:14'), entries: fullDay, potions: 1 })).toBeNull()
    expect(run({ prefs, now: at('20:15'), entries: fullDay, potions: 1 })?.body).toMatch(/nog 1 superdrankje/)
    expect(run({ prefs, now: at('20:15'), entries: [entry('lunch')] })?.body).toMatch(/1 van 3 logs/)
    expect(run({ prefs, now: at('20:15'), entries: fullDay })).toBeNull()
    expect(run({ prefs, now: at('20:15'), approved: true })).toBeNull()
  })

  it('sums up closed days on Sunday evening only', () => {
    const prefs = { ...OFF, weekReview: true }
    const entries = [entry('lunch', 5, '2026-12-18'), entry('lunch', 9, '2026-12-19'), ...fullDay]
    expect(run({ prefs, entries, now: at('18:59') })).toBeNull()
    expect(run({ prefs, entries, now: at('19:00') })?.body).toBe('Gemiddeld 7,0 g per dag. 1 groene dag, 1 erboven, 0 niet gelogd.')
    expect(run({ prefs, entries, today: '2026-12-21', now: at('19:00', '2026-12-21') })).toBeNull()
  })
})

describe('switches', () => {
  const cases: Array<[keyof AlertPrefs, Parameters<typeof run>[0]]> = [
    ['mealReminder', { now: at('12:45') }],
    ['streakSaver', { now: at('20:15') }],
    ['nearLimit', { entries: [entry('lunch', 6.5)] }],
    ['overLimit', { entries: [entry('lunch', 9)] }],
    ['weekReview', { now: at('19:00'), entries: [entry('lunch', 5, '2026-12-19')] }],
  ]
  it.each(cases)('%s decides on its own whether its alert goes off', (key, situation) => {
    expect(run({ ...situation, prefs: { ...OFF, [key]: true } })).not.toBeNull()
    expect(run({ ...situation, prefs: OFF })).toBeNull()
  })
})

describe('what the hero reads', () => {
  it('never mentions grams, eiwit or Phe, and gets no parent alerts', () => {
    const seen: string[] = []
    for (let h = 0; h < 24; h++) {
      for (const m of [0, 15, 30, 45]) {
        for (const grams of [0.5, 6.5, 8, 12]) {
          for (const meals of [[], ['breakfast'], ['breakfast', 'lunch', 'snack']] as MealType[][]) {
            const now = at(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)
            const alert = run({ role: 'hero', now, potions: 0, entries: meals.map((x) => entry(x, grams)) })
            if (!alert) continue
            seen.push(alert.id)
            expect(`${alert.title} ${alert.body}`).not.toMatch(/eiwit|gram|\d\s?g\b|phe|budget|vergeten|te laat/i)
          }
        }
      }
    }
    expect(new Set(seen)).toEqual(new Set(['meal:breakfast', 'meal:lunch', 'meal:snack', 'meal:dinner']))
  })
})

describe('stored preferences', () => {
  it('carries the two old switches over', () => {
    expect(parseAlertPrefs({ nearLimit: true, noLogByEvening: true })).toMatchObject({
      nearLimit: true,
      overLimit: true,
      mealReminder: true,
      streakSaver: false,
    })
  })

  it('keeps a new choice over an old one', () => {
    expect(parseAlertPrefs({ nearLimit: true, overLimit: false, mealReminder: false, noLogByEvening: true })).toMatchObject({
      overLimit: false,
      mealReminder: false,
    })
  })

  it('survives broken values', () => {
    expect(parseAlertPrefs(null)).toEqual(OFF)
    expect(parseAlertPrefs({ quietFrom: '25:00', quietTo: 7, maxPerDay: 99, nearLimit: 'ja' })).toEqual({ ...OFF, maxPerDay: 5 })
  })
})
