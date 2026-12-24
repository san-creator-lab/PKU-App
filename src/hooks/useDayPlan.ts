import { useMemo } from 'react'
import { useAppStore } from '@/hooks/useAppStore'
import type { MealType } from '@/lib/backend'
import { todayISO } from '@/lib/dates'
import { openPlans, plannedMeals, reservedFuel, type PlannedMeal } from '@/lib/dayPlan'
import { listNL } from '@/lib/format'
import { MEAL_ORDER, MEAL_SHORT } from '@/lib/i18n'

export interface DayPlan {
  /** Everything laid out for the day, eaten or not. */
  all: Partial<Record<MealType, PlannedMeal>>
  /** What still waits. */
  open: Partial<Record<MealType, PlannedMeal>>
  /** Fuel kept for other moments than this one. */
  reserved: (except?: MealType) => number
  /** "avondeten", or "tussendoor en avondeten". */
  reservedFor: (except?: MealType) => string
  makerOf: (plan: PlannedMeal) => string
}

/** Meals that parents have laid out for a day. */
export function useDayPlan(date: string = todayISO()): DayPlan {
  const profiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  return useMemo(() => {
    const open = openPlans(profiles, entries, date)
    return {
      all: plannedMeals(profiles, date),
      open,
      reserved: (except) => reservedFuel(open, except),
      reservedFor: (except) =>
        listNL(MEAL_ORDER.filter((m) => m !== except && open[m]).map((m) => MEAL_SHORT[m].toLowerCase())),
      makerOf: (plan) => profiles.find((p) => p.id === plan.by)?.display_name.replace(/ \(.*\)$/, '') ?? 'je team',
    }
  }, [profiles, entries, date])
}
