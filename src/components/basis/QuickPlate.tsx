import { Link } from 'react-router-dom'
import { ComicArrowRight } from '@/components/ComicIcons'
import { FoodIcon } from '@/components/FoodIcon'
import { useDayPlan } from '@/hooks/useDayPlan'
import { useFoodBook } from '@/hooks/useFoodBook'
import type { MealType } from '@/lib/backend'
import { planFuel } from '@/lib/dayPlan'
import { nl1 } from '@/lib/format'
import { buzz } from '@/lib/haptics'

/**
 * Shortcut on the Basis: the meal a parent laid out, or the same as last time.
 * One tap and the plate is full; the child only has to say "Loggen!".
 */
export function QuickPlate({ meal, className = '' }: { meal: MealType; className?: string }) {
  const plan = useDayPlan()
  const { plates } = useFoodBook(meal)
  const laidOut = plan.open[meal]
  const usual = plates[0]
  if (!laidOut && !usual) return null

  const items = laidOut?.items ?? usual.items
  const label = laidOut
    ? `Klaargezet door ${plan.makerOf(laidOut)}`
    : usual.label === 'Een tijdje terug'
      ? 'Net als laatst'
      : `Net als ${usual.label.toLowerCase()}`
  return (
    <Link
      to={`/add?meal=${meal}&zet=${laidOut ? 'klaar' : 'vaak'}`}
      onClick={() => buzz()}
      aria-label={`${label}: ${items.map((i) => i.name).join(', ')}`}
      className={`flex min-h-[56px] items-center gap-2.5 rounded-[10px] border-[3px] border-ink py-1 pl-2 pr-2.5 text-ink shadow-[3px_3px_0_#141414] transition active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_#141414] ${
        laidOut ? 'bg-blue-soft' : 'bg-white'
      } ${className}`}
    >
      <span className="flex shrink-0 -space-x-4" aria-hidden="true">
        {items.slice(0, 3).map((i, n) => (
          <span key={i.key} style={{ rotate: `${[-5, 4, -3][n]}deg` }}>
            <FoodIcon name={i.name} category={i.category} emoji={i.emoji} size="sm" className="!rounded-full bg-white" />
          </span>
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-black leading-[18px]">{laidOut ? 'Klaargezet!' : label}</span>
        <span className="line-clamp-2 text-xs font-bold leading-[15px] text-muted">{items.map((i) => i.name).join(', ')}</span>
      </span>
      <span className="font-comic text-2xl font-extrabold leading-none tabular-nums">
        {nl1(laidOut ? planFuel(laidOut) : usual.fuel)}
      </span>
      <ComicArrowRight className="h-4 w-4 shrink-0 lg:hidden" />
    </Link>
  )
}
