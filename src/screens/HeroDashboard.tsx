import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AdventureCard } from '@/components/basis/AdventureCard'
import { FuelPanel } from '@/components/basis/FuelPanel'
import { HeroStage } from '@/components/basis/HeroStage'
import { NextUpCard } from '@/components/basis/NextUpCard'
import { QuickPlate } from '@/components/basis/QuickPlate'
import { StreakCard } from '@/components/basis/StreakCard'
import {
  ComicArrowRight,
  ComicBolt,
  ComicBook,
  ComicCheck,
  ComicCross,
  ComicFlame,
  ComicPlus,
  ComicStar,
} from '@/components/ComicIcons'
import { DailyCrystalCard } from '@/components/DailyCrystalCard'
import { FuelTank } from '@/components/FuelTank'
import { HeroAvatar, type AvatarState } from '@/components/HeroAvatar'
import { MealCard } from '@/components/MealCard'
import { MissionsPanel } from '@/components/MissionsPanel'
import { FixSheet, type FixView } from '@/components/plate/FixSheet'
import { MorningMissionReport } from '@/components/MorningMissionReport'
import { SpeechBubble } from '@/components/SpeechBubble'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { useDayPlan } from '@/hooks/useDayPlan'
import { useIsTablet } from '@/hooks/useIsTablet'
import { useNow } from '@/hooks/useNow'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import type { MealType } from '@/lib/backend'
import { todayISO } from '@/lib/dates'
import { COINS, parseGear } from '@/lib/economy'
import {
  dayTotal,
  levelForXp,
  xpProgressInLevel,
  zoneFor,
} from '@/lib/gamification'
import { buzz } from '@/lib/haptics'
import { MEAL_ORDER } from '@/lib/i18n'
import { perPlate } from '@/lib/plate'
import { determineNextUp, motivationFor } from '@/lib/nextUp'
import { sfx } from '@/lib/sfx'
import { speak } from '@/lib/voice'

// Short, punchy comic-book shouts (also read aloud by the hero voice!)
const STATE_MESSAGES: Record<AvatarState, string> = {
  charging: 'TIJD VOOR ACTIE!',
  green: 'KA-BOEM! TOP!',
  yellow: 'SCHILD OMHOOG!',
  red: 'BIJNA VOL, HELD!',
  over: 'MORGEN NIEUWE KRACHT!',
}

const HIGH_FIVE_LINES = [
  'KA-BOEM! HIGH-FIVE!',
  'JIJ BENT SUPERSTERK!',
  'PAK DIE DUBBELE BUIT!',
  'SPAAR STERREN VOOR GEAR!',
  'BAAS OVER JE DAGBOEK!',
]

export function HeroDashboard() {
  const navigate = useNavigate()
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  const badges = useAppStore((s) => s.badges)
  const drinkPotion = useAppStore((s) => s.drinkPotion)
  const claimStampBonus = useAppStore((s) => s.claimStampBonus)
  const refresh = useAppStore((s) => s.refresh)
  const { pull, refreshing } = usePullToRefresh(refresh)
  const isTablet = useIsTablet()

  const [cheerIndex, setCheerIndex] = useState<number | null>(null)
  const [highFiveKey, setHighFiveKey] = useState(0)
  const [showMoreMissions, setShowMoreMissions] = useState(false)
  const [fix, setFix] = useState<FixView | null>(null)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)
  const now = useNow()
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
  const reserved = useDayPlan().reserved()
  const state: AvatarState =
    todayEntries.length === 0 ? 'charging' : zoneFor(total, limit)

  const xp = hero?.xp ?? 0
  const level = levelForXp(xp)
  const xpProg = xpProgressInLevel(xp)

  function handleHeroHighFive() {
    sfx.pop()
    buzz()
    setHighFiveKey((k) => k + 1)
    const next = cheerIndex === null ? 0 : (cheerIndex + 1) % HIGH_FIVE_LINES.length
    setCheerIndex(next)
    speak(HIGH_FIVE_LINES[next])
  }

  const bubbleText =
    cheerIndex !== null ? HIGH_FIVE_LINES[cheerIndex] : STATE_MESSAGES[state]

  // Meal stamp status
  const hasBreakfast = todayEntries.some((e) => e.meal_type === 'breakfast')
  const hasLunch = todayEntries.some((e) => e.meal_type === 'lunch')
  const hasSnack = todayEntries.some((e) => e.meal_type === 'snack')
  const hasDinner = todayEntries.some((e) => e.meal_type === 'dinner')
  const stampedCount = [hasBreakfast, hasLunch, hasSnack, hasDinner].filter(Boolean).length

  // Right-side primary tile adapts to time of day (Middag vs Avondeten)
  const hour = now.getHours()
  const rightSlot: { meal: MealType; label: string; done: boolean } =
    !hasLunch && hour < 15
      ? { meal: 'lunch', label: 'Middageten', done: hasLunch }
      : { meal: 'dinner', label: 'Avondeten', done: hasDinner }

  const potionTarget = gear.potionTarget
  const potionsTaken = Math.min(potionTarget, gear.daily.potionsTaken)
  const potionsDone = potionTarget > 0 && potionsTaken >= potionTarget

  // Next collectible card teaser (red comic banner at bottom)
  const cardTeaser = useMemo(() => {
    const earnedSet = new Set(
      badges.filter((b) => b.profile_id === hero?.id).map((b) => b.badge_type),
    )
    const streak = hero?.streak_current ?? 0

    if (!earnedSet.has('diary_day_4') && stampedCount > 0 && stampedCount < 4) {
      return {
        label: `NOG ${4 - stampedCount} STEMPEL${4 - stampedCount === 1 ? '' : 'S'}: DAGBOEK-KAART!`,
        progress: stampedCount / 4,
      }
    }
    const milestones: Array<{ target: number; type: string; name: string }> = [
      { target: 3, type: 'streak_3', name: 'GOEDE START!' },
      { target: 7, type: 'on_fire', name: 'ON FIRE-KAART!' },
      { target: 14, type: 'streak_14', name: 'SUPERGELEIDER!' },
      { target: 30, type: 'streak_30', name: 'MAANKAART!' },
      { target: 60, type: 'streak_60', name: 'RAKETKAART!' },
    ]
    for (const m of milestones) {
      if (!earnedSet.has(m.type) && streak < m.target) {
        const rem = m.target - streak
        return {
          label: `NOG ${rem} ${rem === 1 ? 'DAG' : 'DAGEN'}: ${m.name}`,
          progress: Math.max(0.12, streak / m.target),
        }
      }
    }
    return {
      label: `BEKIJK JE KAARTENBOEK (${earnedSet.size} VERZAMELD)!`,
      progress: Math.min(1, earnedSet.size / 28),
    }
  }, [badges, hero, stampedCount])

  const crystalReady = todayEntries.length > 0 && !gear.daily.crystalOpened
  const stampJackpotReady = stampedCount >= 4 && !gear.daily.stampBonusClaimed

  const nextUp = useMemo(() => {
    const logged: MealType[] = []
    if (hasBreakfast) logged.push('breakfast')
    if (hasLunch) logged.push('lunch')
    if (hasSnack) logged.push('snack')
    if (hasDinner) logged.push('dinner')
    return determineNextUp({
      loggedMeals: logged,
      potionsTaken,
      potionTarget,
      now,
    })
  }, [hasBreakfast, hasLunch, hasSnack, hasDinner, potionsTaken, potionTarget, now])

  const nextUpMotivation = motivationFor({
    stampedCount,
    potionsTaken,
    potionTarget,
    hasDiaryCard: badges.some(
      (b) => b.profile_id === hero?.id && b.badge_type === 'diary_day_4',
    ),
  })

  return (
    <>
    <FixSheet view={fix} onView={setFix} />
    <div style={{ transform: pull ? `translateY(${pull}px)` : undefined }}>
      {/* Pull-to-refresh indicator (phone + tablet) */}
      {(pull > 0 || refreshing) && (
        <div
          className="pointer-events-none absolute inset-x-0 top-1 z-10 flex justify-center"
          aria-live="polite"
        >
          <span className="inline-flex items-center gap-1.5 rounded border-2 border-ink bg-comic-yellow px-2 py-0.5 font-display text-xs font-black text-ink">
            <ComicBolt className="h-3.5 w-3.5" />
            Opladen…
          </span>
        </div>
      )}
      {isTablet ? (
      /* ==================== TABLET LANDSCAPE (lg >= 1024px) ==================== */
      <div className="flex flex-col gap-4 px-7 py-6">
        {/* Top bar (60px) */}
        <header className="flex h-[60px] items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Link
              to="/avatar"
              aria-label={`Level ${level}, naar heldenkamer`}
              className="comic-heading flex h-[52px] w-[52px] shrink-0 -rotate-6 items-center justify-center rounded-[6px] border-[3px] border-ink bg-comic-red text-[32px] text-white shadow-[3px_3px_0_#141414] transition active:scale-95"
            >
              {level}
            </Link>
            <div className="flex min-w-0 flex-col gap-1.5">
              <h1 className="comic-heading truncate text-[34px] text-ink">
                Hoi {hero?.display_name ?? 'held'}!
              </h1>
              <div className="flex items-center gap-2.5">
                <div
                  className="h-3.5 w-[180px] overflow-hidden rounded-[3px] border-[2.5px] border-ink bg-white"
                  role="progressbar"
                  aria-valuenow={xpProg.current}
                  aria-valuemin={0}
                  aria-valuemax={xpProg.needed}
                  aria-label={`${xpProg.current} van ${xpProg.needed} XP`}
                >
                  <motion.div
                    className="h-full bg-comic-yellow"
                    animate={{ width: `${Math.max(8, (xpProg.current / xpProg.needed) * 100)}%` }}
                    transition={{ type: 'spring', stiffness: 90, damping: 18 }}
                  />
                </div>
                <span className="text-xs font-extrabold text-muted">
                  {xpProg.current} / {xpProg.needed} XP naar level {level + 1}
                </span>
              </div>
            </div>
          </div>

          {/* Right status pills: streak, speelbeurten, sterren */}
          <div className="flex shrink-0 items-center gap-3">
            <div className="flex h-12 items-center gap-2 rounded-[8px] border-[3px] border-ink bg-white px-3.5 shadow-[3px_3px_0_#141414]">
              <ComicFlame className="h-[22px] w-[22px]" />
              <span className="comic-heading text-[22px] text-ink">
                {hero?.streak_current ?? 0} {hero?.streak_current === 1 ? 'dag' : 'dagen'}
              </span>
            </div>
            <Link
              to="/avatar"
              className="flex h-12 items-center gap-2 rounded-[8px] border-[3px] border-ink bg-white px-3.5 shadow-[3px_3px_0_#141414]"
            >
              <ComicBolt className="h-[22px] w-[22px]" />
              <span className="comic-heading text-[22px] text-ink">
                {hero?.game_tokens ?? 0} beurten
              </span>
            </Link>
            <Link
              to="/shop"
              className="flex h-12 items-center gap-2 rounded-[8px] border-[3px] border-ink bg-comic-yellow px-3.5 shadow-[3px_3px_0_#141414]"
            >
              <ComicStar className="h-[22px] w-[22px]" />
              <span className="comic-heading text-[22px] tabular-nums text-ink">
                {(hero?.coins ?? 0).toLocaleString('nl-NL')}
              </span>
            </Link>
          </div>
        </header>

        {/* Two-column body */}
        <div className="flex items-start gap-5">
          {/* Left column (344px, 392px from 1180px): Hero podium + Adventure card */}
          <div className="flex w-[344px] shrink-0 flex-col gap-4 min-[1180px]:w-[392px]">
            <HeroStage
              state={state}
              level={level}
              gear={gear.equipped}
              bubbleText={bubbleText}
              onHighFive={handleHeroHighFive}
            />
            <AdventureCard />
          </div>

          {/* Right column (flex-1): FuelPanel, bonus cards, NextUpCard, Missions + Streak */}
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <FuelPanel total={total} limit={limit} />

            {crystalReady && <DailyCrystalCard />}

            {stampJackpotReady && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  buzz()
                  void claimStampBonus()
                }}
                className="comic-panel flex min-h-[60px] w-full items-center justify-between bg-comic-yellow px-4 py-3 text-left"
              >
                <div>
                  <div className="comic-heading text-xl text-ink">
                    Alle 4 stempels vol!
                  </div>
                  <div className="text-xs font-extrabold text-ink">
                    Pak je Dagboek-bonus: +{COINS.STAMP_CARD_BONUS} sterren &amp; +1 speelbeurt!
                  </div>
                </div>
                <span className="comic-heading rounded-[8px] border-[3px] border-ink bg-comic-red px-4 py-2 text-lg text-white shadow-[3px_3px_0_#141414]">
                  Pak buit!
                </span>
              </motion.button>
            )}

            <NextUpCard
              nextUp={nextUp}
              motivationText={nextUpMotivation}
              stamps={{
                breakfast: hasBreakfast,
                lunch: hasLunch,
                snack: hasSnack,
                dinner: hasDinner,
              }}
              potionsTaken={potionsTaken}
              potionTarget={potionTarget}
              onDrinkPotion={() => {
                buzz()
                if (!potionsDone) void drinkPotion()
              }}
            />

            <div className="flex flex-col items-stretch gap-4 min-[1180px]:flex-row">
              <div className="min-w-0 flex-1">
                <MissionsPanel />
              </div>
              <StreakCard
                streak={hero?.streak_current ?? 0}
                shields={hero?.streak_shields ?? 1}
                today={today}
                entries={entries}
                gear={gear}
              />
            </div>
          </div>
        </div>
      </div>
      ) : (
      /* ==================== PHONE & PORTRAIT (< lg) ==================== */
      <div className="flex flex-col gap-3.5 px-4 pb-4 pt-4">
      {/* 1. COMIC TOP BAR: Tilted Red Level Square + HOI [NAAM]! + XP Bar + Star Box */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/avatar"
            aria-label={`Level ${level}, naar heldenkamer`}
            className="flex h-12 w-12 shrink-0 -rotate-6 items-center justify-center rounded-[4px] border-[3px] border-ink bg-comic-red font-display text-2xl font-black text-white shadow-[3px_3px_0_#141414] transition active:scale-95"
          >
            {level}
          </Link>
          <div className="min-w-0">
            <h1 className="comic-heading truncate text-2xl leading-none text-ink">
              Hoi {hero?.display_name ?? 'held'}!
            </h1>
            <div
              className="mt-1.5 h-3.5 w-full max-w-[112px] overflow-hidden rounded-[2px] border-[2.5px] border-ink bg-white sm:max-w-[144px]"
              role="progressbar"
              aria-valuenow={xpProg.current}
              aria-valuemin={0}
              aria-valuemax={xpProg.needed}
              aria-label={`${xpProg.current} van ${xpProg.needed} XP`}
            >
              <motion.div
                className="h-full bg-comic-yellow"
                animate={{ width: `${Math.max(8, (xpProg.current / xpProg.needed) * 100)}%` }}
                transition={{ type: 'spring', stiffness: 90, damping: 18 }}
              />
            </div>
          </div>
        </div>

        <Link
          to="/schrift"
          aria-label={`Logstreak: ${hero?.streak_current ?? 0} ${hero?.streak_current === 1 ? 'dag' : 'dagen'} op rij`}
          className="flex h-12 items-center gap-1.5 rounded-[8px] border-[3px] border-ink bg-white px-2.5 font-display text-lg font-black text-ink shadow-[3px_3px_0_#141414] active:translate-x-px active:translate-y-px"
        >
          <ComicFlame className="h-[22px] w-[22px]" />
          <span>{hero?.streak_current ?? 0}</span>
        </Link>
        <Link
          to="/shop"
          aria-label={`${hero?.coins ?? 0} sterren, naar de winkel`}
          className="flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-[6px] border-[3px] border-ink bg-white px-3.5 py-1.5 font-display text-xl font-black text-ink shadow-[4px_4px_0_#141414] transition active:translate-x-[1px] active:translate-y-[1px] active:shadow-comic-sm"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <polygon
              points="12,2 15,9 22,9.5 16.8,14.2 18.5,21.5 12,17.6 5.5,21.5 7.2,14.2 2,9.5 9,9"
              fill="#FFD60A"
              stroke="#141414"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </svg>
          <span>{hero?.coins ?? 0}</span>
        </Link>
      </header>

      {/* 2. COMIC SUNBURST STAGE + HERO + SPEECH BALLOON */}
      <div className="relative flex min-h-[225px] flex-col items-center justify-end overflow-hidden pt-6">
        {/* Radiating yellow comic action rays */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 380 230"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <g fill="#FFE566" opacity="0.88">
            <polygon points="190,130 -20,35 15,0" />
            <polygon points="190,130 65,-15 118,-15" />
            <polygon points="190,130 172,-20 215,-20" />
            <polygon points="190,130 270,-15 325,-10" />
            <polygon points="190,130 375,15 405,65" />
            <polygon points="190,130 405,120 405,165" />
            <polygon points="190,130 -25,115 -25,162" />
          </g>
        </svg>

        {/* Speech balloon top-right */}
        <div className="z-10 self-end pr-1">
          <SpeechBubble say={bubbleText}>{bubbleText}</SpeechBubble>
        </div>

        {/* Tappable Comic Stripheld */}
        <motion.button
          type="button"
          onClick={handleHeroHighFive}
          whileTap={{ scale: 0.92, rotate: -3 }}
          aria-label="Geef je held een high-five!"
          className="relative z-10 -mt-2"
        >
          <HeroAvatar
            state={state}
            level={level}
            size={172}
            gear={gear.equipped}
          />
          <AnimatePresence>
            {highFiveKey > 0 && (
              <motion.span
                key={highFiveKey}
                initial={{ opacity: 1, y: 0, scale: 0.6, rotate: -12 }}
                animate={{ opacity: 0, y: -44, scale: 1.35, rotate: 8 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.7 }}
                className="pointer-events-none absolute -left-4 top-2 rounded border-2 border-ink bg-comic-yellow px-2 py-0.5 font-display text-xs font-black text-ink shadow-comic-sm"
                aria-hidden="true"
              >
                Bam!
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>

      {/* 3. SEGMENTED COMIC BLOCK FUEL METER */}
      <FuelTank total={total} limit={limit} reserved={reserved} />

      {/* Special bonus pop-in when Crystal or 4-Stamp Jackpot is ready! */}
      {crystalReady && <DailyCrystalCard />}
      {stampJackpotReady && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={() => void claimStampBonus()}
          className="comic-panel flex min-h-[54px] w-full animate-pulse-glow items-center justify-center gap-2 bg-comic-yellow px-3 font-display text-sm font-black uppercase text-ink"
        >
          <span>ALLE 4 STEMPELS VOL —</span>
          <span className="rounded border-2 border-ink bg-ink px-2 py-0.5 text-comic-yellow">
            +{COINS.STAMP_CARD_BONUS} sterren
          </span>
        </motion.button>
      )}

      {nextUp.kind === 'meal' && <QuickPlate meal={nextUp.meal} />}

      {/* 4. CLEAN 3-TILE COMIC ACTION ROW (Ontbijt · Drankje X/2 · Avondeten) */}
      <section aria-label="Snelle dagboek-acties" className="grid grid-cols-3 gap-2.5">
        {/* Tile 1: Ontbijt */}
        <ComicActionTile
          done={hasBreakfast}
          label="Ontbijt"
          onClick={() => {
            sfx.pop()
            buzz()
            navigate('/add?meal=breakfast')
          }}
          icon={
            hasBreakfast ? (
              <CheckCircleSvg />
            ) : (
              <TargetCircleSvg />
            )
          }
        />

        {/* Tile 2: Superdrankje (or Middag if disabled) */}
        {potionTarget > 0 ? (
          <ComicActionTile
            done={potionsDone}
            label={`Drankje ${potionsTaken}/${potionTarget}`}
            onClick={() => {
              buzz()
              if (!potionsDone) void drinkPotion()
            }}
            icon={potionsDone ? <CheckCircleSvg /> : <PotionBottleSvg />}
          />
        ) : (
          <ComicActionTile
            done={hasLunch}
            label="Middag"
            onClick={() => {
              sfx.pop()
              buzz()
              navigate('/add?meal=lunch')
            }}
            icon={hasLunch ? <CheckCircleSvg /> : <TargetCircleSvg />}
          />
        )}

        {/* Tile 3: Middageten or Avondeten */}
        <ComicActionTile
          done={rightSlot.done}
          label={rightSlot.label}
          onClick={() => {
            sfx.pop()
            buzz()
            navigate(`/add?meal=${rightSlot.meal}`)
          }}
          icon={rightSlot.done ? <CheckCircleSvg /> : <TargetCircleSvg />}
        />
      </section>

      {/* Door to the 3D game (and the comic strip adventure) */}
      <AdventureCard compact />

      {/* Extra meal chips (Middag / Tussendoor) + Dagmissies drawer toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {rightSlot.meal !== 'lunch' && (
            <button
              type="button"
              onClick={() => navigate('/add?meal=lunch')}
              className={`flex min-h-[48px] items-center gap-1.5 rounded-[10px] border-[2.5px] border-ink px-3 font-display text-sm font-black shadow-comic-sm ${
                hasLunch ? 'bg-comic-green text-ink' : 'bg-white text-ink'
              }`}
            >
              {hasLunch ? <ComicCheck className="h-4 w-4" /> : <ComicPlus className="h-4 w-4" />}
              Middag
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/add?meal=snack')}
            className={`flex min-h-[48px] items-center gap-1.5 rounded-[10px] border-[2.5px] border-ink px-3 font-display text-sm font-black shadow-comic-sm ${
              hasSnack ? 'bg-comic-green text-ink' : 'bg-white text-ink'
            }`}
          >
            {hasSnack ? <ComicCheck className="h-4 w-4" /> : <ComicPlus className="h-4 w-4" />}
            Tussendoor
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            to="/schrift"
            className="flex min-h-[48px] items-center gap-1.5 rounded-[10px] border-[2.5px] border-ink bg-white px-3 font-display text-sm font-black text-ink shadow-comic-sm"
          >
            <ComicBook className="h-4 w-4" />
            Schrift
          </Link>
          <button
            type="button"
            onClick={() => setShowMoreMissions((v) => !v)}
            aria-expanded={showMoreMissions}
            className="flex min-h-[48px] items-center gap-1.5 rounded-[10px] border-[2.5px] border-ink bg-white px-3 font-display text-sm font-black text-ink shadow-comic-sm"
          >
            Missies &amp; Dagboek ({perPlate(todayEntries).length})
            {showMoreMissions ? <ComicCross className="h-3.5 w-3.5" /> : <ComicArrowRight className="h-4 w-4 rotate-90" />}
          </button>
        </div>
      </div>

      {showMoreMissions && (
        <div className="flex flex-col gap-3">
          <MissionsPanel />
          {todayEntries.length > 0 && (
            <section
              aria-label="Dagboek van vandaag"
              className="rounded-[14px] border-[3px] border-ink bg-white px-4 pb-1 pt-3.5 shadow-[6px_6px_0_#141414]"
            >
              <h2 className="comic-heading text-[26px] text-ink">Vandaag gelogd</h2>
              <div className="mt-1 divide-y-2 divide-line-soft">
                {MEAL_ORDER.map((meal) => (
                  <MealCard key={meal} meal={meal} entries={todayEntries} profiles={familyProfiles} onFix={setFix} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* 5. RED COMIC CARD TEASER BANNER ("NOG 2 DAGEN: MAANKAART!") */}
      <Link
        to="/badges"
        className="flex items-center gap-3.5 rounded-[8px] border-[3px] border-ink bg-comic-red p-3.5 text-white shadow-[5px_5px_0_#141414] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-comic-sm"
      >
        <div
          className="flex h-14 w-11 shrink-0 -rotate-6 items-center justify-center rounded-[4px] border-[3px] border-ink bg-comic-yellow font-display text-2xl font-black text-ink shadow-[2px_2px_0_#141414]"
          aria-hidden="true"
        >
          ?
        </div>
        <div className="min-w-0 flex-1">
          <div className="comic-heading truncate text-base leading-tight text-white sm:text-lg">
            {cardTeaser.label}
          </div>
          <div className="mt-2 h-3.5 w-full overflow-hidden rounded-[2px] border-[2.5px] border-ink bg-white">
            <motion.div
              className="h-full bg-comic-yellow"
              initial={{ width: 0 }}
              animate={{ width: `${Math.round(cardTeaser.progress * 100)}%` }}
              transition={{ type: 'spring', stiffness: 70, damping: 16 }}
            />
          </div>
        </div>
      </Link>
      </div>
      )}

      <MorningMissionReport />
    </div>
    </>
  )
}

function ComicActionTile({
  done,
  label,
  icon,
  onClick,
}: {
  done: boolean
  label: string
  icon: React.ReactNode
  onClick: () => void
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.94 }}
      onClick={onClick}
      className={`flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-[6px] border-[3px] border-ink p-2.5 text-center shadow-[4px_4px_0_#141414] transition active:translate-x-[1px] active:translate-y-[1px] active:shadow-comic-sm ${
        done ? 'bg-comic-green text-ink' : 'bg-white text-ink'
      }`}
    >
      {icon}
      <span className="font-display text-sm font-black leading-tight text-ink">
        {label}
      </span>
    </motion.button>
  )
}

function CheckCircleSvg() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="12" fill="#FFFFFF" stroke="#141414" strokeWidth="3" />
      <path
        d="M10.5 16.5 L14.5 20.5 L22 12.5"
        fill="none"
        stroke="#141414"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function TargetCircleSvg() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="12" fill="#FFFFFF" stroke="#141414" strokeWidth="3" />
      <circle cx="16" cy="16" r="5.5" fill="#FFD60A" stroke="#141414" strokeWidth="2.8" />
    </svg>
  )
}

function PotionBottleSvg() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="12" y="3" width="8" height="4" rx="1" fill="#FFFFFF" stroke="#141414" strokeWidth="2.6" />
      <path
        d="M11 7 L21 7 L23 13 L23 27 Q23 29 21 29 L11 29 Q9 29 9 27 L9 13 Z"
        fill="#FFFFFF"
        stroke="#141414"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <rect x="10.4" y="17" width="11.2" height="10.6" fill="#38BDF8" />
      <line x1="9.5" y1="17" x2="22.5" y2="17" stroke="#141414" strokeWidth="2.4" />
    </svg>
  )
}
