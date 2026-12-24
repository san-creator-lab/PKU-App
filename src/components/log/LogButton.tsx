import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ComicBolt } from '@/components/ComicIcons'
import { useIsTablet } from '@/hooks/useIsTablet'
import type { MealType } from '@/lib/backend'
import { nl1 } from '@/lib/format'
import { MEAL_SHORT } from '@/lib/i18n'

/** The one red button that puts something in the diary. */
export function LogButton({
  busy,
  disabled = false,
  label = 'Loggen!',
  onClick,
  type = 'button',
  form,
}: {
  busy: boolean
  disabled?: boolean
  label?: string
  onClick?: () => void
  type?: 'button' | 'submit'
  /** Id of the form it submits when it sits outside that form. */
  form?: string
}) {
  return (
    <button
      type={type}
      form={form}
      disabled={busy || disabled}
      onClick={onClick}
      className="comic-heading flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-[12px] border-[3px] border-ink bg-comic-red px-4 text-[30px] text-white shadow-[5px_5px_0_#141414] transition active:translate-x-[3px] active:translate-y-[3px] active:shadow-[2px_2px_0_#141414] disabled:bg-paper-warm disabled:text-muted disabled:shadow-none lg:min-h-[68px] lg:text-[32px]"
    >
      <ComicBolt className="h-7 w-7 shrink-0" fill={busy || disabled ? '#FFFFFF' : '#FFD60A'} />
      {busy ? 'Opslaan…' : label}
    </button>
  )
}

/**
 * Keeps the log button in reach on a phone: once there is something to log it
 * sits on a bar above the menu, with what goes in and where. On a tablet, and
 * while nothing is filled in, the button stays in its own place.
 */
export function LogBar({
  ready,
  fuel,
  meal,
  children,
}: {
  ready: boolean
  fuel: number
  meal: MealType
  children: ReactNode
}) {
  const tablet = useIsTablet()
  if (tablet || !ready) return <>{children}</>
  return createPortal(
    <div className="safe-bottom fixed inset-x-0 bottom-[66px] z-20 border-t-[3px] border-ink bg-paper-warm">
      <div className="mx-auto flex max-w-lg items-center gap-3.5 px-4 pb-5 pt-2.5">
        <p className="shrink-0 text-ink">
          <span className="block font-comic text-[34px] font-extrabold leading-none">+{nl1(fuel)}</span>
          <span className="mt-0.5 block text-[13px] font-black leading-4">{MEAL_SHORT[meal]}</span>
        </p>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
