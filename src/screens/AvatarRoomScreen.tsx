import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Art } from '@/components/Art'
import { ComicBolt } from '@/components/ComicIcons'
import { HeroAvatar } from '@/components/HeroAvatar'
import { StreakCalendar } from '@/components/StreakCalendar'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { parseGear, SHOP_ITEMS } from '@/lib/economy'
import { todayISO } from '@/lib/dates'
import {
  AVATAR_STAGES,
  avatarStageForLevel,
  dayTotal,
  levelForXp,
  xpForLevel,
  xpProgressInLevel,
  zoneFor,
} from '@/lib/gamification'

/** Hero hub: your comic hero up close, XP, arcade games, shop, streak and gear roadmap. */
export function AvatarRoomScreen() {
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  const hero = heroProfileOf({ familyProfiles, myProfile })

  if (!hero) return null
  const gear = parseGear(hero)
  const level = levelForXp(hero.xp)
  const { current, needed } = xpProgressInLevel(hero.xp)
  const stage = avatarStageForLevel(level)
  const nextStage = AVATAR_STAGES.find((s) => s.level > level) ?? null
  const xpToNextStage = nextStage ? Math.max(0, xpForLevel(nextStage.level) - hero.xp) : 0
  const ownedSet = new Set(gear.owned)
  const nextShopItem =
    [...SHOP_ITEMS]
      .filter((item) => !ownedSet.has(item.id))
      .sort((a, b) => a.price - b.price)[0] ?? null
  const coins = hero.coins ?? 0
  const total = dayTotal(entries, todayISO())
  const state = entries.some((e) => e.date === todayISO())
    ? zoneFor(total, Number(hero.daily_protein_limit))
    : 'charging'

  return (
    <div className="flex flex-col gap-4 p-4 pt-5">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="comic-heading text-3xl text-ink">{hero.display_name}</h1>
          <p className="text-sm font-bold text-stone-600">
            Level {level} · {stage.label}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            <Link
              to="/settings"
              aria-label="Stem en instellingen"
              className="flex h-8 w-8 items-center justify-center rounded-[6px] border-2 border-ink bg-white text-sm shadow-comic-sm"
            >
              🎙️
            </Link>
            <Link
              to="/shop"
              className="rounded-[6px] border-2 border-ink bg-white px-3 py-1 font-display text-sm font-black text-ink shadow-comic-sm"
            >
              ⭐ {hero.coins ?? 0}
            </Link>
          </div>
          <span className="inline-flex items-center gap-1 rounded-[6px] border-2 border-ink bg-comic-yellow px-3 py-1 font-display text-xs font-black text-ink shadow-comic-sm">
            <ComicBolt className="h-3.5 w-3.5" />
            <span>{hero.game_tokens ?? 0} speelbeurten</span>
          </span>
        </div>
      </header>

      <div className="relative flex justify-center py-2">
        <HeroAvatar state={state} level={level} size={196} gear={gear.equipped} />
      </div>

      {/* XP bar */}
      <div className="comic-panel p-4">
        <div className="mb-1.5 flex items-baseline justify-between">
          <span className="comic-heading text-base text-ink">Level {level}</span>
          <span className="font-display text-xs font-black text-stone-600">
            {current}/{needed} XP naar level {level + 1}
          </span>
        </div>
        <div className="h-4 overflow-hidden rounded-[3px] border-[3px] border-ink bg-white">
          <motion.div
            className="h-full bg-comic-yellow"
            initial={{ width: 0 }}
            animate={{ width: `${(current / needed) * 100}%` }}
            transition={{ type: 'spring', stiffness: 60, damping: 16 }}
          />
        </div>
      </div>

      {/* Volgende upgrade preview (next Avatar Stage + next Shop gear) */}
      {(nextStage || nextShopItem) && (
        <section
          className="comic-panel flex flex-col gap-2.5 bg-white p-4"
          aria-label="Volgende upgrade"
        >
          <div className="flex items-center justify-between">
            <h2 className="comic-heading text-base text-ink">🔮 Volgende upgrade</h2>
            <span className="rounded border-2 border-ink bg-comic-yellow px-2 py-0.5 font-display text-[10px] font-black uppercase text-ink">
              Binnenkort
            </span>
          </div>

          {nextStage && (
            <div className="flex items-center gap-3 rounded-[8px] border-2 border-ink bg-paper p-2.5">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border-2 border-ink bg-white text-xl shadow-comic-sm"
                aria-hidden="true"
              >
                🦸
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-display text-sm font-black text-ink">
                  Level {nextStage.level}: {nextStage.label}
                </div>
                <div className="text-xs font-bold text-stone-600">
                  Nog {xpToNextStage} XP te gaan!
                </div>
              </div>
            </div>
          )}

          {nextShopItem && (
            <Link
              to="/shop"
              className="flex items-center gap-3 rounded-[8px] border-2 border-ink bg-paper p-2.5 transition active:translate-y-0.5"
            >
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border-2 border-ink bg-comic-yellow text-xl shadow-comic-sm"
                aria-hidden="true"
              >
                {nextShopItem.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-display text-sm font-black text-ink">
                  {nextShopItem.name}
                </div>
                <div className="text-xs font-bold text-stone-600">
                  {coins >= nextShopItem.price
                    ? 'Nu te koop in de Heldenwinkel! →'
                    : `Nog ${nextShopItem.price - coins} ⭐ sparen (kost ⭐ ${nextShopItem.price})`}
                </div>
              </div>
            </Link>
          )}
        </section>
      )}

      {/* Main Stripgame + Shop + Oude Arcade */}
      <nav className="flex flex-col gap-3" aria-label="Stripgame, winkel en oude arcade">
        <Link
          to="/strip"
          className="comic-panel flex min-h-[96px] items-center gap-3 bg-comic-yellow p-4"
        >
          <Art name="flits-hero" className="h-20 w-14 shrink-0" />
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded border border-ink bg-ink px-2 py-0.5 font-display text-[10px] font-black uppercase text-comic-yellow">
              Seizoen 1 · Bliksemstad
            </span>
            <div className="comic-heading mt-1 text-xl text-ink">
              SPEEL LEVEL 1!
            </div>
            <p className="text-xs font-bold text-stone-800">
              Ren door 5 stripvakjes en zet de wijklamp aan!
            </p>
          </div>
          <ComicBolt className="h-7 w-7 shrink-0" />
        </Link>

        <Link
          to="/shop"
          className="comic-panel flex min-h-[76px] items-center justify-between bg-white p-4"
        >
          <div>
            <div className="comic-heading text-xl text-ink">🛍️ Heldenwinkel</div>
            <div className="text-xs font-bold text-stone-800">
              Pakken, kronen, capes &amp; ruimte-vrienden!
            </div>
          </div>
          <span className="shrink-0 rounded-[6px] border-2 border-ink bg-white px-3 py-1 font-display text-sm font-black text-ink shadow-comic-sm">
            ⭐ {hero.coins ?? 0}
          </span>
        </Link>
      </nav>

      <StreakCalendar
        entries={entries}
        limit={Number(hero.daily_protein_limit)}
        streak={hero.streak_current}
      />

      {/* Oude arcade (Fuel Rush & Astro Sprong bewaard als bonus) */}
      <section aria-label="Oude arcade">
        <h2 className="comic-heading mb-2 text-lg text-ink">🕹️ Oude arcade</h2>
        <div className="grid grid-cols-2 gap-3">
          <Link
            to="/game"
            className="comic-panel relative flex min-h-[100px] flex-col justify-between overflow-hidden bg-[#BAE6FD] p-3"
          >
            <span className="comic-heading text-base text-ink">🕹️ Fuel Rush</span>
            <span className="text-[11px] font-bold text-stone-800">
              Vang bliksems &amp; ontwijk kometen!
            </span>
            <span className="font-display text-xs font-black text-ink">
              Record: {gear.stats.hiscore} pt
            </span>
          </Link>

          <Link
            to="/game/jump"
            className="comic-panel relative flex min-h-[100px] flex-col justify-between overflow-hidden bg-[#E9D5FF] p-3"
          >
            <span className="comic-heading text-base text-ink">🚀 Astro Sprong</span>
            <span className="text-[11px] font-bold text-stone-800">
              Spring omhoog door de ruimte!
            </span>
            <span className="font-display text-xs font-black text-ink">
              Record: {gear.stats.jumpHiscore} pt
            </span>
          </Link>
        </div>
      </section>

      {/* Gear roadmap */}
      <section aria-label="Uitrusting">
        <h2 className="comic-heading mb-2 text-xl text-ink">Level-uitrusting</h2>
        <div className="flex flex-col gap-2">
          {AVATAR_STAGES.map((s) => {
            const unlocked = level >= s.level
            return (
              <div
                key={s.key}
                className={`comic-panel flex items-center gap-3 px-4 py-3 ${
                  unlocked ? 'bg-white' : 'bg-stone-100 opacity-70'
                }`}
              >
                <span className="text-2xl" aria-hidden="true">
                  {unlocked ? '✅' : '🔒'}
                </span>
                <span className="flex-1 font-display font-black text-ink">{s.label}</span>
                <span className="rounded border-2 border-ink bg-comic-yellow px-2 py-0.5 font-display text-xs font-black text-ink">
                  Lvl {s.level}
                </span>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
