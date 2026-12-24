import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ComicBottle, ComicFlame, ComicPlate } from '@/components/ComicIcons'
import { ComicRays } from '@/components/ComicRays'
import { HeroAvatar } from '@/components/HeroAvatar'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { useDialogFocus } from '@/hooks/useDialogFocus'
import { useIsTablet } from '@/hooks/useIsTablet'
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
  const loot = useAppStore((s) => s.loot)

  const tablet = useIsTablet()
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

  // Streaks are evaluated right after boot and may bring a card. Waiting a
  // moment keeps this report from flashing up and giving way again.
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setSettled(true), 900)
    return () => clearTimeout(id)
  }, [])

  const modalBusy = badgeQueue.length > 0 || levelUpPending || Boolean(rewardBurst) || Boolean(loot)
  const open = Boolean(settled && hero && !dismissed && summary.hasActivity && !modalBusy)

  function handleDismiss() {
    sfx.pop()
    buzz(HAPTIC.success)
    if (typeof window !== 'undefined') {
      localStorage.setItem(SEEN_KEY, today)
    }
    setDismissed(true)
  }

  const panel = useRef<HTMLDivElement>(null)
  useDialogFocus(open, panel, handleDismiss)

  if (!hero) return null

  const streak = hero.streak_current ?? 0
  const facts: Array<{ icon: JSX.Element; value: string; label: string }> = [
    {
      icon: <ComicPlate className="h-6 w-6" />,
      value: String(summary.mealsCount),
      label: 'keer gelogd',
    },
    ...(gear.potionTarget > 0
      ? [{ icon: <ComicBottle className="h-6 w-6" />, value: `${summary.potionsCount}/${gear.potionTarget}`, label: 'superdrankjes' }]
      : []),
    ...(streak > 0
      ? [{ icon: <ComicFlame className="h-6 w-6" />, value: String(streak), label: streak === 1 ? 'dag op rij' : 'dagen op rij' }]
      : []),
  ]

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panel}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Missierapport van gisteren"
          className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-ink/70 p-4 outline-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
        >
          <motion.div
            className="relative my-auto w-full max-w-md overflow-hidden rounded-[14px] border-[4px] border-ink bg-comic-yellow p-5 text-center shadow-[8px_8px_0_#141414] lg:flex lg:max-w-[720px] lg:items-end lg:gap-6 lg:px-7 lg:pb-7 lg:text-left"
            initial={{ scale: 0.86, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, y: 16, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          >
            <ComicRays className="text-[#FFE566]" cx={tablet ? 20 : 50} cy={40} />
            <div className="relative flex justify-center lg:-mb-7 lg:shrink-0">
              <HeroAvatar state="green" level={levelForXp(hero.xp)} size={tablet ? 300 : 170} gear={gear.equipped} wave />
            </div>
            <div className="relative min-w-0 flex-1">
              <p className="mt-3 inline-block -rotate-2 rounded-[6px] border-[3px] border-ink bg-white px-3 py-1 text-[13px] font-black text-ink">
                Missierapport · {formatShortNL(yesterday)}
              </p>
              <h2 className="comic-heading mt-2.5 text-[34px] leading-none text-ink lg:text-[42px]">
                {summary.complete ? 'Gisteren alles gelogd!' : 'Goed bezig gisteren!'}
              </h2>
              <ul className="mt-4 grid auto-cols-fr grid-flow-col gap-2">
                {facts.map((f) => (
                  <li key={f.label} className="flex flex-col items-center rounded-[10px] border-[3px] border-ink bg-white px-1.5 py-2 text-ink">
                    <span className="flex items-center gap-1.5">
                      {f.icon}
                      <span className="font-comic text-[30px] font-extrabold leading-none">{f.value}</span>
                    </span>
                    <span className="mt-1 text-xs font-black leading-4">{f.label}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[15px] font-extrabold leading-5 text-ink">
                {summary.complete ? 'Vandaag wacht er weer een nieuwe missie.' : 'Elke log maakt je held sterker.'}
              </p>
              <button
                type="button"
                data-autofocus
                onClick={handleDismiss}
                className="comic-heading mt-4 flex h-[60px] w-full items-center justify-center rounded-[10px] border-[3px] border-ink bg-comic-red text-[26px] text-white shadow-[4px_4px_0_#141414] transition active:translate-x-[2px] active:translate-y-[2px]"
              >
                Start vandaag!
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
