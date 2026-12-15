import type { HTMLAttributes, ReactNode } from 'react'

export interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: 'default' | 'green' | 'yellow' | 'red' | 'blue' | 'locked'
  children: ReactNode
}

const TONE_CLASS: Record<NonNullable<ChipProps['tone']>, string> = {
  default: 'border-ink bg-white text-ink',
  green: 'border-ink bg-comic-green text-ink',
  yellow: 'border-ink bg-comic-yellow text-ink',
  red: 'border-ink bg-comic-red text-white',
  blue: 'border-ink bg-blue-soft text-ink',
  locked: 'border-locked bg-paper-warm text-muted',
}

export function Chip({
  tone = 'default',
  className = '',
  children,
  ...rest
}: ChipProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[8px] border-2 px-2.5 py-1 font-display text-xs font-black leading-none ${TONE_CLASS[tone]} ${className}`}
      {...rest}
    >
      {children}
    </span>
  )
}
