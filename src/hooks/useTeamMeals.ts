import { useMemo } from 'react'
import { useAppStore } from '@/hooks/useAppStore'
import { teamMeals, type TeamMeal } from '@/lib/teamMeals'

/** The named meals of this family, of both parents together. */
export function useTeamMeals(): TeamMeal[] {
  const profiles = useAppStore((s) => s.familyProfiles)
  return useMemo(() => teamMeals(profiles), [profiles])
}
