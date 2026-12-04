import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { BADGES, type BadgeDef } from '@/lib/gamification'
import { buzz } from '@/lib/haptics'
import { sfx } from '@/lib/sfx'
import { speak } from '@/lib/voice'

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
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const hero = heroProfileOf({ familyProfiles, myProfile })

  const earned = useMemo(() => {
    const map = new Map<string, string>()
    for (const b of badges) {
      if (b.profile_id === hero?.id) map.set(b.badge_type, b.earned_at)
    }
    return map
  }, [badges, hero])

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

      <div className="grid grid-cols-2 gap-3.5">
        {BADGES.map((badge, i) => (
          <CollectibleCard
            key={badge.type}
            badge={badge}
            earnedAt={earned.get(badge.type)}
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
  index,
}: {
  badge: BadgeDef
  earnedAt?: string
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
