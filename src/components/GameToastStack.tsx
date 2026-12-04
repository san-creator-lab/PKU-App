import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { useAppStore, type GameToast } from '@/hooks/useAppStore'
import { buzz } from '@/lib/haptics'

const TONE_BG: Record<GameToast['tone'], string> = {
  gold: 'bg-comic-yellow',
  electric: 'bg-white',
  green: 'bg-comic-green',
}

/**
 * Comic-book quest & achievement notification banners at the top of the screen
 * with 1-tap mission claiming.
 */
export function GameToastStack() {
  const toasts = useAppStore((s) => s.toasts)
  const dismissToast = useAppStore((s) => s.dismissToast)
  const claimMission = useAppStore((s) => s.claimMission)

  return (
    <div
      className="pointer-events-none fixed inset-x-3 bottom-24 z-[70] mx-auto flex max-w-md flex-col gap-2"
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
                    buzz()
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
    const ms = onClaim ? 7500 : 4800
    const id = setTimeout(onDismiss, ms)
    return () => clearTimeout(id)
  }, [onClaim, onDismiss])

  return (
    <motion.div
      initial={{ y: 40, opacity: 0, scale: 0.94 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: 30, opacity: 0, scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      className={`pointer-events-auto flex items-center gap-3 rounded-[10px] border-[3px] border-ink px-3.5 py-2.5 text-ink shadow-[4px_4px_0_#141414] ${
        TONE_BG[toast.tone]
      }`}
    >
      <span className="text-3xl" aria-hidden="true">
        {toast.emoji}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate font-display text-sm font-black text-ink">
          {toast.title}
        </div>
        <div className="line-clamp-2 text-xs font-bold text-stone-800">
          {toast.subtitle}
        </div>
      </div>
      {onClaim && toast.actionLabel ? (
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => void onClaim()}
          className="min-h-[40px] shrink-0 rounded-[6px] border-2 border-ink bg-comic-red px-3 font-display text-xs font-black text-white shadow-comic-sm"
        >
          {toast.actionLabel}
        </motion.button>
      ) : (
        <button
          type="button"
          onClick={onDismiss}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-black text-ink"
          aria-label="Melding sluiten"
        >
          ✕
        </button>
      )}
    </motion.div>
  )
}
