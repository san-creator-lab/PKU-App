import { AnimatePresence, motion, useDragControls } from 'framer-motion'
import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  title?: string
  /** Name for screen readers when the content brings its own heading. */
  label?: string
  /** Content manages its own scroll area and fixed footer. */
  fill?: boolean
  children: ReactNode
}

/**
 * Comic bottom sheet on phones, centred dialog on tablets. Closes on
 * backdrop, Escape or by pulling the handle down.
 */
export function Sheet({ open, onClose, title, label, fill = false, children }: Props) {
  const drag = useDragControls()
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') close.current()
      if (e.key !== 'Tab' || !panel.current) return
      // Keep Tab inside the dialog while it is open.
      const items = panel.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input, select, textarea, a[href]',
      )
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      const at = document.activeElement
      if (e.shiftKey && (at === first || at === panel.current)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && at === last) {
        e.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      before?.focus?.({ preventScroll: true })
    }
  }, [open])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center lg:p-6">
          <motion.div
            className="absolute inset-0 bg-ink/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
          />
          <motion.div
            ref={panel}
            tabIndex={-1}
            className={`safe-bottom relative flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[18px] border-x-[3px] border-t-[4px] border-ink bg-white px-5 pt-2 text-ink outline-none lg:max-h-[calc(100dvh-48px)] lg:rounded-[14px] lg:border-[3px] lg:pb-5 lg:shadow-[8px_8px_0_#141414] ${
              fill ? 'overflow-hidden' : 'overflow-y-auto'
            }`}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 40 }}
            drag="y"
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 650) onClose()
            }}
            role="dialog"
            aria-modal="true"
            aria-label={label ?? title}
          >
            <div
              className="-mt-2 flex h-8 shrink-0 cursor-grab touch-none items-center justify-center lg:hidden"
              onPointerDown={(e) => drag.start(e)}
            >
              <span className="h-1.5 w-12 rounded-full bg-ink/30" />
            </div>
            {title && <h2 className="comic-heading mb-4 mt-1 text-2xl lg:mt-4">{title}</h2>}
            {fill ? <div className="flex min-h-0 flex-1 flex-col lg:pt-4">{children}</div> : children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
