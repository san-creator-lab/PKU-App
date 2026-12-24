import { useEffect, useState } from 'react'
import { heroProfileOf, useAppStore } from './useAppStore'

export interface FlightTeaser {
  /** Next mission, e.g. "Koeltoren-slalom". */
  title: string
  place: string
  bolts: number
  maxBolts: number
}

/** Next mission for the home screen. The campaign rules load after first paint. */
export function useFlightTeaser(): FlightTeaser | null {
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const myProfile = useAppStore((s) => s.myProfile)
  const storyProgress = useAppStore((s) => s.storyProgress)
  const heroId = heroProfileOf({ familyProfiles, myProfile })?.id
  const [teaser, setTeaser] = useState<FlightTeaser | null>(null)

  useEffect(() => {
    let alive = true
    void Promise.all([import('@/flight/career'), import('@/flight/sim/layout')])
      .then(([c, layout]) => {
        if (!alive) return
        const career = c.careerFrom(storyProgress.filter((r) => r.profile_id === heroId))
        const next = c.nextMission(career)
        setTeaser({ title: next.title, place: layout.districtById(next.district).name, bolts: career.total, maxBolts: c.MAX_BOLTS })
      })
      .catch(() => undefined)
    return () => { alive = false }
  }, [storyProgress, heroId])

  return teaser
}
