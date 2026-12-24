import { AnimatePresence, motion } from 'framer-motion'
import { createPortal } from 'react-dom'
import { LogButton } from '@/components/log/LogButton'
import type { useLogPlate } from '@/hooks/useLogPlate'
import { usePlate } from '@/hooks/usePlate'
import type { MealType } from '@/lib/backend'
import { nl1 } from '@/lib/format'
import { MEAL_SHORT } from '@/lib/i18n'
import { plateFuel } from '@/lib/plate'
import { PlateArt } from './PlateArt'

/** Phone: the plate stays in reach above the menu while the list scrolls. */
export function PlateDock({
  meal,
  logging,
  onOpen,
}: {
  meal: MealType
  logging: ReturnType<typeof useLogPlate>
  onOpen: () => void
}) {
  const items = usePlate((s) => s.items)
  const touched = usePlate((s) => s.touched)
  return createPortal(
    <AnimatePresence>
      {items.length > 0 && (
        <motion.div
          initial={{ y: 120 }}
          animate={{ y: 0 }}
          exit={{ y: 120 }}
          transition={{ type: 'spring', stiffness: 420, damping: 36 }}
          className="safe-bottom fixed inset-x-0 bottom-[66px] z-20 border-t-[3px] border-ink bg-paper-warm"
        >
          <div className="mx-auto flex max-w-lg items-center gap-2 px-3 pb-5 pt-2">
            <button
              type="button"
              onClick={onOpen}
              aria-label={`Bekijk je bord: ${items.length} ${items.length === 1 ? 'ding' : 'dingen'}, ${nl1(plateFuel(items))} brandstof voor ${MEAL_SHORT[meal].toLowerCase()}`}
              className="flex min-h-[64px] shrink-0 items-center gap-2.5 rounded-[12px] pr-1 text-left"
            >
              <motion.span
                key={touched ?? 'plate'}
                className="relative block w-[62px]"
                initial={{ scale: 1.14, rotate: -5 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 460, damping: 16 }}
              >
                <PlateArt items={items} zap={logging.phase === 'zap'} />
                <span className="absolute -right-1.5 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-ink bg-ink px-1 text-xs font-black text-white">
                  {items.length}
                </span>
              </motion.span>
              <span>
                <span className="block font-comic text-[32px] font-extrabold leading-8 tabular-nums">+{nl1(plateFuel(items))}</span>
                <span className="block text-[13px] font-black leading-4 underline underline-offset-2">Bekijk bord</span>
              </span>
            </button>
            <div className="min-w-0 flex-1">
              <LogButton busy={logging.phase !== 'idle'} onClick={logging.log} />
            </div>
          </div>
          {logging.failed && (
            <p role="alert" className="-mt-3 pb-3 text-center text-sm font-extrabold text-red-text">
              Loggen lukte niet. Je bord staat er nog!
            </p>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
