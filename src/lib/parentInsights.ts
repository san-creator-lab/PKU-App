import type { FoodEntry, MealType } from './backend/types'
import { addDays, weekStartISO } from './dates'
import type { Gear } from './economy'
import { dayTotal, isDayComplete, MIN_MEALS_FOR_COMPLETE_DAY } from './gamification'
import { determineNextUp, hasMomentStarted } from './nextUp'
import { perPlate } from './plate'

/** Pure figures behind the parent HQ. Medical overview only: nothing here feeds the game. */

// -- "Zelf gelogd" ---------------------------------------------------------

export interface LogShare {
  self: number
  total: number
}

export interface SelfLogged {
  week: LogShare
  today: LogShare
  /** Whole percentage of this week, or null without logs. */
  percent: number | null
  /** Profile ids of the others who logged today, in order of appearance. */
  helpersToday: string[]
}

/** Share of this week's logs (Monday until today) that the hero did alone. */
export function selfLogged(entries: FoodEntry[], heroId: string, today: string): SelfLogged {
  const monday = weekStartISO(today)
  const share = (rows: FoodEntry[]): LogShare => ({
    self: rows.filter((e) => e.logged_by === heroId).length,
    total: rows.length,
  })
  const todayRows = perPlate(entries.filter((e) => e.date === today))
  const week = share(perPlate(entries).filter((e) => e.date >= monday && e.date <= today))
  return {
    week,
    today: share(todayRows),
    percent: week.total > 0 ? Math.round((week.self / week.total) * 100) : null,
    helpersToday: [...new Set(todayRows.flatMap((e) => (e.logged_by && e.logged_by !== heroId ? [e.logged_by] : [])))],
  }
}

// -- "Vraagt aandacht" -----------------------------------------------------

export type AttentionItem =
  | { kind: 'meal'; meal: MealType }
  | { kind: 'potion'; number: number; left: number }
  | { kind: 'day'; date: string; logs: number; missing: 'log' | 'meals' | 'potions' }

/**
 * What a parent can still do: the meal that is up now, open drinks, and days
 * of the past week that are neither complete nor signed off. Days before the
 * family's first log do not count, so a new team starts with a clean list.
 */
export function needsAttention(params: {
  entries: FoodEntry[]
  gear: Pick<Gear, 'potionTarget' | 'daily' | 'dailyLog'>
  today: string
  now: Date
}): AttentionItem[] {
  const { entries, gear, today, now } = params
  const items: AttentionItem[] = []
  const signedOffToday = Boolean(gear.dailyLog[today]?.approved)

  if (!signedOffToday) {
    const next = determineNextUp({
      loggedMeals: entries.filter((e) => e.date === today).map((e) => e.meal_type),
      potionsTaken: gear.daily.potionsTaken,
      potionTarget: gear.potionTarget,
      now,
    })
    if (next.kind === 'meal' && hasMomentStarted(next.meal, now)) {
      items.push({ kind: 'meal', meal: next.meal })
    }
    const left = gear.potionTarget - gear.daily.potionsTaken
    if (left > 0) items.push({ kind: 'potion', number: gear.daily.potionsTaken + 1, left })
  }

  const firstDay = entries.reduce<string | null>((min, e) => (!min || e.date < min ? e.date : min), null)
  if (!firstDay) return items

  for (let i = 1; i <= 7; i++) {
    const date = addDays(today, -i)
    if (date < firstDay) break
    const potionsTaken = gear.dailyLog[date]?.potions ?? 0
    const complete = isDayComplete({
      entries,
      date,
      potionsTaken,
      potionTarget: gear.potionTarget,
      parentApproved: gear.dailyLog[date]?.approved,
    })
    if (complete) continue
    const logs = perPlate(entries.filter((e) => e.date === date)).length
    items.push({
      kind: 'day',
      date,
      logs,
      missing: logs === 0 ? 'log' : logs < MIN_MEALS_FOR_COMPLETE_DAY ? 'meals' : 'potions',
    })
  }
  return items
}

// -- Trend -----------------------------------------------------------------

export type TrendState = 'within' | 'over' | 'none' | 'before'

export interface TrendDay {
  date: string
  total: number
  state: TrendState
  isToday: boolean
}

/** One item per day, oldest first. 'before' = older than the very first log. */
export function trendDays(entries: FoodEntry[], limit: number, today: string, days: number): TrendDay[] {
  const logged = new Set(entries.map((e) => e.date))
  const firstDay = entries.reduce<string | null>((min, e) => (!min || e.date < min ? e.date : min), null)
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - days + 1)
    const total = Math.round(dayTotal(entries, date) * 10) / 10
    const state: TrendState = logged.has(date)
      ? total > limit
        ? 'over'
        : 'within'
      : !firstDay || date < firstDay
        ? 'before'
        : 'none'
    return { date, total, state, isToday: date === today }
  })
}

export interface TrendStats {
  /** Average over closed days with a log, or null when there are none. */
  average: number | null
  within: number
  over: number
  none: number
}

/** Key figures of closed days: today is still running, so it does not count yet. */
export function trendStats(days: TrendDay[]): TrendStats {
  const closed = days.filter((d) => !d.isToday)
  const logged = closed.filter((d) => d.state === 'within' || d.state === 'over')
  return {
    average: logged.length
      ? Math.round((logged.reduce((sum, d) => sum + d.total, 0) / logged.length) * 10) / 10
      : null,
    within: closed.filter((d) => d.state === 'within').length,
    over: closed.filter((d) => d.state === 'over').length,
    none: closed.filter((d) => d.state === 'none').length,
  }
}
