import type { FoodEntry, MealType } from '@/lib/backend/types'
import type { Gear } from '@/lib/economy'
import { isCompleteLogDay } from '@/lib/gamification'

export interface StampStatus {
  stamps: [boolean, boolean, boolean, boolean]
  complete: boolean
  /** Complete diary days in the last weeks: one balloon above the city each. */
  completeDays: number
}

const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']

/** What the diary shows in the city. Only looks at whether was logged, never at amounts. */
export function computeStampStatus(entries: readonly FoodEntry[], gear: Gear, today: string): StampStatus {
  const perDay = new Map<string, FoodEntry[]>()
  for (const e of entries) perDay.set(e.date, [...(perDay.get(e.date) ?? []), e])
  const done = (date: string): boolean =>
    isCompleteLogDay({
      entries: perDay.get(date) ?? [],
      date,
      potionsTaken: date === today ? gear.daily.potionsTaken : (gear.dailyLog[date]?.potions ?? 0),
      potionTarget: gear.potionTarget,
      parentApproved: Boolean(gear.dailyLog[date]?.approved),
    })
  const mine = new Set((perDay.get(today) ?? []).map((e) => e.meal_type))
  return {
    stamps: MEALS.map((m) => mine.has(m)) as StampStatus['stamps'],
    complete: done(today),
    completeDays: [...perDay.keys()].filter(done).length,
  }
}
