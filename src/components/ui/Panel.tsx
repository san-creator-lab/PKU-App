import type { HTMLAttributes, ReactNode } from 'react'

export interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  /** 'hero' = 3px ink border, 14px radius, 6px shadow; 'parent' = 2px ink border, 12px radius, 3px shadow. */
  mode?: 'hero' | 'parent'
  children: ReactNode
}

export function Panel({
  mode = 'hero',
  className = '',
  children,
  ...rest
}: PanelProps) {
  const base =
    mode === 'parent'
      ? 'rounded-[12px] border-2 border-ink bg-white shadow-[3px_3px_0_#141414]'
      : 'rounded-[14px] border-[3px] border-ink bg-white shadow-[6px_6px_0_#141414]'

  return (
    <div className={`${base} ${className}`} {...rest}>
      {children}
    </div>
  )
}
