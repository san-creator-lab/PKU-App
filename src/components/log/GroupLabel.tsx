import type { ReactNode } from 'react'

/** Small capital label above a group. */
export function GroupLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex min-h-[22px] items-end justify-between gap-3">
      <h2 className="text-sm font-black uppercase leading-[22px] tracking-[0.06em]">{children}</h2>
      {aside && <p className="text-right text-[13px] font-extrabold leading-[18px] text-muted">{aside}</p>}
    </div>
  )
}
