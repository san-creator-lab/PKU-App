import type { FoodEntry, MealType, UserRole } from './backend/types'
import type { Gear } from './economy'
import { nl1 } from './format'
import { dayTotal, gramsToPhe, isCompleteLogDay, zoneFor } from './gamification'
import { MEAL_WINDOWS } from './nextUp'
import { trendDays, trendStats } from './parentInsights'

/**
 * Rules of the device-local alerts. Pure, so every switch can be tested.
 * There is no push server: `useAlerts` runs these rules while the app is open.
 *
 * Hard rule: what a hero reads never contains grams or the word "eiwit", and
 * never blames. It is about fuel, stamps and rewards.
 */

export interface AlertPrefs {
  /** A moment is still open well after it began. On every device. */
  mealReminder: boolean
  /** 20:15, parents: the day is not complete yet. */
  streakSaver: boolean
  /** Parents: from 75% of the day budget. */
  nearLimit: boolean
  /** Parents: the day budget is full. */
  overLimit: boolean
  /** Sunday 19:00, parents. */
  weekReview: boolean
  /** "HH:MM"; nothing goes off from here… */
  quietFrom: string
  /** …until here. */
  quietTo: string
  /** Most reminders per day on this device. Budget alerts do not count. */
  maxPerDay: number
}

export const DEFAULT_ALERT_PREFS: AlertPrefs = {
  mealReminder: false,
  streakSaver: false,
  nearLimit: false,
  overLimit: false,
  weekReview: false,
  quietFrom: '20:30',
  quietTo: '07:00',
  maxPerDay: 3,
}

export const MAX_PER_DAY = { min: 1, max: 5 } as const

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/

/** Reads stored preferences of any earlier version. */
export function parseAlertPrefs(raw: unknown): AlertPrefs {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const flag = (key: keyof AlertPrefs, fallback = false) =>
    typeof saved[key] === 'boolean' ? (saved[key] as boolean) : fallback
  const clock = (key: 'quietFrom' | 'quietTo') =>
    typeof saved[key] === 'string' && CLOCK.test(saved[key]) ? saved[key] : DEFAULT_ALERT_PREFS[key]
  const max = Number(saved.maxPerDay)
  return {
    // The old "nothing logged at 18:00" switch became the reminder per moment.
    mealReminder: flag('mealReminder', saved.noLogByEvening === true),
    streakSaver: flag('streakSaver'),
    nearLimit: flag('nearLimit'),
    // The old budget switch covered "nearly full" and "full" together.
    overLimit: flag('overLimit', saved.nearLimit === true && !('overLimit' in saved)),
    weekReview: flag('weekReview'),
    quietFrom: clock('quietFrom'),
    quietTo: clock('quietTo'),
    maxPerDay: Number.isFinite(max) && max > 0 ? Math.min(MAX_PER_DAY.max, Math.max(MAX_PER_DAY.min, Math.round(max))) : 3,
  }
}

const minutes = (clock: string): number => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5))
const minutesNow = (now: Date): number => now.getHours() * 60 + now.getMinutes()

/** Quiet hours may cross midnight; equal times mean there are none. */
export function isQuiet(now: Date, prefs: Pick<AlertPrefs, 'quietFrom' | 'quietTo'>): boolean {
  const at = minutesNow(now)
  const from = minutes(prefs.quietFrom)
  const to = minutes(prefs.quietTo)
  if (from === to) return false
  return from < to ? at >= from && at < to : at >= from || at < to
}

export interface AlertLog {
  date: string
  /** Ids that already went off today. */
  sent: string[]
}

export interface DueAlert {
  id: string
  /** Counts for the daily maximum. */
  reminder: boolean
  title: string
  body: string
}

export const STREAK_SAVER_AT = 20 * 60 + 15
export const WEEK_REVIEW_AT = 19 * 60

/** What a hero reads per moment. */
const HERO_TEXT: Record<MealType, { title: string; body: string }> = {
  breakfast: { title: 'Goedemorgen, held!', body: 'Je ontbijtstempel ligt klaar.' },
  lunch: { title: 'Middagmissie!', body: 'Log je middageten en pak je speelbeurt.' },
  snack: { title: 'Tijd voor een power-snack?', body: 'Log je tussendoortje en pak je speelbeurt.' },
  dinner: { title: 'Avondmissie!', body: 'Log je avondeten en pak je buit.' },
}

const PARENT_MEAL: Record<MealType, string> = {
  breakfast: 'Ontbijt',
  lunch: 'Middageten',
  snack: 'Tussendoortje',
  dinner: 'Avondeten',
}

/** The moment to remind about: the latest one that is due and still open. */
export function openMoment(logged: Iterable<MealType>, now: Date): MealType | null {
  const done = new Set(logged)
  const due = MEAL_WINDOWS.filter((w) => minutesNow(now) >= w.remindMinutes)
  const latest = due[due.length - 1]
  return latest && !done.has(latest.meal) ? latest.meal : null
}

/**
 * The next alert to show on this device, or null. One at a time, budget
 * first: that is the only thing a parent may want to act on right away.
 */
export function dueAlert(params: {
  prefs: AlertPrefs
  role: UserRole
  heroName: string
  limit: number
  entries: FoodEntry[]
  gear: Pick<Gear, 'potionTarget' | 'daily' | 'dailyLog'>
  today: string
  now: Date
  log: AlertLog
}): DueAlert | null {
  const { prefs, role, heroName, limit, entries, gear, today, now, log } = params
  if (isQuiet(now, prefs)) return null

  const sent = log.date === today ? log.sent : []
  const fresh = (id: string) => !sent.includes(id)
  const rows = entries.filter((e) => e.date === today)

  if (role === 'sidekick') {
    const total = dayTotal(entries, today)
    const zone = zoneFor(total, limit)
    const full = total >= limit
    if (prefs.overLimit && full && fresh('over')) {
      return {
        id: 'over',
        reminder: false,
        title: total > limit ? 'Budget van vandaag is op' : 'Budget van vandaag is vol',
        body: `${heroName} zit op ${nl1(total)} van ${nl1(limit)} g eiwit (≈ ${gramsToPhe(total)} mg Phe).`,
      }
    }
    if (prefs.nearLimit && !full && zone !== 'green' && fresh('near')) {
      return {
        id: 'near',
        reminder: false,
        title: `Let op: nog ${nl1(limit - total)} g over`,
        body: `${heroName} zit op ${nl1(total)} van ${nl1(limit)} g eiwit (≈ ${gramsToPhe(total)} mg Phe).`,
      }
    }
  }

  const reminders = sent.filter((id) => id !== 'over' && id !== 'near').length
  if (reminders >= prefs.maxPerDay) return null

  if (role === 'sidekick') {
    const complete = isCompleteLogDay({
      entries,
      date: today,
      potionsTaken: gear.daily.potionsTaken,
      potionTarget: gear.potionTarget,
      parentApproved: gear.dailyLog[today]?.approved,
    })
    if (prefs.streakSaver && minutesNow(now) >= STREAK_SAVER_AT && !complete && fresh('streak')) {
      const drinks = Math.max(0, gear.potionTarget - gear.daily.potionsTaken)
      const missing =
        rows.length < 3
          ? `${rows.length} van 3 logs staan erin.`
          : drinks === 1
            ? 'Er staat nog 1 superdrankje open.'
            : `Er staan nog ${drinks} superdrankjes open.`
      return {
        id: 'streak',
        reminder: true,
        title: 'De dag is nog niet compleet',
        body: `${missing} Even helpen, of de dag aftekenen?`,
      }
    }
    if (prefs.weekReview && now.getDay() === 0 && minutesNow(now) >= WEEK_REVIEW_AT && fresh('week')) {
      const week = trendStats(trendDays(entries, limit, today, 8))
      if (week.average !== null) {
        return {
          id: 'week',
          reminder: true,
          title: 'Weekoverzicht',
          body: `Gemiddeld ${nl1(week.average)} g per dag. ${week.within} groene ${week.within === 1 ? 'dag' : 'dagen'}, ${week.over} erboven, ${week.none} niet gelogd.`,
        }
      }
    }
  }

  if (prefs.mealReminder && !gear.dailyLog[today]?.approved) {
    const meal = openMoment(rows.map((e) => e.meal_type), now)
    if (meal && fresh(`meal:${meal}`)) {
      return role === 'hero'
        ? { id: `meal:${meal}`, reminder: true, ...HERO_TEXT[meal] }
        : {
            id: `meal:${meal}`,
            reminder: true,
            title: `${PARENT_MEAL[meal]} nog niet gelogd`,
            body: `Even samen met ${heroName} opschrijven?`,
          }
    }
  }
  return null
}
