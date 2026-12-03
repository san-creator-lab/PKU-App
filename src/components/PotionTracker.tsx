import { motion } from 'framer-motion'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { COINS, parseGear } from '@/lib/economy'

/**
 * Child-facing tracker for the daily PKU amino acid mixture ("Superdrankje").
 * Completely separate from the fuel budget: drinking a potion grants XP + coins
 * without adding any grams to the PowerMeter.
 */
export function PotionTracker() {
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const drinkPotion = useAppStore((s) => s.drinkPotion)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)
  const target = gear.potionTarget

  if (!hero || target <= 0) return null

  const taken = Math.min(target, gear.daily.potionsTaken)
  const allDone = taken >= target

  return (
    <section
      className="glass-card border-electric-500/30 p-4"
      aria-label="Superdrankjes van vandaag"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg text-electric-300">
            🧪 Superdrankjes
          </h2>
          <p className="text-xs text-slate-300">
            {allDone
              ? 'Alle superdrankjes binnen — maximale heldenkracht! 🌟'
              : `Tik op een flesje zodra je superdrankje op is (+${COINS.POTION} 🪙 · 0 g brandstof)`}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-electric-500/15 px-3 py-1 font-display text-sm font-bold text-electric-300">
          {taken}/{target}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-around gap-2">
        {Array.from({ length: target }).map((_, idx) => {
          const filled = idx < taken
          const isNext = idx === taken
          return (
            <motion.button
              key={idx}
              type="button"
              disabled={filled}
              whileTap={!filled ? { scale: 0.88 } : undefined}
              animate={
                isNext
                  ? { y: [0, -4, 0], scale: [1, 1.05, 1] }
                  : { y: 0, scale: 1 }
              }
              transition={
                isNext
                  ? { duration: 2, repeat: Infinity, ease: 'easeInOut' }
                  : undefined
              }
              onClick={() => void drinkPotion()}
              className={`flex min-h-[64px] flex-1 flex-col items-center justify-center rounded-hero border-2 p-2 transition ${
                filled
                  ? 'border-power-green/60 bg-power-green/15 text-power-green'
                  : isNext
                    ? 'border-electric-500 bg-electric-500/15 text-white shadow-glow-soft'
                    : 'border-white/10 bg-white/5 text-slate-400'
              }`}
              aria-label={
                filled
                  ? `Superdrankje ${idx + 1} gedronken`
                  : `Drink superdrankje ${idx + 1}`
              }
            >
              <span className="text-2xl" aria-hidden="true">
                {filled ? '✨' : '🧪'}
              </span>
              <span className="mt-0.5 font-display text-[11px] font-semibold">
                {filled ? 'Op!' : `Drankje ${idx + 1}`}
              </span>
            </motion.button>
          )
        })}
      </div>
    </section>
  )
}
