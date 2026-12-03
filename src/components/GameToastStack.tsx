import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { useAppStore, type GameToast } from '@/hooks/useAppStore'

const TONE_CLASSES: Record<GameToast['tone'], string> = {
  gold: 'border-gold-400/80 bg-navy-900/95 shadow-glow-gold',
  electric: 'border-electric-400/80 bg-navy-900/95 shadow-glow',
  green: 'border-power-green/80 bg-navy-900/95 shadow-glow-soft',
}

/**
 * Achievement / Quest notification banners at the top of the screen,
 * styled like console/mobile game unlock popups with 1-tap mission claiming.
 */
export function GameToastStack() {
  const toasts = useAppStore((s) => s.toasts)
  const dismissToast = useAppStore((s) => s.dismissToast)
  const claimMission = useAppStore((s) => s.claimMission)

  return (
    <div
      className="pointer-events-none fixed inset-x-3 top-3 z-[88] mx-auto flex max-w-md flex-col gap-2"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            onDismiss={() => dismissToast(toast.id)}
            onClaim={
              toast.missionId
                ? async () => {
                    await claimMission(toast.missionId!)
                    dismissToast(toast.id)
                  }
                : undefined
            }
          />
        ))}
      </AnimatePresence>
    </div>
  )
}

function ToastItem({
  toast,
  onDismiss,
  onClaim,
}: {
  toast: GameToast
  onDismiss: () => void
  onClaim?: () => Promise<void>
}) {
  useEffect(() => {
    const ms = onClaim ? 7500 : 5000
    const id = setTimeout(onDismiss, ms)
    return () => clearTimeout(id)
  }, [onClaim, onDismiss])

  return (
    <motion.div
      initial={{ y: -70, opacity: 0, scale: 0.9 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: -40, opacity: 0, scale: 0.92 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      className={`pointer-events-auto flex items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 backdrop-blur-md ${
        TONE_CLASSES[toast.tone]
      }`}
    >
      <motion.span
        className="text-3xl"
        animate={{ rotate: [0, -10, 10, 0], scale: [1, 1.18, 1] }}
        transition={{ duration: 0.6 }}
        aria-hidden="true"
      >
        {toast.emoji}
      </motion.span>
      <div className="min-w-0 flex-1">
        <div className="truncate font-display text-sm font-bold text-white">
          {toast.title}
        </div>
        <div className="line-clamp-2 text-xs text-slate-300">{toast.subtitle}</div>
      </div>
      {onClaim && toast.actionLabel ? (
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => void onClaim()}
          className="min-h-[40px] shrink-0 animate-pulse-glow rounded-xl bg-gold-500 px-3 font-display text-xs font-bold text-navy-950"
        >
          {toast.actionLabel}
        </motion.button>
      ) : (
        <button
          type="button"
          onClick={onDismiss}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs text-slate-400 hover:text-white"
          aria-label="Melding sluiten"
        >
          ✕
        </button>
      )}
    </motion.div>
  )
}
