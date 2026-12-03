import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import type { RewardBurst } from '@/hooks/useAppStore'
import { MEAL_EMOJI, MEAL_LABELS, t } from '@/lib/i18n'

/**
 * Arcade-style loot & celebration card triggered immediately whenever the hero
 * logs fuel in his diary or drinks a Superdrankje. Tap anywhere to dismiss, or
 * auto-closes after ~2.9s so logging stays fast and joyful.
 */
export function RewardCelebration({
  burst,
  onDone,
}: {
  burst: RewardBurst | null
  onDone: () => void
}) {
  useEffect(() => {
    if (!burst) return
    const timer = setTimeout(onDone, 2900)
    return () => clearTimeout(timer)
  }, [burst, onDone])

  return (
    <AnimatePresence>
      {burst && (
        <motion.div
          key={burst.id}
          className="fixed inset-0 z-[82] flex items-center justify-center bg-navy-950/70 p-5 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onDone}
          role="dialog"
          aria-label={burst.headline}
        >
          {/* Radial energy burst behind card */}
          <motion.div
            className="pointer-events-none absolute h-80 w-80 rounded-full"
            style={{
              background: burst.isCrit
                ? 'radial-gradient(circle, rgba(255,215,0,0.45) 0%, rgba(255,122,60,0.18) 45%, transparent 70%)'
                : 'radial-gradient(circle, rgba(0,212,255,0.4) 0%, rgba(168,85,247,0.18) 45%, transparent 70%)',
            }}
            initial={{ scale: 0.3, opacity: 0 }}
            animate={{ scale: [0.6, 1.35, 1.15], opacity: [0, 1, 0.85] }}
            transition={{ duration: 0.7 }}
          />

          <motion.div
            className={`relative w-full max-w-sm overflow-hidden rounded-card border-2 p-6 text-center ${
              burst.isCrit
                ? 'border-gold-400 bg-gradient-to-b from-navy-800 via-navy-900 to-navy-950 shadow-glow-gold'
                : 'border-electric-400 bg-gradient-to-b from-navy-800 via-navy-900 to-navy-950 shadow-glow'
            }`}
            initial={{ scale: 0.55, y: 50, rotate: -3 }}
            animate={{ scale: 1, y: 0, rotate: 0 }}
            exit={{ scale: 0.85, opacity: 0, y: -20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            {/* Top ribbon tags */}
            <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5">
              {burst.isCrit && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 1.2, 1] }}
                  className="rounded-full bg-gold-500 px-3 py-0.5 font-display text-xs font-bold uppercase tracking-wider text-navy-950"
                >
                  💥 Dubbele Buit ×2!
                </motion.span>
              )}
              {burst.combo >= 2 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.08 }}
                  className="rounded-full bg-orange-500/25 px-2.5 py-0.5 font-display text-xs font-bold text-orange-300"
                >
                  🔥 Dag-combo ×{burst.combo}
                </motion.span>
              )}
              {burst.isSoloHero && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.14 }}
                  className="rounded-full bg-electric-500/25 px-2.5 py-0.5 font-display text-xs font-bold text-electric-300"
                >
                  🦸 Solo-held bonus!
                </motion.span>
              )}
            </div>

            {/* Bouncing centerpiece icon */}
            <motion.div
              className="my-1 text-7xl"
              initial={{ scale: 0.4, rotate: -15 }}
              animate={{ scale: [0.4, 1.25, 1], rotate: [-15, 10, 0] }}
              transition={{ duration: 0.45 }}
              aria-hidden="true"
            >
              {burst.emoji}
            </motion.div>

            <h2
              className={`font-display text-3xl font-bold tracking-wide ${
                burst.isCrit ? 'text-gold-400' : 'text-electric-300'
              }`}
            >
              {burst.headline}
            </h2>
            <p className="mt-1 text-sm text-slate-200">{burst.subline}</p>

            {/* Stamp slam banner if a new meal slot was stamped */}
            {burst.newStamp && (
              <motion.div
                initial={{ scale: 1.6, opacity: 0, rotate: -6 }}
                animate={{ scale: 1, opacity: 1, rotate: -1 }}
                transition={{ delay: 0.18, type: 'spring', stiffness: 320, damping: 18 }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-hero border border-power-green/60 bg-power-green/15 px-3 py-1 font-display text-xs font-bold text-power-green"
              >
                <span>{MEAL_EMOJI[burst.newStamp]}</span>
                <span>{t(MEAL_LABELS[burst.newStamp])} AFGESTEMPELD! ✓</span>
              </motion.div>
            )}

            {/* Loot chips */}
            <div className="mt-4 flex items-center justify-center gap-2">
              <motion.div
                initial={{ y: 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.12 }}
                className="flex-1 rounded-hero border border-gold-500/40 bg-gold-500/15 px-2 py-2.5"
              >
                <div className="font-display text-xl font-bold text-gold-400">
                  +{burst.coins} 🪙
                </div>
                <div className="text-[10px] font-semibold uppercase text-gold-300/80">
                  Munten
                </div>
              </motion.div>

              <motion.div
                initial={{ y: 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="flex-1 rounded-hero border border-electric-500/40 bg-electric-500/15 px-2 py-2.5"
              >
                <div className="font-display text-xl font-bold text-electric-300">
                  +{burst.xp} ⭐
                </div>
                <div className="text-[10px] font-semibold uppercase text-electric-300/80">
                  Helden-XP
                </div>
              </motion.div>

              {burst.tokens > 0 && (
                <motion.div
                  initial={{ y: 18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.28 }}
                  className="flex-1 rounded-hero border border-purple-400/40 bg-purple-500/15 px-2 py-2.5"
                >
                  <div className="font-display text-xl font-bold text-purple-300">
                    +{burst.tokens} ⚡
                  </div>
                  <div className="text-[10px] font-semibold uppercase text-purple-300/80">
                    Game-token
                  </div>
                </motion.div>
              )}
            </div>

            <button
              type="button"
              onClick={onDone}
              className={`mt-4 min-h-[48px] w-full rounded-hero font-display text-lg font-bold text-navy-950 transition active:scale-95 ${
                burst.isCrit ? 'bg-gold-500' : 'bg-electric-500'
              }`}
            >
              SUPER! ⚡
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
