import { motion } from 'framer-motion'
import { useState } from 'react'
import {
  ComicApple,
  ComicBolt,
  ComicBook,
  ComicCheck,
  ComicChest,
  ComicGamepad,
  ComicPerson,
  ComicScanFrame,
  ComicSun,
  type IconProps,
} from '@/components/ComicIcons'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { COINS, parseGear } from '@/lib/economy'
import { todayISO } from '@/lib/dates'
import { buzz } from '@/lib/haptics'
import { allMissionsClaimed, missionStates } from '@/lib/missions'

const MISSION_ICONS: Record<string, (props: IconProps) => JSX.Element> = {
  log3: ComicBolt,
  morning: ComicSun,
  fruitveg: ComicApple,
  scan: ComicScanFrame,
  handboek: ComicBook,
  zelf2: ComicPerson,
  game1: ComicGamepad,
}

/** Three daily missions + bonus chest (`reference/basis.html` lines 181–219). */
export function MissionsPanel() {
  const entries = useAppStore((s) => s.entries)
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const claimMission = useAppStore((s) => s.claimMission)
  const openChest = useAppStore((s) => s.openChest)

  const [chestBusy, setChestBusy] = useState(false)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)
  const today = todayISO()

  const missions = missionStates(today, {
    entries: entries.filter((e) => e.date === today),
    heroId: hero?.id ?? null,
    gear,
  })

  const allClaimed = allMissionsClaimed(missions)
  const chestAvailable = allClaimed && !gear.daily.chestOpened

  async function handleChest() {
    setChestBusy(true)
    buzz()
    try {
      await openChest()
    } finally {
      setChestBusy(false)
    }
  }

  return (
    <section
      className="flex h-full flex-col rounded-[14px] border-[3px] border-ink bg-white p-4 shadow-[6px_6px_0_#141414]"
      aria-label="Dagmissies"
    >
      <div className="flex min-h-[28px] flex-wrap items-center justify-between gap-x-3">
        <h2 className="comic-heading text-[26px] text-ink">Dagmissies</h2>
        <span className="font-display text-[13px] font-black text-muted">
          {missions.filter((m) => m.claimed).length} van {missions.length} gehaald
        </span>
      </div>

      <ul className="mt-2.5 flex flex-col gap-2">
        {missions.map((mission) => {
          const Icon = MISSION_ICONS[mission.id] ?? ComicBolt
          return (
            <li key={mission.id} className="flex min-h-[52px] items-center gap-2.5">
              <span
                aria-hidden="true"
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] border-[2.5px] border-ink text-ink ${
                  mission.claimed
                    ? 'bg-comic-green'
                    : mission.completed
                      ? 'bg-comic-yellow'
                      : 'bg-white'
                }`}
              >
                <Icon className="h-[22px] w-[22px]" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-display text-sm font-black leading-tight text-ink">
                  {mission.title}
                </div>
                <div className="text-xs font-bold leading-tight text-muted">
                  {mission.description}
                </div>
              </div>
              {mission.claimed ? (
                <span className="flex w-[92px] shrink-0 items-center justify-center gap-1 font-display text-[13px] font-black text-green-text">
                  <ComicCheck className="h-[18px] w-[18px]" />
                  Binnen
                </span>
              ) : mission.completed ? (
                <motion.button
                  type="button"
                  aria-label={`Pak ${COINS.MISSION} sterren voor ${mission.title}`}
                  className="comic-heading flex h-12 w-[92px] shrink-0 items-center justify-center gap-1 rounded-[8px] border-[3px] border-ink bg-comic-yellow text-lg text-ink shadow-[3px_3px_0_#141414]"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    buzz()
                    void claimMission(mission.id)
                  }}
                >
                  Pak +{COINS.MISSION}
                </motion.button>
              ) : (
                <span className="w-[92px] shrink-0 text-center font-display text-[13px] font-black tabular-nums text-muted">
                  {mission.current} van {mission.target}
                </span>
              )}
            </li>
          )
        })}
      </ul>

      <div className="min-h-2 flex-1" />

      {chestAvailable ? (
        <motion.button
          type="button"
          className="btn-hero mt-2 w-full"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          onClick={() => void handleChest()}
          disabled={chestBusy}
        >
          <ComicChest className="h-6 w-6 shrink-0" />
          Open je bonuskist!
        </motion.button>
      ) : (
        <p className="flex min-h-[28px] items-center gap-2 font-display text-[13px] font-extrabold text-ink">
          <ComicChest className="h-5 w-5 shrink-0" />
          {gear.daily.chestOpened
            ? 'Bonuskist geopend. Morgen weer een!'
            : 'Alle 3 gepakt? Bonuskist open!'}
        </p>
      )}
    </section>
  )
}
