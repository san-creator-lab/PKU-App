import { AnimatePresence, motion } from 'framer-motion'
import { useEffect } from 'react'
import { CrystalArt } from '@/components/basis/CrystalArt'
import { ComicBolt, ComicCross } from '@/components/ComicIcons'
import { useAppStore, type GameToast } from '@/hooks/useAppStore'
import { useOpenSheets } from '@/hooks/useOpenSheets'
import { buzz } from '@/lib/haptics'

const TONE_BG: Record<GameToast['tone'], string> = {
  gold: 'bg-comic-yellow',
  electric: 'bg-white',
  green: 'bg-comic-green',
}

/**
 * Short notices, some with one button (claim a mission, undo a log). At the
 * bottom of a phone; on tablets on the left, away from the plate and its buttons.
 */
export function GameToastStack() {
  const toasts = useAppStore((s) => s.toasts)
  const dismissToast = useAppStore((s) => s.dismissToast)
  const claimMission = useAppStore((s) => s.claimMission)
  const covered = useOpenSheets((s) => s.count > 0)

  return (
    <div
      className={`pointer-events-none fixed inset-x-3 bottom-24 z-[70] mx-auto flex max-w-md flex-col gap-2 lg:bottom-6 lg:left-[108px] lg:right-auto lg:w-[440px] ${
        covered ? 'invisible' : ''
      }`}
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
                : toast.action
                  ? async () => {
                      buzz()
                      toast.action?.()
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
      {toast.icon === 'crystal' ? <CrystalArt className="h-11 w-11 shrink-0" /> : <ComicBolt className="h-9 w-9 shrink-0" />}
      <div className="min-w-0 flex-1">
        <div className="font-display text-[15px] leading-5 font-black text-ink">
          {toast.title}
        </div>
        <div className="line-clamp-2 text-[13px] font-bold leading-[17px] text-ink">
          {toast.subtitle}
        </div>
      </div>
      {onClaim && toast.actionLabel ? (
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => void onClaim()}
          className="min-h-[48px] shrink-0 rounded-[6px] border-2 border-ink bg-comic-red px-3 font-display text-xs font-black text-white shadow-comic-sm"
        >
          {toast.actionLabel}
        </motion.button>
      ) : (
        <button
          type="button"
          onClick={onDismiss}
          className="-my-1 -mr-2 flex h-12 w-12 shrink-0 items-center justify-center text-ink"
          aria-label="Melding sluiten"
        >
          <ComicCross className="h-4 w-4" />
        </button>
      )}
    </motion.div>
  )
}
