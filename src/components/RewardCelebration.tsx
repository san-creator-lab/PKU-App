import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { ComicBolt } from '@/components/ComicIcons'
import type { RewardBurst } from '@/hooks/useAppStore'
import { buzz, HAPTIC } from '@/lib/haptics'
import { MEAL_EMOJI, MEAL_LABELS, t } from '@/lib/i18n'
import { speak } from '@/lib/voice'

/**
 * Comic-book loot & celebration card triggered immediately whenever the hero
 * logs fuel in his diary or drinks a Superdrankje.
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
    buzz(burst.isCrit ? HAPTIC.big : HAPTIC.success)
    speak(
      burst.isCrit
        ? `Dubbele buit! Plus ${burst.coins} sterren!`
        : `Super! Plus ${burst.coins} sterren!`,
    )
    const timer = setTimeout(onDone, 2900)
    return () => clearTimeout(timer)
  }, [burst, onDone])

  return (
    <AnimatePresence mode="wait">
      {burst && (
        <motion.div
          key={burst.id}
          className="fixed inset-0 z-[82] flex items-center justify-center bg-black/55 p-5 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onDone}
          role="dialog"
          aria-label={burst.headline}
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-sm overflow-hidden rounded-[12px] border-[4px] border-ink p-6 text-center shadow-[6px_6px_0_#141414] ${
              burst.isCrit ? 'bg-comic-yellow' : 'bg-white'
            }`}
            initial={{ scale: 0.55, y: 50, rotate: -3 }}
            animate={{ scale: 1, y: 0, rotate: 0 }}
            exit={{ scale: 0.85, opacity: 0, y: -20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            {/* Top comic tags */}
            <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5">
              {burst.isCrit && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: [0, 1.15, 1] }}
                  className="rounded border-2 border-ink bg-comic-red px-2.5 py-0.5 font-display text-xs font-black uppercase text-white shadow-comic-sm"
                >
                  💥 Dubbele Buit ×2!
                </motion.span>
              )}
              {burst.combo >= 2 && (
                <span className="rounded border-2 border-ink bg-white px-2.5 py-0.5 font-display text-xs font-black text-ink shadow-comic-sm">
                  🔥 Dag-combo ×{burst.combo}
                </span>
              )}
              {burst.isSoloHero && (
                <span className="rounded border-2 border-ink bg-[#BAE6FD] px-2.5 py-0.5 font-display text-xs font-black text-ink shadow-comic-sm">
                  🦸 Zelf gelogd!
                </span>
              )}
            </div>

            <motion.div
              className="my-1 text-7xl"
              initial={{ scale: 0.4, rotate: -15 }}
              animate={{ scale: [0.4, 1.25, 1], rotate: [-15, 10, 0] }}
              transition={{ duration: 0.45 }}
              aria-hidden="true"
            >
              {burst.emoji}
            </motion.div>

            <h2 className="comic-heading text-3xl text-ink">{burst.headline}</h2>
            <p className="mt-1 text-sm font-bold text-stone-800">{burst.subline}</p>

            {burst.newStamp && (
              <motion.div
                initial={{ scale: 1.5, opacity: 0, rotate: -6 }}
                animate={{ scale: 1, opacity: 1, rotate: -2 }}
                transition={{ delay: 0.16, type: 'spring', stiffness: 320, damping: 18 }}
                className="mt-3 inline-flex items-center gap-1.5 rounded border-2 border-ink bg-comic-green px-3 py-1 font-display text-xs font-black text-ink shadow-comic-sm"
              >
                <span>{MEAL_EMOJI[burst.newStamp]}</span>
                <span>{t(MEAL_LABELS[burst.newStamp])} AFGESTEMPELD! ✓</span>
              </motion.div>
            )}

            {burst.autoClaimedMissions && burst.autoClaimedMissions.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                {burst.autoClaimedMissions.map((title) => (
                  <span
                    key={title}
                    className="inline-flex items-center gap-1 rounded border-2 border-ink bg-ink px-2.5 py-0.5 font-display text-xs font-black text-comic-yellow shadow-comic-sm"
                  >
                    <span>🎯</span>
                    <span>Missie gehaald: {title}!</span>
                  </span>
                ))}
              </div>
            )}

            {/* Loot chips */}
            <div className="mt-4 flex items-center justify-center gap-2">
              <div className="flex-1 rounded-[8px] border-[3px] border-ink bg-white px-2 py-2.5 shadow-comic-sm">
                <div className="font-display text-xl font-black text-ink">
                  +{burst.coins} ⭐
                </div>
                <div className="text-[10px] font-black uppercase text-stone-600">
                  Sterren
                </div>
              </div>

              <div className="flex-1 rounded-[8px] border-[3px] border-ink bg-white px-2 py-2.5 shadow-comic-sm">
                <div className="font-display text-xl font-black text-ink">
                  +{burst.xp} XP
                </div>
                <div className="text-[10px] font-black uppercase text-stone-600">
                  Level-kracht
                </div>
              </div>

              {burst.tokens > 0 && (
                <div className="flex-1 rounded-[8px] border-[3px] border-ink bg-white px-2 py-2.5 shadow-comic-sm">
                  <div className="font-display text-xl font-black text-ink">
                    +{burst.tokens} ⚡
                  </div>
                  <div className="text-[10px] font-black uppercase text-stone-600">
                    Speelbeurt
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onDone}
              className={`mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[8px] border-[3px] border-ink font-display text-lg font-black uppercase shadow-comic transition active:translate-x-[1px] active:translate-y-[1px] ${
                burst.isCrit
                  ? 'bg-comic-red text-white'
                  : 'bg-comic-yellow text-ink'
              }`}
            >
              <span>KA-BOEM!</span>
              <ComicBolt className="h-5 w-5 shrink-0" />
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
