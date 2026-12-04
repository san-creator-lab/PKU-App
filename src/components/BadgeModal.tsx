import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import type { BadgeDef } from '@/lib/gamification'
import { buzz, HAPTIC } from '@/lib/haptics'
import { speak } from '@/lib/voice'

interface Props {
  badge: BadgeDef | null
  onClose: () => void
}

/** Full-screen comic card unlock: POW! burst, spinning card icon, voice + haptics. */
export function BadgeModal({ badge, onClose }: Props) {
  useEffect(() => {
    if (!badge) return
    buzz(HAPTIC.big)
    speak(`Nieuwe kaart! ${badge.name}!`)
  }, [badge])

  return (
    <AnimatePresence>
      {badge && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label={`Nieuwe kaart: ${badge.name}`}
          onClick={onClose}
        >
          <motion.div
            className="relative w-full max-w-sm rounded-[12px] border-[4px] border-ink bg-white p-7 text-center shadow-[6px_6px_0_#141414]"
            initial={{ scale: 0.5, y: 60, rotate: -4 }}
            animate={{ scale: 1, y: 0, rotate: 0 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* POW! comic star burst */}
            <motion.div
              className="absolute -top-10 left-1/2 -translate-x-1/2"
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: -8 }}
              transition={{ delay: 0.2, type: 'spring', stiffness: 400, damping: 18 }}
            >
              <svg width="118" height="76" viewBox="0 0 110 72" aria-hidden="true">
                <polygon
                  points="55,0 64,16 82,6 78,24 100,22 88,36 110,44 88,50 96,68 76,60 72,72 55,58 38,72 34,60 14,68 22,50 0,44 22,36 10,22 32,24 28,6 46,16"
                  fill="#FFD60A"
                  stroke="#141414"
                  strokeWidth="3"
                />
                <text
                  x="55"
                  y="44"
                  textAnchor="middle"
                  fontFamily="Nunito, sans-serif"
                  fontWeight="900"
                  fontStyle="italic"
                  fontSize="24"
                  fill="#E62E2D"
                >
                  POW!
                </text>
              </svg>
            </motion.div>

            <motion.div
              className="mx-auto mb-4 mt-4 flex h-28 w-28 items-center justify-center rounded-full border-[4px] border-ink bg-comic-yellow text-6xl shadow-[4px_4px_0_#141414]"
              initial={{ rotate: -540, scale: 0 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ delay: 0.1, type: 'spring', stiffness: 120, damping: 17 }}
            >
              <span aria-hidden="true">{badge.emoji}</span>
            </motion.div>

            <div className="comic-heading text-sm text-comic-red">
              Nieuwe kaart!
            </div>
            <h2 className="comic-heading mt-1 text-3xl text-ink">{badge.name}</h2>
            <p className="mt-2 font-semibold text-stone-700">{badge.description}</p>

            <button className="btn-hero mt-6 w-full" onClick={onClose} autoFocus>
              KA-BOEM! 🎉
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
