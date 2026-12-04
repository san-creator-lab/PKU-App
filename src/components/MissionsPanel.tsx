import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { ComicStar } from '@/components/ComicIcons'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { parseGear, type ShopItem } from '@/lib/economy'
import { todayISO } from '@/lib/dates'
import { buzz } from '@/lib/haptics'
import { allMissionsClaimed, missionStates } from '@/lib/missions'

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
    <section className="comic-panel p-4" aria-label="Dagmissies">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="comic-heading text-lg text-ink">Dagmissies 🎯</h2>
        <span className="font-display text-xs font-black text-stone-600">
          {missions.filter((m) => m.claimed).length}/{missions.length} klaar
        </span>
      </div>

      <ul className="flex flex-col gap-2">
        {missions.map((mission) => (
          <li
            key={mission.id}
            className={`flex min-h-[52px] items-center gap-3 rounded-[8px] border-2 border-ink px-3 py-2 ${
              mission.claimed
                ? 'bg-comic-green/35'
                : mission.completed
                  ? 'bg-comic-yellow/45'
                  : 'bg-paper/60'
            }`}
          >
            <span className="text-2xl" aria-hidden="true">
              {mission.claimed ? '✅' : mission.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-sm font-black text-ink">
                {mission.title}
              </div>
              <div className="truncate text-xs font-semibold text-stone-600">
                {mission.description}
              </div>
              {mission.target > 1 && !mission.claimed && (
                <div className="mt-1 h-2 w-24 overflow-hidden rounded-[2px] border border-ink bg-white">
                  <div
                    className="h-full bg-comic-yellow transition-all"
                    style={{ width: `${(mission.current / mission.target) * 100}%` }}
                  />
                </div>
              )}
            </div>
            {mission.claimed ? (
              <span className="font-display text-xs font-black text-ink">+15 ⭐</span>
            ) : mission.completed ? (
              <motion.button
                className="flex min-h-[38px] items-center gap-1 rounded-[6px] border-2 border-ink bg-ink px-3 font-display text-xs font-black text-comic-yellow shadow-comic-sm"
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  buzz()
                  void claimMission(mission.id)
                }}
              >
                <span>CLAIM</span>
                <ComicStar className="h-3.5 w-3.5 shrink-0" />
              </motion.button>
            ) : (
              <span className="font-display text-xs font-black tabular-nums text-stone-500">
                {mission.current}/{mission.target}
              </span>
            )}
          </li>
        ))}
      </ul>

      <AnimatePresence>
        {chestAvailable && (
          <motion.button
            className="btn-hero mt-3 w-full"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => void handleChest()}
            disabled={chestBusy}
          >
            🎁 Open je bonuskist!
          </motion.button>
        )}
      </AnimatePresence>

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
              <div className="text-7xl" aria-hidden="true">🎁</div>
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
                Yes! 🎉
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
