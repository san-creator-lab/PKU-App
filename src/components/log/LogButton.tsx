import { ComicBolt } from '@/components/ComicIcons'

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
