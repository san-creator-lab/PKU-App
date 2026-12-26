import type { FoodEntry, Profile } from '@/lib/backend'
import { addDays, logTime } from '@/lib/dates'
import { nlShort } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import { MEAL_ORDER, MEAL_SHORT } from '@/lib/i18n'
import { gramsText, parseEntryName, plateKey, qtyText } from '@/lib/plate'

/**
 * The diary of one period, worked out once. The PDF, the Excel file, the CSV
 * file and the preview all read this, so they can never contradict each other.
 */

const round2 = (v: number): number => Math.round(v * 100) / 100

export interface DiaryRow {
  time: string | null
  meal: string
  name: string
  amount: string
  /** Weight on the plate in grams, when somebody weighed it. */
  weight: number | null
  protein: number
  phe: number
  by: string
}

/** 'open' = today, which is still running; 'before' = older than the first log. */
export type DayState = 'within' | 'over' | 'open' | 'none' | 'before'

export interface DiaryDay {
  date: string
  state: DayState
  protein: number
  phe: number
  /** Protein per moment, in the order of `MEAL_ORDER`. */
  meals: number[]
  rows: DiaryRow[]
  /** Amino acid drinks taken, or null when it was not kept. */
  drinks: number | null
}

export interface Diary {
  hero: string
  from: string
  to: string
  limit: number
  /** Amino acid drinks per day; 0 = not used. */
  drinkTarget: number
  days: DiaryDay[]
  /** Closed days with a log; every average is over these. */
  counted: number
  average: number | null
  within: number
  over: number
  none: number
  drinksAverage: number | null
  /** Average protein per moment on a counted day. */
  mealAverages: number[]
  /** Products that brought the most protein, biggest first. */
  top: Array<{ name: string; times: number; protein: number }>
}

export const MEAL_NAMES = MEAL_ORDER.map((m) => MEAL_SHORT[m])

const mealAt = (e: FoodEntry): number => MEAL_ORDER.indexOf(e.meal_type)

export interface DiaryInput {
  hero: string
  from: string
  to: string
  today: string
  limit: number
  drinkTarget: number
  dailyLog: Record<string, { potions?: number }>
  /** Everything known about the period; other days are ignored. */
  entries: readonly FoodEntry[]
  /** First day this family ever logged, as far as this device knows. */
  firstDay?: string | null
  profiles: ReadonlyArray<Pick<Profile, 'id' | 'display_name'>>
  /** Portion text of a product, e.g. "1 snee (30 g)". */
  servingOf?: (name: string) => string | undefined
}

export function buildDiary(input: DiaryInput): Diary {
  const { from, to, today, limit, dailyLog, drinkTarget } = input
  const nameOf = new Map(input.profiles.map((p) => [p.id, p.display_name]))
  const byDate = new Map<string, FoodEntry[]>()
  let first = input.firstDay ?? null
  for (const e of input.entries) {
    if (!first || e.date < first) first = e.date
    if (e.date >= from && e.date <= to) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e])
  }

  const toRow = (e: FoodEntry): DiaryRow => {
    const { name, amount } = parseEntryName(e.food_name || 'Zonder naam')
    const protein = round2(Number(e.protein_grams))
    const serving = amount.kind === 'portion' ? input.servingOf?.(name)?.trim() || '1 portie' : ''
    return {
      time: logTime(e),
      meal: MEAL_SHORT[e.meal_type] ?? '',
      name,
      amount:
        amount.kind === 'weight'
          ? gramsText(amount.grams)
          : amount.qty === 1
            ? serving
            : serving === '1 portie'
              ? `${qtyText(amount.qty)} ${amount.qty > 1 ? 'porties' : 'portie'}`
              : `${qtyText(amount.qty)} × ${serving}`,
      weight: amount.kind === 'weight' ? amount.grams : null,
      protein,
      phe: gramsToPhe(protein),
      by: (e.logged_by && nameOf.get(e.logged_by)) || 'Onbekend',
    }
  }

  const days: DiaryDay[] = []
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const entries = (byDate.get(date) ?? []).sort(
      (a, b) =>
        mealAt(a) - mealAt(b) ||
        (plateKey(a) === plateKey(b)
          ? (a.client_id ?? '').localeCompare(b.client_id ?? '')
          : a.created_at.localeCompare(b.created_at)),
    )
    const protein = round2(entries.reduce((n, e) => n + Number(e.protein_grams), 0))
    const state: DayState = !entries.length
      ? date === today
        ? 'open'
        : !first || date < first
          ? 'before'
          : 'none'
      : date === today
        ? 'open'
        : // the same rounding as everywhere in the app: 8,04 is not over 8,0
          Math.round(protein * 10) / 10 > limit
          ? 'over'
          : 'within'
    days.push({
      date,
      state,
      protein,
      phe: gramsToPhe(protein),
      meals: MEAL_ORDER.map((m) =>
        round2(entries.filter((e) => e.meal_type === m).reduce((n, e) => n + Number(e.protein_grams), 0)),
      ),
      rows: entries.map(toRow),
      drinks: drinkTarget > 0 && dailyLog[date] ? (dailyLog[date].potions ?? 0) : null,
    })
  }

  const counted = days.filter((d) => d.state === 'within' || d.state === 'over')
  const mean = (values: number[]): number | null =>
    values.length ? round2(values.reduce((n, v) => n + v, 0) / values.length) : null
  const top = new Map<string, { name: string; times: number; protein: number }>()
  for (const r of days.flatMap((d) => d.rows)) {
    const key = r.name.toLowerCase()
    const t = top.get(key) ?? { name: r.name, times: 0, protein: 0 }
    top.set(key, { ...t, times: t.times + 1, protein: round2(t.protein + r.protein) })
  }

  return {
    hero: input.hero,
    from,
    to,
    limit,
    drinkTarget,
    days,
    counted: counted.length,
    average: mean(counted.map((d) => d.protein)),
    within: counted.filter((d) => d.state === 'within').length,
    over: counted.filter((d) => d.state === 'over').length,
    none: days.filter((d) => d.state === 'none').length,
    drinksAverage: mean(days.flatMap((d) => (d.date !== today && d.drinks !== null ? [d.drinks] : []))),
    mealAverages: MEAL_ORDER.map((_, i) => mean(counted.map((d) => d.meals[i])) ?? 0),
    top: [...top.values()].filter((t) => t.protein > 0).sort((a, b) => b.protein - a.protein || b.times - a.times),
  }
}

/** Is there anything to put in a file? */
export const hasLogs = (d: Diary): boolean => d.days.some((day) => day.rows.length > 0)

export const dayCount = (n: number): string => `${n} ${n === 1 ? 'dag' : 'dagen'}`

/** "24 dec 2026" */
export const dateShort = (iso: string): string =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')

/** "11 december t/m 24 december 2026" */
export function periodText(from: string, to: string): string {
  const say = (iso: string, year: boolean): string =>
    new Date(`${iso}T12:00:00`).toLocaleDateString('nl-NL', {
      day: 'numeric',
      month: 'long',
      ...(year ? { year: 'numeric' } : {}),
    })
  return from === to ? say(to, true) : `${say(from, from.slice(0, 4) !== to.slice(0, 4))} t/m ${say(to, true)}`
}

/** Difference with the budget in words. */
export function budgetText(day: Pick<DiaryDay, 'protein' | 'state'>, limit: number): string {
  const gap = Math.round((day.protein - limit) * 10) / 10
  if (day.state === 'open') return 'loopt nog'
  if (gap > 0) return `${nlShort(gap)} g boven budget`
  return gap === 0 ? 'precies op budget' : `${nlShort(-gap)} g onder budget`
}

/** File name without spaces or accents: "voedingsdagboek-loek-2026-12-11-tm-2026-12-24". */
export function fileBase(d: Pick<Diary, 'hero' | 'from' | 'to'>): string {
  const who = d.hero
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .toLowerCase()
  return ['voedingsdagboek', who, d.from, ...(d.from === d.to ? [] : ['tm', d.to])].filter(Boolean).join('-')
}
