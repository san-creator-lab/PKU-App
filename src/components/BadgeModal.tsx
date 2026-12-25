import { motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { CardFace } from '@/components/CardFace'
import { ComicRays } from '@/components/ComicRays'
import { useDialogFocus } from '@/hooks/useDialogFocus'
import type { BadgeDef } from '@/lib/gamification'
import { buzz, HAPTIC } from '@/lib/haptics'
import { speak } from '@/lib/voice'

/**
 * New cards earned outside logging (streaks, games, shop). All cards that are
 * waiting come in one dialog, so the child taps once.
 */
export function BadgeModal({ badges, onClose }: { badges: BadgeDef[]; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null)
  useDialogFocus(true, panel, onClose)
  const first = badges[0]
  const many = badges.length > 1

  useEffect(() => {
    buzz(HAPTIC.big)
    speak(`Nieuwe kaart! ${first.name}!`)
  }, [first.name])

  return (
    <motion.div
      ref={panel}
      tabIndex={-1}
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center overflow-hidden bg-night p-6 outline-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      role="dialog"
      aria-modal="true"
      aria-label={`Nieuwe kaart: ${badges.map((b) => b.name).join(', ')}`}
    >
      <ComicRays spin cy={42} />
      <motion.h2
        className="comic-heading relative text-center text-[clamp(48px,13vw,84px)] leading-[0.92] text-comic-yellow [paint-order:stroke_fill] [text-shadow:4px_4px_0_#0C1020] [-webkit-text-stroke:6px_#141414]"
        initial={{ scale: 0.4, rotate: -8 }}
        animate={{ scale: 1, rotate: -2 }}
        transition={{ type: 'spring', stiffness: 380, damping: 15 }}
      >
        {many ? `${badges.length} nieuwe kaarten!` : 'Nieuwe kaart!'}
      </motion.h2>

      <div className="relative mt-8 flex w-full justify-center">
        {badges.slice(0, 3).map((badge, i, shown) => {
          const spread = i - (shown.length - 1) / 2
          return (
            <motion.div
              key={badge.type}
              className={`relative ${spread === 0 ? 'z-10' : ''} ${
                many ? (shown.length > 2 ? 'w-[min(29vw,210px)]' : 'w-[min(40vw,220px)]') : 'w-[min(62vw,250px)]'
              } ${i > 0 ? 'ml-0.5 lg:-ml-5' : ''}`}
              initial={{ rotateY: 200, scale: 0.4, y: 80 }}
              animate={{ rotateY: 0, scale: 1, y: Math.abs(spread) * 14, rotate: spread * 6 }}
              transition={{ delay: 0.12 + i * 0.12, type: 'spring', stiffness: 150, damping: 15 }}
            >
              <CardFace badge={badge} className="shadow-[7px_7px_0_#0C1020]" />
            </motion.div>
          )
        })}
      </div>

      {!many && (
        <p className="relative mt-7 max-w-sm text-center text-lg font-extrabold leading-6 text-white">
          {first.description}
        </p>
      )}

      <button
        type="button"
        data-autofocus
        onClick={onClose}
        className="comic-heading relative mt-7 flex h-[60px] w-full max-w-[320px] items-center justify-center rounded-[10px] border-[3px] border-ink bg-comic-yellow text-[28px] text-ink shadow-[4px_4px_0_#0C1020] transition focus-visible:outline-white active:translate-x-[2px] active:translate-y-[2px]"
      >
        In mijn boek!
      </button>
    </motion.div>
  )
}
