import type { ReactNode } from 'react'

export function AmountChips({
  options,
  value,
  onChange,
  text,
  label,
}: {
  options: readonly number[]
  value: number
  onChange: (value: number) => void
  text: (value: number) => string
  label: (value: number) => string
}) {
  return (
    <div className="mt-2 grid grid-cols-4 gap-2">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          aria-label={label(option)}
          onClick={() => onChange(option)}
          className={`min-h-[48px] rounded-[8px] border-[2.5px] border-ink text-[15px] font-black transition active:translate-y-[1px] ${
            value === option ? 'bg-ink text-white' : 'bg-white text-ink'
          }`}
        >
          {text(option)}
        </button>
      ))}
    </div>
  )
}

export function StepButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[10px] border-[3px] border-ink bg-white text-ink shadow-[3px_3px_0_#141414] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#141414] disabled:opacity-40"
    >
      {children}
    </button>
  )
}
