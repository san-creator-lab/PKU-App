import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { ComicBolt } from '@/components/ComicIcons'
import { HeroAvatar } from '@/components/HeroAvatar'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { addDays, formatShortNL, todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { isCompleteLogDay, levelForXp } from '@/lib/gamification'
import { buzz, HAPTIC } from '@/lib/haptics'
import { sfx } from '@/lib/sfx'

const SEEN_KEY = 'hero-fuel-morning-report-date'

/**
 * First-open-of-the-day recap card ("Missie Rapport") looking back at yesterday.
 * Strictly celebrates logging & Superdrankjes (NEVER protein grams or eating less),
 * and yields to the centralized celebration queue so max 1 dialog is ever open.
 */
export function MorningMissionReport() {
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  const badgeQueue = useAppStore((s) => s.badgeQueue)
  const levelUpPending = useAppStore((s) => s.levelUpPending)
  const rewardBurst = useAppStore((s) => s.rewardBurst)

  const today = todayISO()
  const yesterday = addDays(today, -1)

  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return true
    return localStorage.getItem(SEEN_KEY) === today
  })

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)

  const summary = useMemo(() => {
    const mealsCount = entries.filter((e) => e.date === yesterday).length
    const dayLog = gear.dailyLog?.[yesterday]
    const potionsCount = dayLog?.potions ?? 0
    const parentApproved = Boolean(dayLog?.approved)
    const hasActivity = mealsCount > 0 || potionsCount > 0 || parentApproved
    const complete = isCompleteLogDay({
      entries,
      date: yesterday,
      potionsTaken: potionsCount,
      potionTarget: gear.potionTarget,
      parentApproved,
    })
    return { mealsCount, potionsCount, parentApproved, hasActivity, complete }
  }, [entries, yesterday, gear.dailyLog, gear.potionTarget])

  const modalBusy = badgeQueue.length > 0 || levelUpPending || Boolean(rewardBurst)
  const open = Boolean(hero && !dismissed && summary.hasActivity && !modalBusy)

  function handleDismiss() {
    sfx.pop()
    buzz(HAPTIC.success)
    if (typeof window !== 'undefined') {
      localStorage.setItem(SEEN_KEY, today)
    }
    setDismissed(true)
  }

  if (!hero) return null

  const level = levelForXp(hero.xp)
  const streak = hero.streak_current ?? 0

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Ochtend Missie Rapport"
          className="fixed inset-0 z-40 flex items-center justify-center bg-ink/70 p-4 backdrop-blur-xs"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="comic-panel relative w-full max-w-sm bg-paper p-5 text-center"
            initial={{ scale: 0.86, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, y: 16, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          >
            <span className="inline-block rounded-[4px] border-2 border-ink bg-comic-yellow px-3 py-0.5 font-display text-xs font-black uppercase tracking-wider text-ink shadow-comic-sm">
              ⭐ Missie Rapport · {formatShortNL(yesterday)}
            </span>

            <h2 className="comic-heading mt-2 text-2xl text-ink">
              {summary.complete
                ? 'Gisteren netjes gelogd!'
                : 'Goed bezig gisteren, held!'}
            </h2>

            <div className="my-2 flex justify-center">
              <HeroAvatar
                state="green"
                level={level}
                size={136}
                gear={gear.equipped}
              />
            </div>

            {streak > 0 && (
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-comic-yellow px-3.5 py-1 font-display text-sm font-black text-ink shadow-comic-sm">
                <span aria-hidden="true">🔥</span>
                <span>
                  Logstreak: {streak} {streak === 1 ? 'dag' : 'dagen'}!
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 text-left">
              <div className="rounded-[8px] border-2 border-ink bg-white p-2.5 shadow-comic-sm">
                <div className="font-display text-lg font-black text-ink">
                  🍽️ {summary.mealsCount}
                </div>
                <div className="text-[11px] font-bold text-stone-600">
                  {summary.mealsCount === 1 ? 'maaltijd gelogd' : 'maaltijden gelogd'}
                </div>
              </div>
              <div className="rounded-[8px] border-2 border-ink bg-white p-2.5 shadow-comic-sm">
                <div className="font-display text-lg font-black text-comic-blue">
                  🧪 {summary.potionsCount}/{gear.potionTarget}
                </div>
                <div className="text-[11px] font-bold text-stone-600">
                  Superdrankjes
                </div>
              </div>
            </div>

            <p className="mt-3 text-xs font-bold text-stone-700">
              {summary.complete
                ? 'Supersterk! Vandaag wachten er weer nieuwe krachten in Bliksemstad.'
                : 'Elke log helpt Flits sterker worden. Klaar voor een nieuwe missie?'}
            </p>

            <button
              type="button"
              onClick={handleDismiss}
              className="btn-hero mt-4 min-h-[52px] w-full text-base"
            >
              <ComicBolt className="h-5 w-5 shrink-0" />
              <span>Start vandaag&apos;s missie!</span>
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
