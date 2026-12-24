import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE = 'button:not([disabled]), input, select, textarea, a[href]'

/**
 * Keyboard behaviour every dialog shares: focus moves in (to `data-autofocus`
 * or the panel itself), Tab stays inside, Escape closes, and the element that
 * opened the dialog gets focus back.
 */
export function useDialogFocus(
  open: boolean,
  panel: RefObject<HTMLElement>,
  onClose: () => void,
): void {
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    const start = panel.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panel.current
    start?.focus({ preventScroll: true })
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') close.current()
      if (e.key !== 'Tab' || !panel.current) return
      const items = panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)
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
  }, [open, panel])
}
