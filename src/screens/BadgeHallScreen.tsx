import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { parseGear } from '@/lib/economy'
import { BADGES, levelForXp, type BadgeDef } from '@/lib/gamification'
import { buzz } from '@/lib/haptics'
import { sfx } from '@/lib/sfx'
import { speak } from '@/lib/voice'

interface BadgeProgress {
  current: number
  target: number
  label: string
}

function progressForBadge(
  type: string,
  ctx: {
    streak: number
    level: number
    coins: number
    entriesCount: number
    hiscore: number
    jumpHiscore: number
    scansCount: number
  },
): BadgeProgress | null {
  switch (type) {
    case 'first_log':
      return { current: Math.min(1, ctx.entriesCount), target: 1, label: 'logs' }
    case 'century_hero':
      return { current: Math.min(100, ctx.entriesCount), target: 100, label: 'logs' }
    case 'streak_3':
      return { current: Math.min(3, ctx.streak), target: 3, label: 'dagen' }
    case 'streak_7':
      return { current: Math.min(7, ctx.streak), target: 7, label: 'dagen' }
    case 'streak_14':
      return { current: Math.min(14, ctx.streak), target: 14, label: 'dagen' }
    case 'streak_30':
      return { current: Math.min(30, ctx.streak), target: 30, label: 'dagen' }
    case 'streak_60':
      return { current: Math.min(60, ctx.streak), target: 60, label: 'dagen' }
    case 'level_5':
      return { current: Math.min(5, ctx.level), target: 5, label: 'level' }
    case 'level_10':
      return { current: Math.min(10, ctx.level), target: 10, label: 'level' }
    case 'level_20':
      return { current: Math.min(20, ctx.level), target: 20, label: 'level' }
    case 'rich_100':
      return { current: Math.min(100, ctx.coins), target: 100, label: '⭐' }
    case 'rich_500':
      return { current: Math.min(500, ctx.coins), target: 500, label: '⭐' }
    case 'gamer_100':
      return { current: Math.min(100, ctx.hiscore), target: 100, label: 'pt' }
    case 'gamer_250':
      return { current: Math.min(250, ctx.hiscore), target: 250, label: 'pt' }
    case 'jumper_300':
      return { current: Math.min(300, ctx.jumpHiscore), target: 300, label: 'pt' }
    case 'scanner_rookie':
      return { current: Math.min(1, ctx.scansCount), target: 1, label: 'scans' }
    case 'scanner_pro':
      return { current: Math.min(10, ctx.scansCount), target: 10, label: 'scans' }
    default:
      return null
  }
}

type Rarity = 'gewoon' | 'zeldzaam' | 'legendarisch'

const LEGENDARY = new Set([
  'streak_60',
  'century_hero',
  'level_20',
  'gamer_250',
  'potion_master',
  'jumper_300',
  'lucky_crit',
])
const RARE = new Set([
  'streak_14',
  'streak_30',
  'perfect_week',
  'challenge_champion',
  'level_10',
  'rich_500',
  'missions_5',
  'gamer_100',
  'diary_day_4',
  'crystal_opener',
])

function rarityOf(type: string): Rarity {
  if (LEGENDARY.has(type)) return 'legendarisch'
  if (RARE.has(type)) return 'zeldzaam'
  return 'gewoon'
}

const RARITY_STYLE: Record<
  Rarity,
  { artBg: string; footerBg: string; label: string; badgeText: string }
> = {
  gewoon: {
    artBg: 'bg-[#BAE6FD]',
    footerBg: 'bg-white',
    label: 'Gewoon',
    badgeText: 'text-[#0369A1]',
  },
  zeldzaam: {
    artBg: 'bg-[#E9D5FF]',
    footerBg: 'bg-white',
    label: 'Zeldzaam',
    badgeText: 'text-[#7E22CE]',
  },
  legendarisch: {
    artBg: 'bg-[#FFD60A]',
    footerBg: 'bg-white',
    label: 'Legendarisch',
    badgeText: 'text-[#B45309]',
  },
}

/**
 * Card collection ("Kaartenboek"): every badge is a collectible comic trading
 * card. Earned cards shine with a holographic sweep; locked ones show a dark
 * ink silhouette with a question mark. Tap any card to flip it and hear how
 * to earn it!
 */
export function BadgeHallScreen() {
  const badges = useAppStore((s) => s.badges)
  const entries = useAppStore((s) => s.entries)
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)

  const earned = useMemo(() => {
    const map = new Map<string, string>()
    for (const b of badges) {
      if (b.profile_id === hero?.id) map.set(b.badge_type, b.earned_at)
    }
    return map
  }, [badges, hero])

  const progressCtx = useMemo(
    () => ({
      streak: hero?.streak_current ?? 0,
      level: levelForXp(hero?.xp ?? 0),
      coins: hero?.coins ?? 0,
      entriesCount: entries.length,
      hiscore: gear.stats.hiscore,
      jumpHiscore: gear.stats.jumpHiscore,
      scansCount: entries.filter((e) => e.source === 'scan').length,
    }),
    [hero, entries, gear.stats.hiscore, gear.stats.jumpHiscore],
  )

  const closestLocked = useMemo(() => {
    let best: { badge: BadgeDef; prog: BadgeProgress; ratio: number } | null = null
    for (const b of BADGES) {
      if (earned.has(b.type)) continue
      const prog = progressForBadge(b.type, progressCtx)
      if (!prog) continue
      const ratio = prog.current / prog.target
      if (!best || ratio > best.ratio) {
        best = { badge: b, prog, ratio }
      }
    }
    return best
  }, [earned, progressCtx])

  const pct = Math.round((earned.size / BADGES.length) * 100)

  return (
    <div className="flex flex-col gap-4 p-4 pt-5">
      <header className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <h1 className="comic-heading text-3xl text-ink">Kaartenboek</h1>
          <span className="rounded-[4px] border-2 border-ink bg-comic-yellow px-2.5 py-0.5 font-display text-sm font-black tabular-nums text-ink shadow-comic-sm">
            {earned.size}/{BADGES.length}
          </span>
        </div>
        <div className="h-4 w-full overflow-hidden rounded-[3px] border-[3px] border-ink bg-white shadow-comic-sm">
          <motion.div
            className="h-full bg-comic-yellow"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 60, damping: 16 }}
          />
        </div>
      </header>

      {closestLocked && (
        <section
          className="comic-panel flex items-center gap-3 bg-white p-3.5"
          aria-label="Volgende kaart om vrij te spelen"
        >
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] border-2 border-ink bg-comic-yellow text-2xl shadow-comic-sm"
            aria-hidden="true"
          >
            {closestLocked.badge.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-[11px] font-black uppercase tracking-wider text-comic-red">
                🔥 Bijna binnen!
              </span>
              <span className="font-display text-xs font-black tabular-nums text-ink">
                {closestLocked.prog.current}/{closestLocked.prog.target} {closestLocked.prog.label}
              </span>
            </div>
            <div className="comic-heading truncate text-base text-ink">
              {closestLocked.badge.name}
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-[2px] border-2 border-ink bg-paper">
              <div
                className="h-full bg-comic-green"
                style={{ width: `${Math.round(closestLocked.ratio * 100)}%` }}
              />
            </div>
          </div>
        </section>
      )}

      <p className="text-center text-xs font-bold text-stone-600">
        Tik op een kaart om hem 3D om te draaien!
      </p>

      <div className="grid grid-cols-2 gap-3.5">
        {BADGES.map((badge, i) => (
          <CollectibleCard
            key={badge.type}
            badge={badge}
            earnedAt={earned.get(badge.type)}
            progress={progressForBadge(badge.type, progressCtx)}
            index={i}
          />
        ))}
      </div>
    </div>
  )
}

function CollectibleCard({
  badge,
  earnedAt,
  progress,
  index,
}: {
  badge: BadgeDef
  earnedAt?: string
  progress: BadgeProgress | null
  index: number
}) {
  const [flipped, setFlipped] = useState(false)
  const isEarned = Boolean(earnedAt)
  const rarity = rarityOf(badge.type)
  const style = RARITY_STYLE[rarity]

  function flip() {
    const next = !flipped
    setFlipped(next)
    sfx.pop()
    buzz()
    if (next) {
      speak(isEarned ? `${badge.name}. Gehaald!` : `${badge.name}. ${badge.description}`)
    }
  }

  return (
    <motion.button
      type="button"
      onClick={flip}
      aria-pressed={flipped}
      aria-label={`${badge.name}${isEarned ? ', gehaald' : ', nog niet gehaald'}. ${badge.description}`}
      className="relative aspect-[3/4] w-full [perspective:900px]"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.45), type: 'spring', stiffness: 220, damping: 20 }}
      whileTap={{ scale: 0.96 }}
    >
      <motion.div
        className="relative h-full w-full [transform-style:preserve-3d]"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 180, damping: 18 }}
      >
        {/* FRONT */}
        <div
          className={`absolute inset-0 flex flex-col overflow-hidden rounded-[10px] border-[3px] border-ink [backface-visibility:hidden] ${
            isEarned
              ? 'bg-white shadow-[4px_4px_0_#141414]'
              : 'bg-stone-200/90 shadow-[3px_3px_0_#141414]'
          }`}
        >
          <div
            className={`relative flex flex-1 items-center justify-center border-b-[3px] border-ink ${
              isEarned ? style.artBg : 'bg-stone-300/70'
            }`}
          >
            <span
              className="text-6xl"
              style={isEarned ? undefined : { filter: 'brightness(0)', opacity: 0.28 }}
              aria-hidden="true"
            >
              {badge.emoji}
            </span>
            {!isEarned && (
              <span
                className="absolute flex h-9 w-9 -rotate-6 items-center justify-center rounded-[4px] border-2 border-ink bg-comic-yellow font-display text-xl font-black text-ink shadow-comic-sm"
                aria-hidden="true"
              >
                ?
              </span>
            )}
          </div>
          <div className={`flex flex-col items-center gap-0.5 px-2 py-2.5 ${style.footerBg}`}>
            <span className="line-clamp-1 text-center font-display text-sm font-black leading-tight text-ink">
              {badge.name}
            </span>
            <span
              className={`font-display text-[10px] font-black uppercase tracking-wider ${
                isEarned ? style.badgeText : 'text-stone-500'
              }`}
            >
              {style.label}
            </span>
          </div>

          {/* Holographic comic sheen on earned cards */}
          {isEarned && (
            <motion.div
              className="pointer-events-none absolute -inset-y-4 w-1/3 -skew-x-12 bg-white/45 blur-sm"
              initial={{ x: '-150%' }}
              animate={{ x: ['-150%', '420%'] }}
              transition={{
                duration: 1.4,
                repeat: Infinity,
                repeatDelay: 2.8 + (index % 5) * 0.4,
                ease: 'easeInOut',
              }}
              aria-hidden="true"
            />
          )}
        </div>

        {/* BACK */}
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-[10px] border-[3px] border-ink p-3 text-center shadow-[4px_4px_0_#141414] [backface-visibility:hidden] [transform:rotateY(180deg)] ${
            isEarned ? 'bg-paper' : 'bg-white'
          }`}
        >
          <span className="comic-heading text-base text-ink">{badge.name}</span>
          <span className="text-xs font-semibold leading-snug text-stone-700">
            {badge.description}
          </span>
          {isEarned ? (
            <span className="mt-1 rounded border-2 border-ink bg-comic-green px-2 py-0.5 font-display text-[11px] font-black text-ink">
              ✓ Gehaald op {new Date(earnedAt!).toLocaleDateString('nl-NL')}
            </span>
          ) : progress ? (
            <div className="mt-1 w-full">
              <div className="mb-1 font-display text-[11px] font-black tabular-nums text-ink">
                {progress.current}/{progress.target} {progress.label}
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-[2px] border-2 border-ink bg-paper">
                <div
                  className="h-full bg-comic-yellow"
                  style={{ width: `${Math.round((progress.current / progress.target) * 100)}%` }}
                />
              </div>
            </div>
          ) : (
            <span className="mt-1 rounded border-2 border-ink bg-comic-yellow px-2 py-0.5 font-display text-[11px] font-black text-ink">
              Nog te verdienen!
            </span>
          )}
        </div>
      </motion.div>
    </motion.button>
  )
}
