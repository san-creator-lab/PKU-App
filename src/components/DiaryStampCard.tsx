import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import type { MealType } from '@/lib/backend'
import { todayISO } from '@/lib/dates'
import { COINS, parseGear } from '@/lib/economy'
import { sfx } from '@/lib/sfx'

const SLOTS: Array<{ meal: MealType; icon: string; label: string }> = [
  { meal: 'breakfast', icon: '🌅', label: 'Ochtend' },
  { meal: 'lunch', icon: '☀️', label: 'Middag' },
  { meal: 'snack', icon: '🍎', label: 'Tussendoor' },
  { meal: 'dinner', icon: '🌙', label: 'Avond' },
]

/**
 * Visual 4-slot daily diary stamp card for an 8-year-old: turns keeping his
 * own diary across the whole day into collecting 4 superhero stamps + a
 * +25 coin jackpot when all 4 moments are stamped.
 */
export function DiaryStampCard() {
  const navigate = useNavigate()
  const entries = useAppStore((s) => s.entries)
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const claimStampBonus = useAppStore((s) => s.claimStampBonus)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)
  const today = todayISO()
  const todayEntries = entries.filter((e) => e.date === today)

  const counts = SLOTS.map(
    (s) => todayEntries.filter((e) => e.meal_type === s.meal).length,
  )
  const stampedCount = counts.filter((c) => c > 0).length
  const allStamped = stampedCount === 4
  const canClaimJackpot = allStamped && !gear.daily.stampBonusClaimed

  return (
    <section
      className="glass-card border-gold-500/30 p-4"
      aria-label="Helden-dagboek stempelkaart"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg text-gold-400">
            📓 Mijn Dagboek-stempels
          </h2>
          <p className="text-xs text-slate-300">
            {allStamped
              ? 'Alle 4 de eetmomenten staan in je dagboek! 🏆'
              : 'Tik op een vakje om dat moment in je dagboek te stempelen!'}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-gold-500/20 px-3 py-1 font-display text-sm font-bold text-gold-300">
          {stampedCount}/4 ⭐
        </span>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {SLOTS.map((slot, idx) => {
          const count = counts[idx]
          const stamped = count > 0
          return (
            <motion.button
              key={slot.meal}
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                sfx.pop()
                navigate(`/add?meal=${slot.meal}`)
              }}
              className={`relative flex min-h-[82px] flex-col items-center justify-center rounded-hero border-2 p-2 text-center transition ${
                stamped
                  ? 'border-gold-400 bg-gold-500/15 shadow-glow-gold'
                  : 'border-dashed border-white/20 bg-white/[0.04] hover:border-electric-400/60'
              }`}
              aria-label={
                stamped
                  ? `${slot.label}: afgestempeld (${count} items) — tik om nog iets toe te voegen`
                  : `${slot.label}: nog leeg — tik om in je dagboek te zetten`
              }
            >
              <span className="text-2xl" aria-hidden="true">
                {slot.icon}
              </span>
              <span className="mt-1 font-display text-[11px] font-semibold leading-tight text-slate-200">
                {slot.label}
              </span>

              {stamped ? (
                <motion.span
                  initial={{ scale: 1.7, rotate: -18 }}
                  animate={{ scale: 1, rotate: -6 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 16 }}
                  className="mt-1 rounded-full bg-gold-500 px-2 py-0.5 font-display text-[10px] font-bold text-navy-950"
                >
                  ✓ {count > 1 ? `${count}×` : 'OK!'}
                </motion.span>
              ) : (
                <span className="mt-1 rounded-full bg-electric-500/15 px-2 py-0.5 font-display text-[10px] font-semibold text-electric-300">
                  + Log
                </span>
              )}
            </motion.button>
          )
        })}
      </div>

      {canClaimJackpot ? (
        <motion.button
          type="button"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => void claimStampBonus()}
          className="mt-3 flex min-h-[52px] w-full animate-pulse-glow items-center justify-center gap-2 rounded-hero bg-gradient-to-r from-gold-500 via-amber-400 to-gold-500 font-display text-base font-bold text-navy-950 shadow-glow-gold"
        >
          <span>🌟</span>
          <span>CLAIM DAGBOEK-JACKPOT (+{COINS.STAMP_CARD_BONUS} 🪙)!</span>
        </motion.button>
      ) : gear.daily.stampBonusClaimed ? (
        <p className="mt-2.5 text-center font-display text-xs font-semibold text-power-green">
          🌟 Dagboek-jackpot van vandaag is binnen! Morgen weer 4 nieuwe stempels!
        </p>
      ) : (
        <div className="mt-2.5 flex items-center justify-between text-xs text-slate-400">
          <span>
            Volle kaart = <strong className="text-gold-400">+{COINS.STAMP_CARD_BONUS} 🪙 bonus</strong>
          </span>
          <span>Nog {4 - stampedCount} te gaan</span>
        </div>
      )}
    </section>
  )
}
