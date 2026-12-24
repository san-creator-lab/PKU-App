import { motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { CardFace } from '@/components/CardFace'
import { ComicBolt, ComicBottle, ComicCheck, ComicCross, ComicFlame, ComicStar } from '@/components/ComicIcons'
import { ComicRays } from '@/components/ComicRays'
import { HeroAvatar } from '@/components/HeroAvatar'
import { PowerIcon } from '@/components/PowerIcon'
import { heroProfileOf, useAppStore, type RewardBurst } from '@/hooks/useAppStore'
import { useDialogFocus } from '@/hooks/useDialogFocus'
import { useIsTablet } from '@/hooks/useIsTablet'
import { usePlate } from '@/hooks/usePlate'
import { todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import type { BadgeDef } from '@/lib/gamification'
import { buzz, HAPTIC } from '@/lib/haptics'
import { MEAL_ORDER, MEAL_SHORT } from '@/lib/i18n'
import { perPlate, plateKey } from '@/lib/plate'
import { MEAL_POWER } from '@/lib/preview'
import { rewardCopy, streakStep, xpGain } from '@/lib/reward'
import { speak } from '@/lib/voice'

const AUTO_CLOSE_MS = 8000
/** The log button sits where "Pak je buit" appears: ignore the second tap. */
const TAP_GUARD_MS = 450

/**
 * Full-screen "Ka-boem!" after logging fuel or a superdrankje
 * (`reference/beloning.html`). Shows only what was really granted, including
 * new cards, so nothing else has to pop up afterwards.
 */
export function RewardCelebration({
  burst,
  cards,
  onDone,
}: {
  burst: RewardBurst
  /** New cards from the queue, shown here instead of in their own dialog. */
  cards: BadgeDef[]
  onDone: () => void
}) {
  const navigate = useNavigate()
  const tablet = useIsTablet()
  const entries = useAppStore((s) => s.entries)
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const hero = heroProfileOf({ familyProfiles, myProfile })
  const panel = useRef<HTMLDivElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  const opened = useRef(Date.now())
  const [hold, setHold] = useState(false)

  const today = todayISO()
  const meals = useMemo(() => perPlate(entries.filter((e) => e.date === today)), [entries, today])
  const stamped = new Set(meals.map((e) => e.meal_type))
  const gear = parseGear(hero)
  const copy = rewardCopy(burst, stamped.size)
  const step = streakStep({
    meals: meals.length,
    potions: gear.daily.potionsTaken,
    potionTarget: gear.potionTarget,
    streak: hero?.streak_current ?? 0,
    approved: gear.dailyLog[today]?.approved,
  })
  const bar = xpGain(hero?.xp ?? 0, burst.xp)
  const power =
    burst.kind === 'potion'
      ? { id: 'super' as const, name: 'Supermeter' }
      : burst.newStamp
        ? MEAL_POWER[burst.newStamp]
        : null
  const childPlays = myProfile?.role === 'hero'

  function close(then?: () => void) {
    if (Date.now() - opened.current < TAP_GUARD_MS) return
    done.current()
    then?.()
  }
  useDialogFocus(true, panel, () => close())

  /** Logged too fast: everything back on the plate, as if it never happened. */
  function undo() {
    const { logged, clear, addAll, setMeal } = usePlate.getState()
    const rows = entries.filter((e) => plateKey(e) === burst.plate?.key)
    done.current()
    clear()
    addAll(logged?.items ?? [])
    setMeal(burst.meal)
    usePlate.setState({ logged: null })
    navigate('/add')
    void useAppStore.getState().removeEntries(rows.map((r) => r.id)).catch(() => undefined)
  }

  useEffect(() => {
    opened.current = Date.now()
    setHold(false)
    buzz(burst.isCrit ? HAPTIC.big : HAPTIC.success)
    speak(
      burst.isCrit
        ? `Dubbele buit! Plus ${burst.coins} sterren!`
        : `Super! Plus ${burst.coins} sterren!`,
    )
  }, [burst])

  useEffect(() => {
    if (hold) return
    const timer = setTimeout(() => done.current(), AUTO_CLOSE_MS)
    return () => clearTimeout(timer)
  }, [burst.id, hold])

  const tags = [
    burst.isCrit && copy.title !== 'Voltreffer!' ? 'Dubbele buit' : null,
    burst.kind === 'meal' && burst.isSoloHero ? 'Zelf gelogd' : null,
    burst.kind === 'meal' && burst.combo >= 2 ? `Combo ×${burst.combo}` : null,
    ...(burst.autoClaimedMissions ?? []).map((m) => `Missie: ${m}`),
  ].filter((t): t is string => Boolean(t))

  return (
    <motion.div
      ref={panel}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`${copy.title} ${copy.label}`}
      className="fixed inset-0 z-[82] overflow-y-auto overflow-x-hidden bg-night outline-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onPointerDown={() => setHold(true)}
    >
      <div key={burst.id} className="relative flex min-h-full flex-col">
        <ComicRays cx={tablet ? 24 : 50} cy={tablet ? 52 : 30} spin />

        {childPlays && burst.plate && (
          <button
            type="button"
            onClick={undo}
            className="absolute left-4 top-4 z-30 flex h-12 items-center rounded-[10px] border-[3px] border-white bg-night px-3 text-[15px] font-black text-white active:translate-y-[1px] lg:left-6 lg:top-6 lg:px-4"
          >
            Foutje?
          </button>
        )}
        <button
          type="button"
          onClick={() => close()}
          aria-label="Sluiten"
          className="absolute right-4 top-4 z-30 flex h-12 w-12 items-center justify-center rounded-[10px] border-[3px] border-ink bg-white shadow-[3px_3px_0_#0C1020] active:translate-y-[1px] lg:right-6 lg:top-6"
        >
          {!hold && <Countdown key={burst.id} />}
          <ComicCross className="h-6 w-6" />
        </button>

        <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-5 lg:grid lg:max-w-[1240px] lg:grid-cols-[42%_1fr] lg:items-stretch lg:gap-6 lg:px-8 lg:pt-0">
          {/* Hero on his sun */}
          <div className="order-2 flex min-h-[136px] flex-1 items-end justify-center lg:order-1 [@media(max-height:719px)]:hidden lg:[@media(max-height:719px)]:flex">
            <div className="relative flex h-full max-h-[230px] min-h-[136px] w-full items-end justify-center lg:max-h-none">
              <motion.div
                className="absolute bottom-3 aspect-square h-[88%] max-h-[420px] rounded-full border-[4px] border-ink bg-comic-yellow shadow-[8px_8px_0_#0C1020] lg:bottom-[9%] lg:h-auto lg:w-[86%]"
                initial={{ scale: 0.3 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 17 }}
                aria-hidden="true"
              />
              <motion.div
                className="relative"
                initial={{ y: 90, scale: 0.86, opacity: 0 }}
                animate={{ y: 0, scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.06 }}
              >
                <HeroAvatar
                  state="green"
                  level={bar.level}
                  size={tablet ? (window.innerHeight < 800 ? 440 : 500) : window.innerHeight < 800 ? 128 : cards.length > 0 || burst.tokens > 0 ? 148 : 190}
                  gear={gear.equipped}
                  wave
                />
              </motion.div>
            </div>
          </div>

          <div className="contents lg:order-2 lg:flex lg:flex-col lg:justify-center lg:py-8 [@media(max-height:800px)]:lg:py-4">
            {/* What happened */}
            <div className="order-1 flex flex-col items-center text-center lg:items-start lg:text-left">
              <motion.p
                className="comic-heading rounded-[6px] border-[3px] border-ink bg-comic-yellow px-3.5 pb-1 pt-1.5 text-xl text-ink shadow-[3px_3px_0_#0C1020] lg:text-2xl"
                initial={{ x: -40, rotate: -12, opacity: 0 }}
                animate={{ x: 0, rotate: -3, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 20 }}
              >
                {copy.label}
              </motion.p>
              <motion.h2
                className={`comic-heading mt-2 whitespace-nowrap leading-[0.92] ${
                  copy.title.length > 10 ? 'text-[clamp(52px,17vw,74px)]' : 'text-[clamp(62px,20vw,84px)]'
                } text-comic-yellow [paint-order:stroke_fill] [text-shadow:5px_5px_0_#0C1020] [-webkit-text-stroke:7px_#141414] lg:mt-3 lg:text-[clamp(96px,10.6vw,132px)]`}
                initial={{ scale: 0.3, rotate: -9 }}
                animate={{ scale: 1, rotate: -2 }}
                transition={{ type: 'spring', stiffness: 380, damping: 14, delay: 0.08 }}
              >
                {copy.title}
              </motion.h2>
              <p className="comic-heading mt-1 text-[22px] text-white lg:mt-2 lg:text-[30px]">
                {copy.subtitle}
              </p>
              {tags.length > 0 && (
                <ul className="mt-2 flex flex-wrap justify-center gap-1.5 lg:justify-start [@media(max-height:700px)]:hidden">
                  {tags.map((tag) => (
                    <li
                      key={tag}
                      className="rounded-[6px] border-2 border-white/70 bg-night px-2 py-0.5 text-[13px] font-black text-white"
                    >
                      {tag}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="order-3 mt-3 flex flex-col gap-2.5 lg:mt-5 lg:gap-3.5 [@media(max-height:800px)]:lg:mt-3 [@media(max-height:800px)]:lg:gap-2.5">
              {burst.kind === 'potion' ? (
                <PotionStrip taken={burst.potions?.taken ?? 1} target={burst.potions?.target ?? 1} />
              ) : (
                <StampStrip stamped={stamped} fresh={burst.newStamp ?? null} />
              )}

              <div className="flex gap-2.5 lg:gap-3.5">
                <Loot delay={0.24} value={`+${burst.xp}`} label="XP" icon={<ComicBolt className="h-7 w-7 min-[1180px]:h-9 min-[1180px]:w-9" />} />
                <Loot delay={0.32} value={`+${burst.coins}`} label="sterren" icon={<ComicStar className="h-7 w-7 min-[1180px]:h-9 min-[1180px]:w-9" />} />
                {burst.tokens > 0 && (
                  <Loot
                    delay={0.4}
                    value={`+${burst.tokens}`}
                    label="speelbeurt"
                    icon={<ComicBolt className="h-7 w-7 min-[1180px]:h-9 min-[1180px]:w-9" fill="#00A8E8" />}
                  />
                )}
              </div>

              <motion.div
                className="flex items-center gap-3 rounded-[12px] border-[3px] border-ink bg-white p-2.5 shadow-[4px_4px_0_#0C1020] lg:gap-4 lg:p-3"
                initial={{ y: 24, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.46, type: 'spring', stiffness: 300, damping: 24 }}
              >
                {cards.length > 0 && (
                  <div className="flex shrink-0">
                    {cards.slice(0, 2).map((card, i) => (
                      <motion.div
                        key={card.type}
                        className={`w-[74px] lg:w-[84px] ${i > 0 ? '-ml-9' : ''}`}
                        initial={{ rotateY: 180, scale: 0.5 }}
                        animate={{ rotateY: 0, scale: 1, rotate: i ? 6 : -4 }}
                        transition={{ delay: 0.6 + i * 0.15, type: 'spring', stiffness: 160, damping: 14 }}
                      >
                        <MiniCard badge={card} />
                      </motion.div>
                    ))}
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  {cards.length > 0 && (
                    <div>
                      <p className="text-[11px] font-black uppercase leading-4 tracking-[0.08em] text-red-text">
                        {cards.length === 1 ? 'Nieuwe kaart' : `${cards.length} nieuwe kaarten`}
                      </p>
                      <p className="text-base font-black leading-5 text-ink lg:text-lg lg:leading-6">
                        {cards.map((c) => c.name).join(' + ')}
                      </p>
                    </div>
                  )}
                  {power && (
                    <p className="flex items-center gap-2 text-[14px] font-black leading-[18px] text-ink">
                      <PowerIcon id={power.id} className="h-6 w-6 shrink-0" />
                      {burst.kind === 'potion' ? 'Je supermeter in het spel groeit' : `${power.name} aan in het spel`}
                    </p>
                  )}
                  <p className="flex items-center gap-2 text-[14px] font-extrabold leading-[18px] text-ink">
                    {step.done ? (
                      <ComicFlame className="h-6 w-6 shrink-0" />
                    ) : (
                      <ComicBottle className="h-6 w-6 shrink-0" />
                    )}
                    {step.text}
                  </p>
                </div>
              </motion.div>

              {/* On a small phone the button stays in sight above the level bar. */}
              <div className="sticky bottom-[64px] z-10 flex gap-2.5 pb-3 pt-0.5 lg:static lg:gap-3.5 lg:pb-0">
                <button
                  type="button"
                  data-autofocus
                  onClick={() => close()}
                  className="comic-heading flex h-14 flex-1 items-center justify-center rounded-[10px] border-[3px] border-ink bg-comic-yellow text-[26px] text-ink shadow-[4px_4px_0_#0C1020] transition focus-visible:outline-white active:translate-x-[2px] active:translate-y-[2px] lg:h-[62px] lg:text-[30px]"
                >
                  Pak je buit
                </button>
                {cards.length > 0 ? (
                  <Secondary onClick={() => close(() => navigate(cards.length === 1 ? `/badges?kaart=${cards[0].type}` : '/badges'))}>
                    {cards.length === 1 ? 'Bekijk je kaart' : 'Naar je kaarten'}
                  </Secondary>
                ) : (
                  childPlays && (
                    <Secondary onClick={() => close(() => navigate('/vlucht'))}>Ga vliegen</Secondary>
                  )
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Level bar: what you had plus what you just won */}
        <div className="safe-bottom sticky bottom-0 z-20 border-t-[4px] border-ink bg-comic-yellow px-4 pt-3 lg:px-8 lg:pt-4">
          <div className="mx-auto flex max-w-md items-center gap-3 lg:max-w-[1180px] lg:gap-5">
            <p className="comic-heading shrink-0 text-2xl text-ink lg:text-[32px]">Level {bar.level}</p>
            <div
              role="progressbar"
              aria-label="Op weg naar het volgende level"
              aria-valuemin={0}
              aria-valuemax={bar.needed}
              aria-valuenow={bar.current}
              className="relative h-5 flex-1 overflow-hidden rounded-[5px] border-[3px] border-ink bg-white lg:h-6"
            >
              <motion.span
                className="absolute inset-y-0 left-0 bg-comic-red"
                initial={{ width: `${bar.from}%` }}
                animate={{ width: `${bar.to}%` }}
                transition={{ delay: 0.7, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
              <span
                className="absolute inset-y-0 left-0 border-r-[3px] border-ink bg-comic-yellow"
                style={{ width: `${bar.from}%`, display: bar.from > 0 ? undefined : 'none' }}
              />
            </div>
            <p className="shrink-0 text-[13px] font-black tabular-nums text-ink lg:text-base">
              {bar.current} / {bar.needed} XP
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

/** Ring that empties while the celebration waits to close by itself. */
function Countdown() {
  return (
    <svg viewBox="0 0 42 42" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <rect
        x="3"
        y="3"
        width="36"
        height="36"
        rx="4"
        fill="none"
        stroke="#FFD60A"
        strokeWidth="4"
        pathLength={100}
        strokeDasharray="100"
        className="reward-countdown"
        style={{ animationDuration: `${AUTO_CLOSE_MS}ms` }}
      />
    </svg>
  )
}

function Secondary({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="comic-heading flex h-14 flex-1 items-center justify-center rounded-[10px] border-[3px] border-white bg-night px-2 text-[21px] text-white shadow-[4px_4px_0_#0C1020] transition focus-visible:outline-white active:translate-x-[2px] active:translate-y-[2px] lg:h-[62px] lg:text-[26px]"
    >
      {children}
    </button>
  )
}

function Loot({ value, label, icon, delay }: { value: string; label: string; icon: ReactNode; delay: number }) {
  return (
    <motion.div
      className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-[12px] border-[3px] border-ink bg-white px-1 py-2 shadow-[4px_4px_0_#0C1020] lg:flex-row lg:gap-2 lg:py-3 min-[1180px]:gap-3"
      initial={{ scale: 0, rotate: -8 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ delay, type: 'spring', stiffness: 460, damping: 17 }}
    >
      <span className="flex items-center gap-1.5">
        {icon}
        <span className="comic-heading text-[32px] tabular-nums text-ink min-[1180px]:text-[42px]">{value}</span>
      </span>
      <span className="text-[13px] font-black text-muted min-[1180px]:text-[15px]">{label}</span>
    </motion.div>
  )
}

function StampStrip({ stamped, fresh }: { stamped: ReadonlySet<string>; fresh: string | null }) {
  return (
    <div
      role="img"
      aria-label={`${stamped.size} van 4 dagstempels`}
      className="grid grid-cols-4 rounded-[12px] border-[3px] border-ink bg-paper px-1.5 pb-2 pt-2.5 shadow-[4px_4px_0_#0C1020] lg:px-4 lg:pb-2.5 lg:pt-3"
    >
      {MEAL_ORDER.map((meal) => {
        const on = stamped.has(meal)
        const isNew = fresh === meal
        return (
          <span key={meal} className="flex flex-col items-center gap-1">
            <motion.span
              className={`flex h-11 w-11 items-center justify-center rounded-full border-[3px] lg:h-14 lg:w-14 ${
                on ? 'border-ink' : 'border-dashed border-locked bg-white'
              } ${isNew ? 'bg-comic-yellow ring-4 ring-comic-red' : on ? 'bg-comic-green' : ''}`}
              initial={isNew ? { scale: 2.6, rotate: -30, opacity: 0 } : false}
              animate={{ scale: 1, rotate: on ? -8 : 0, opacity: 1 }}
              transition={{ delay: 0.2, type: 'spring', stiffness: 520, damping: 19 }}
            >
              {on && <ComicCheck className="h-7 w-7 min-[1180px]:h-9 min-[1180px]:w-9" />}
            </motion.span>
            <span className={`text-[12px] font-black lg:text-sm ${on ? 'text-ink' : 'text-muted'}`}>
              {MEAL_SHORT[meal]}
            </span>
          </span>
        )
      })}
    </div>
  )
}

function PotionStrip({ taken, target }: { taken: number; target: number }) {
  return (
    <div
      role="img"
      aria-label={`${taken} van ${target} superdrankjes`}
      className="flex items-center justify-center gap-4 rounded-[12px] border-[3px] border-ink bg-paper px-4 py-2.5 shadow-[4px_4px_0_#0C1020]"
    >
      {Array.from({ length: target }, (_, i) => (
        <motion.span
          key={i}
          className={`flex h-14 w-14 items-center justify-center rounded-full border-[3px] lg:h-16 lg:w-16 ${
            i < taken ? 'border-ink bg-comic-yellow' : 'border-dashed border-locked bg-white'
          } ${i === taken - 1 ? 'ring-4 ring-comic-red' : ''}`}
          initial={i === taken - 1 ? { scale: 2.2, rotate: 20, opacity: 0 } : false}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ delay: 0.2, type: 'spring', stiffness: 460, damping: 18 }}
        >
          <ComicBottle className={`h-8 w-8 lg:h-10 lg:w-10 ${i < taken ? '' : 'opacity-30'}`} />
        </motion.span>
      ))}
    </div>
  )
}

/** Small art-only card for the strip; the name is written next to it. */
function MiniCard({ badge }: { badge: BadgeDef }) {
  return <CardFace badge={badge} compact className="shadow-[3px_3px_0_#141414]" />
}
