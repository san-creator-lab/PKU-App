import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChallengeCard } from '@/components/ChallengeCard'
import { DailyCrystalCard } from '@/components/DailyCrystalCard'
import { DiaryStampCard } from '@/components/DiaryStampCard'
import { HeroAvatar, type AvatarState } from '@/components/HeroAvatar'
import { MealCard } from '@/components/MealCard'
import { MissionsPanel } from '@/components/MissionsPanel'
import { PotionTracker } from '@/components/PotionTracker'
import { PowerMeter } from '@/components/PowerMeter'
import { SpeechBubble } from '@/components/SpeechBubble'
import { StreakFlame } from '@/components/StreakFlame'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import { todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import {
  dayTotal,
  levelForXp,
  xpProgressInLevel,
  zoneFor,
} from '@/lib/gamification'
import { t } from '@/lib/i18n'
import { sfx } from '@/lib/sfx'

const STATE_MESSAGES: Record<AvatarState, string> = {
  charging: 'Tijd om op te laden! Zet je 1e missie in je dagboek! 🚀',
  green: 'Je bent supersterk vandaag! Tik op mij voor een high-five! ✋',
  yellow: 'Slim bezig met je dagboek, held — schild omhoog! 🛡️',
  red: 'Bijna vol! Supergoed dat je alles zo eerlijk bijhoudt!',
  over: 'Eerlijk gelogd = echte heldenmoed! Morgen weer een nieuwe missie! 💪',
}

const HIGH_FIVE_LINES = [
  'BAM! High-five, partner! Jij bent de baas over je dagboek! ✋',
  'Elke keer als jij iets invult, krijg ik meer superkracht! ⚡',
  'Psst… heb je vandaag al een Gouden Voltreffer (×2 buit) gepakt? 💥',
  'Spaar je munten voor een nieuw pak of ga ruimte-springen! 🚀',
  'Superhelden vergeten hun dagboek nooit — jij doet het top! 🌟',
]

export function HeroDashboard() {
  const navigate = useNavigate()
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  const refresh = useAppStore((s) => s.refresh)
  const { pull, refreshing } = usePullToRefresh(refresh)

  const [cheerIndex, setCheerIndex] = useState<number | null>(null)
  const [highFiveKey, setHighFiveKey] = useState(0)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const today = todayISO()
  const todayEntries = useMemo(
    () =>
      entries
        .filter((e) => e.date === today)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [entries, today],
  )

  const limit = Number(hero?.daily_protein_limit ?? 8)
  const total = dayTotal(entries, today)
  const state: AvatarState =
    todayEntries.length === 0 ? 'charging' : zoneFor(total, limit)

  const xp = hero?.xp ?? 0
  const level = levelForXp(xp)
  const xpProg = xpProgressInLevel(xp)

  function handleHeroHighFive() {
    sfx.pop()
    setHighFiveKey((k) => k + 1)
    setCheerIndex((prev) =>
      prev === null ? 0 : (prev + 1) % HIGH_FIVE_LINES.length,
    )
  }

  const bubbleText =
    cheerIndex !== null ? HIGH_FIVE_LINES[cheerIndex] : STATE_MESSAGES[state]

  return (
    <div
      className="flex flex-col gap-4 p-4 pt-5"
      style={{ transform: pull ? `translateY(${pull}px)` : undefined }}
    >
      {/* pull-to-refresh recharge indicator */}
      {(pull > 0 || refreshing) && (
        <div
          className="pointer-events-none absolute inset-x-0 -top-2 flex justify-center"
          aria-live="polite"
        >
          <motion.span
            className="text-3xl"
            animate={refreshing ? { rotate: 360 } : { rotate: pull * 3 }}
            transition={
              refreshing
                ? { duration: 0.8, repeat: Infinity, ease: 'linear' }
                : { duration: 0 }
            }
          >
            ⚡
          </motion.span>
          {refreshing && (
            <span className="ml-2 self-center font-display text-sm text-electric-400">
              Opladen…
            </span>
          )}
        </div>
      )}

      {/* Game HUD header with live XP bar, coins, arcade tokens & streak */}
      <header className="glass-card flex items-center justify-between gap-3 px-3.5 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="truncate font-display text-xl">
              Hoi {hero?.display_name ?? 'held'}!
            </h1>
            <span className="rounded-full bg-electric-500/20 px-2 py-0.5 font-display text-xs font-bold text-electric-300">
              Lvl {level}
            </span>
          </div>

          {/* Live mini XP bar */}
          <div className="mt-1 flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-electric-500 to-gold-400"
                animate={{ width: `${(xpProg.current / xpProg.needed) * 100}%` }}
                transition={{ type: 'spring', stiffness: 90, damping: 18 }}
              />
            </div>
            <span className="text-[10px] font-semibold tabular-nums text-slate-400">
              {xpProg.current}/{xpProg.needed} XP
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-3 text-xs font-bold">
            <Link to="/shop" className="text-gold-400 hover:underline">
              🪙 {hero?.coins ?? 0} munten
            </Link>
            <Link to="/avatar" className="text-electric-400 hover:underline">
              ⚡ {hero?.game_tokens ?? 0} game-tokens
            </Link>
          </div>
        </div>
        <StreakFlame
          streak={hero?.streak_current ?? 0}
          shields={hero?.streak_shields ?? 0}
        />
      </header>

      {/* Interactive Hero + PowerMeter */}
      <div className="flex flex-col items-center">
        <div className="relative flex w-full items-start justify-center gap-1">
          <motion.button
            type="button"
            onClick={handleHeroHighFive}
            whileTap={{ scale: 0.9, rotate: -4 }}
            aria-label="Geef je held een high-five!"
            className="relative"
          >
            <HeroAvatar
              state={state}
              level={level}
              size={148}
              gear={parseGear(hero).equipped}
            />
            <AnimatePresence>
              {highFiveKey > 0 && (
                <motion.span
                  key={highFiveKey}
                  initial={{ opacity: 1, y: 0, scale: 0.6 }}
                  animate={{ opacity: 0, y: -44, scale: 1.5 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.7 }}
                  className="pointer-events-none absolute -top-2 right-2 text-3xl"
                  aria-hidden="true"
                >
                  ✋⚡
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>

          <div className="mt-3 flex flex-col items-start gap-2">
            <SpeechBubble>{bubbleText}</SpeechBubble>
            <Link
              to="/avatar"
              className="ml-2 inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-display text-xs font-semibold text-electric-300 transition active:scale-95"
            >
              🕹️ Games &amp; Winkel →
            </Link>
          </div>
        </div>

        <div className="-mt-4">
          <PowerMeter total={total} limit={limit} size={264} />
        </div>
      </div>

      {/* 1. Daily Mystery Energy Crystal (unlocks on 1st diary log!) */}
      <DailyCrystalCard />

      {/* 2. Visual 4-moment Diary Stamp Card */}
      <DiaryStampCard />

      {/* 3. Amino Acid Superdrankjes */}
      <PotionTracker />

      {/* 4. Daily Missions + Bonus Chest */}
      <MissionsPanel />

      <ChallengeCard />

      <section aria-label={t('dash.todayMeals')}>
        <h2 className="mb-2 font-display text-xl">
          📖 Gelogd in je dagboek ({todayEntries.length})
        </h2>
        {todayEntries.length === 0 ? (
          <div className="glass-card p-5 text-center text-slate-300">
            {t('dash.noMeals')}
          </div>
        ) : (
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
            {todayEntries.map((entry) => (
              <MealCard key={entry.id} entry={entry} profiles={familyProfiles} />
            ))}
          </div>
        )}
      </section>

      {/* Quick add FAB */}
      <motion.button
        className="fixed bottom-24 right-5 z-30 flex h-16 w-16 animate-pulse-glow items-center justify-center rounded-full bg-gold-500 text-3xl shadow-glow-gold"
        whileTap={{ scale: 0.9 }}
        onClick={() => navigate('/add')}
        aria-label={t('dash.addFuel')}
      >
        ⚡
      </motion.button>
    </div>
  )
}
