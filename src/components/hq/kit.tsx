import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { hqButton, type HqTone } from './hqButton'

/** Calm building blocks of the parent screens (`reference/ouders-hq.html`). */

export function HqTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <h2 className="text-base font-black leading-[22px]">{children}</h2>
      {sub && <p className="text-xs font-bold leading-4 text-muted">{sub}</p>}
    </div>
  )
}

/** Big upright figure with its unit. */
export function Figure({ value, unit, className = 'text-[44px]' }: { value: ReactNode; unit?: ReactNode; className?: string }) {
  return (
    <p className="whitespace-nowrap">
      <span className={`font-comic font-extrabold leading-none tabular-nums ${className}`}>{value}</span>
      {unit && <span className="text-base font-black"> {unit}</span>}
    </p>
  )
}

export function HqButton({
  tone = 'white',
  className = '',
  ...rest
}: { tone?: HqTone } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`${hqButton(tone)} ${className}`} {...rest} />
}

/** One choice out of a few, as a row of equal buttons. */
export function Segments<T extends string | number>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  className = '',
}: {
  label: string
  options: ReadonlyArray<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
  disabled?: boolean
  className?: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`flex gap-0.5 rounded-[8px] border-2 border-ink bg-paper-calm p-0.5 ${disabled ? 'opacity-50' : ''} ${className}`}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          disabled={disabled}
          onClick={() => onChange(o.value)}
          className={`min-h-[48px] min-w-[44px] flex-1 rounded-[5px] px-2 text-[13px] font-black transition-colors ${
            o.value === value ? 'bg-ink text-white' : 'text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
