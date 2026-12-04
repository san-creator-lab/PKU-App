import { motion } from 'framer-motion'
import { useEffect } from 'react'
import { buzz, HAPTIC } from '@/lib/haptics'
import { speak } from '@/lib/voice'

/** Comic LEVEL UP! burst (paired with confetti). */
export function LevelUpOverlay({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    buzz(HAPTIC.big)
    speak('Level omhoog! Nieuwe kracht!')
    const id = setTimeout(onDone, 2100)
    return () => clearTimeout(id)
  }, [onDone])

  return (
    <motion.div
      className="pointer-events-none fixed inset-0 z-[85] flex items-center justify-center p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      aria-live="polite"
    >
      <motion.div
        className="relative -rotate-3 rounded-[12px] border-[4px] border-ink bg-comic-yellow px-8 py-6 text-center shadow-[6px_6px_0_#141414]"
        initial={{ scale: 0.4, y: 30 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
      >
        <div className="comic-heading text-5xl text-comic-red">LEVEL UP!</div>
        <div className="mt-1 font-display text-lg font-black text-ink">
          Nieuwe superkracht! ⬆️
        </div>
      </motion.div>
    </motion.div>
  )
}
