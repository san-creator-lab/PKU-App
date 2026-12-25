import { useMemo } from 'react'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import type { MealType } from '@/lib/backend'
import { todayISO } from '@/lib/dates'
import { dayTotal } from '@/lib/gamification'

export interface DayFuel {
  total: number
  limit: number
  /** Eating moments that already carry a stamp today. */
  stamped: ReadonlySet<MealType>
  tokens: number
}

/** The tank of today, or of another day, for every screen that previews a log. */
export function useDayFuel(date: string = todayISO()): DayFuel {
  const entries = useAppStore((s) => s.entries)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const myProfile = useAppStore((s) => s.myProfile)
  return useMemo(() => {
    const hero = heroProfileOf({ familyProfiles, myProfile })
    return {
      total: dayTotal(entries, date),
      limit: Number(hero?.daily_protein_limit ?? 8),
      stamped: new Set(entries.filter((e) => e.date === date).map((e) => e.meal_type)),
      tokens: hero?.game_tokens ?? 0,
    }
  }, [entries, familyProfiles, myProfile, date])
}
