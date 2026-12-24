import { motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { ComicStar } from '@/components/ComicIcons'
import { ComicRays } from '@/components/ComicRays'
import { HeroAvatar } from '@/components/HeroAvatar'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { useDialogFocus } from '@/hooks/useDialogFocus'
import { COINS, parseGear } from '@/lib/economy'
import { AVATAR_STAGES, levelForXp } from '@/lib/gamification'
import { buzz, HAPTIC } from '@/lib/haptics'
import { speak } from '@/lib/voice'

const AUTO_CLOSE_MS = 6000

/** "LEVEL UP!": the hero with his new gear, or how far the next piece is. */
export function LevelUpOverlay({ onDone }: { onDone: () => void }) {
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const hero = heroProfileOf({ familyProfiles, myProfile })
  const panel = useRef<HTMLDivElement>(null)
  useDialogFocus(true, panel, onDone)

  useEffect(() => {
    buzz(HAPTIC.big)
    speak('Level omhoog! Nieuwe kracht!')
    const id = setTimeout(onDone, AUTO_CLOSE_MS)
    return () => clearTimeout(id)
  }, [onDone])

  const level = levelForXp(hero?.xp ?? 0)
  const stage = AVATAR_STAGES.find((s) => s.level === level) ?? null
  const next = AVATAR_STAGES.find((s) => s.level > level) ?? null

  return (
    <motion.div
      ref={panel}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Level ${level} gehaald`}
      className="fixed inset-0 z-[81] flex flex-col items-center justify-center overflow-hidden bg-comic-yellow p-5 outline-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
    >
      <ComicRays spin cy={48} className="text-[#FFE769]" />
      <motion.h2
        className="comic-heading relative text-[clamp(64px,18vw,124px)] leading-[0.9] text-white [paint-order:stroke_fill] [text-shadow:6px_6px_0_#141414] [-webkit-text-stroke:8px_#141414]"
        initial={{ scale: 0.3, rotate: -10 }}
        animate={{ scale: 1, rotate: -3 }}
        transition={{ type: 'spring', stiffness: 360, damping: 14 }}
      >
        Level up!
      </motion.h2>

      <div className="relative mt-4 flex items-end justify-center">
        <motion.div
          initial={{ y: 80, scale: 0.7 }}
          animate={{ y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 280, damping: 16, delay: 0.05 }}
        >
          <HeroAvatar state="green" level={level} size={Math.min(320, Math.round(window.innerHeight * 0.36))} gear={parseGear(hero).equipped} wave />
        </motion.div>
        <motion.span
          className="comic-heading absolute -right-6 top-0 flex h-[84px] w-[84px] items-center justify-center rounded-full border-[4px] border-ink bg-comic-red text-[44px] text-white shadow-[4px_4px_0_#141414] lg:-right-14 lg:h-[108px] lg:w-[108px] lg:text-[58px]"
          initial={{ scale: 0, rotate: 60 }}
          animate={{ scale: 1, rotate: 8 }}
          transition={{ type: 'spring', stiffness: 380, damping: 13, delay: 0.28 }}
        >
          {level}
        </motion.span>
      </div>

      <div className="relative mt-5 w-full max-w-[420px] rounded-[12px] border-[3px] border-ink bg-white px-4 py-3 text-center shadow-[5px_5px_0_#141414]">
        <p className="text-lg font-black leading-6 text-ink">
          {stage
            ? `Nieuw voor je held: ${stage.label}!`
            : next
              ? `Nog ${next.level - level} ${next.level - level === 1 ? 'level' : 'levels'} tot ${next.label}`
              : 'Je bent een kosmische legende!'}
        </p>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-[15px] font-extrabold text-muted">
          <ComicStar className="h-5 w-5" /> +{COINS.LEVEL_UP} sterren erbij
        </p>
      </div>
      <button
        type="button"
        data-autofocus
        onClick={onDone}
        className="comic-heading relative mt-5 flex h-[58px] w-full max-w-[420px] items-center justify-center rounded-[10px] border-[3px] border-ink bg-comic-red text-[28px] text-white shadow-[4px_4px_0_#141414] transition active:translate-x-[2px] active:translate-y-[2px]"
      >
        Door!
      </button>
    </motion.div>
  )
}
