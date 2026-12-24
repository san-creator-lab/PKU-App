import type { ReactNode } from 'react'
import { FoodIcon } from '@/components/FoodIcon'
import { nl1 } from '@/lib/format'
import { FitTag } from './FitTag'

interface FoodCardProps {
  name: string
  category?: string | null
  emoji?: string | null
  /** Fuel in one portion. */
  fuel: number
  fits: boolean
  chosen?: boolean
  onClick: () => void
}

/** Big powerfood tile: name on top, fuel and label below. */
export function FoodTile({ name, category, emoji, fuel, fits, chosen = false, onClick }: FoodCardProps) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onClick}
      className={`flex min-h-[104px] flex-col justify-between gap-1.5 rounded-[10px] border-[3px] border-ink p-3 text-left text-ink transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
        chosen ? 'bg-comic-yellow shadow-[4px_4px_0_#141414]' : 'bg-white shadow-[2px_2px_0_#141414]'
      }`}
    >
      <span className="flex w-full items-start gap-2">
        <span className="line-clamp-2 min-w-0 flex-1 hyphens-auto text-[15px] font-black leading-5 [overflow-wrap:anywhere]">{name}</span>
        <FoodIcon name={name} category={category} emoji={emoji} size="sm" className="-mr-1 -mt-1 !border-0 !bg-transparent" />
      </span>
      <span className="flex w-full items-center justify-between gap-2">
        <span className="comic-heading text-[26px] tabular-nums">{nl1(fuel)}</span>
        <FitTag fits={fits} chosen={chosen} />
      </span>
    </button>
  )
}

/** One product per line: picture, name, portion, fuel and label. */
export function FoodRow({
  name,
  category,
  emoji,
  fuel,
  fits,
  chosen = false,
  detail,
  onClick,
  trailing,
}: FoodCardProps & { detail: string; trailing?: ReactNode }) {
  return (
    <div
      className={`flex min-h-[60px] items-stretch rounded-[10px] border-[2.5px] border-ink text-ink transition ${
        chosen ? 'bg-comic-yellow shadow-[3px_3px_0_#141414]' : 'bg-white'
      }`}
    >
      <button
        type="button"
        aria-pressed={chosen}
        onClick={onClick}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-[8px] px-3 py-1.5 text-left active:bg-paper-warm"
      >
        <FoodIcon name={name} category={category} emoji={emoji} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 hyphens-auto text-[15px] font-black leading-[19px] [overflow-wrap:anywhere]">{name}</span>
          <span className={`block truncate text-xs font-bold leading-4 ${chosen ? 'text-ink' : 'text-muted'}`}>{detail}</span>
        </span>
        <span className="comic-heading shrink-0 text-2xl tabular-nums">{nl1(fuel)}</span>
        <FitTag fits={fits} chosen={chosen} className={fits || chosen ? '' : 'max-[420px]:whitespace-normal max-[420px]:max-w-[62px]'} />
      </button>
      {trailing}
    </div>
  )
}

/** Small capital label above a group. */
export function GroupLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex min-h-[22px] items-end justify-between gap-3">
      <h2 className="text-sm font-black uppercase leading-[22px] tracking-[0.06em]">{children}</h2>
      {aside && <p className="text-right text-[13px] font-extrabold leading-[18px] text-muted">{aside}</p>}
    </div>
  )
}
