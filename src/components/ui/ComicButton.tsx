import type { ButtonHTMLAttributes, ReactNode } from 'react'

export interface ComicButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'red' | 'yellow' | 'white'
  size?: 'md' | 'lg'
  children: ReactNode
}

const VARIANT_CLASS: Record<NonNullable<ComicButtonProps['variant']>, string> = {
  red: 'bg-comic-red text-white shadow-[4px_4px_0_#141414]',
  yellow: 'bg-comic-yellow text-ink shadow-[4px_4px_0_#141414]',
  white: 'bg-white text-ink shadow-[3px_3px_0_#141414]',
}

const SIZE_CLASS: Record<NonNullable<ComicButtonProps['size']>, string> = {
  md: 'min-h-[48px] px-4 py-2.5 text-base',
  lg: 'min-h-[56px] px-6 py-3.5 text-2xl comic-heading',
}

export function ComicButton({
  variant = 'yellow',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...rest
}: ComicButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-[10px] border-[3px] border-ink font-display font-black transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#141414] disabled:opacity-45 ${VARIANT_CLASS[variant]} ${SIZE_CLASS[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}
