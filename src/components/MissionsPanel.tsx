import { AnimatePresence, motion } from 'framer-motion'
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
  ComicStar,
  ComicSun,
  type IconProps,
} from '@/components/ComicIcons'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { COINS, parseGear, type ShopItem } from '@/lib/economy'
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

  const [chestResult, setChestResult] = useState<{
    coins: number
    item: ShopItem | null
  } | null>(null)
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
      const result = await openChest()
      if (result) setChestResult(result)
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

      <AnimatePresence>
        {chestResult && (
          <motion.div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label="Bonuskist"
          >
            <motion.div
              className="w-full max-w-sm rounded-[12px] border-[4px] border-ink bg-comic-yellow p-7 text-center shadow-[6px_6px_0_#141414]"
              initial={{ scale: 0.6, y: 40 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 240, damping: 22 }}
            >
              <ComicChest className="mx-auto h-20 w-20" />
              <h2 className="comic-heading mt-2 text-3xl text-ink">Bonuskist!</h2>
              <p className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-[8px] border-2 border-ink bg-ink px-4 py-1.5 font-display text-2xl font-black text-comic-yellow shadow-comic-sm">
                <ComicStar className="h-6 w-6 shrink-0" />
                <span>+{chestResult.coins} sterren</span>
              </p>
              {chestResult.item && (
                <div className="mt-3 rounded-[8px] border-2 border-ink bg-white p-3 shadow-comic-sm">
                  <div className="text-3xl" aria-hidden="true">{chestResult.item.emoji}</div>
                  <div className="font-display font-black text-ink">
                    Verrassing: {chestResult.item.name}!
                  </div>
                </div>
              )}
              <button className="btn-gold mt-5 w-full" onClick={() => setChestResult(null)} autoFocus>
                Yes!
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
