import { nl1, nlShort } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'

/**
 * Budget of one day as a single bar. The dashed borders sit exactly on the
 * limits of `zoneFor`: 75% and 87.5% of the day budget.
 */
export function BudgetBar({ total, limit }: { total: number; limit: number }) {
  const share = Math.min(100, (total / limit) * 100)
  const over = total > limit
  const left = Math.max(0, limit - total)
  const warn = limit * 0.75
  const full = limit * 0.875
  return (
    <div>
      <div
        role="img"
        aria-label={`${nl1(total)} van ${nl1(limit)} gram gebruikt; let op vanaf ${nlShort(warn)} gram, bijna vol vanaf ${nlShort(full)} gram`}
        className="relative h-7 overflow-hidden rounded-[6px] border-2 border-ink bg-white"
      >
        <span className="absolute inset-y-0 left-[75%] w-[12.5%] bg-zone-warn" />
        <span className="absolute inset-y-0 left-[87.5%] right-0 bg-zone-full" />
        <span
          className={`absolute inset-y-0 left-0 transition-[width] duration-500 ${over ? 'bg-night' : 'bg-comic-green'} ${
            share > 0 && share < 100 ? 'border-r-2 border-ink' : ''
          }`}
          style={{ width: `${share}%` }}
        />
        <span className={`absolute inset-y-0 left-[75%] border-l-2 border-dashed ${over ? 'border-white' : 'border-ink'}`} />
        <span className={`absolute inset-y-0 left-[87.5%] border-l-2 border-dashed ${over ? 'border-white' : 'border-ink'}`} />
      </div>
      <div className="relative mt-0.5 h-4 text-xs font-black leading-4">
        <span className="font-extrabold text-muted">
          {over
            ? `${nl1(total - limit)} g erboven`
            : `Nog ${nl1(left)} g over`}
          <span className="hidden min-[430px]:inline"> (≈ {gramsToPhe(over ? total - limit : left)} mg Phe)</span>
        </span>
        <span className="absolute left-[75%] -translate-x-1/2">{nlShort(warn)} g</span>
        <span className="absolute left-[87.5%] -translate-x-1/2">{nlShort(full)} g</span>
        <span className="absolute right-0">{nlShort(limit)} g</span>
      </div>
    </div>
  )
}
