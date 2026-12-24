import { nl1, nlShort } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'

/**
 * Budget of one day as a single bar. The dashed borders sit exactly on the
 * limits of `zoneFor`: 75% and 87.5% of the day budget. Striped is what is
 * being added, blue dots are meals that were laid out for later.
 */
export function BudgetBar({
  total,
  limit,
  added = 0,
  reserved = 0,
}: {
  total: number
  limit: number
  added?: number
  reserved?: number
}) {
  const at = (grams: number) => Math.min(100, (grams / limit) * 100)
  const share = at(total)
  const sum = total + added + reserved
  const over = sum > limit + 0.004
  const left = Math.max(0, limit - sum)
  const warn = limit * 0.75
  const full = limit * 0.875
  return (
    <div>
      <div
        role="img"
        aria-label={`${nl1(total)} van ${nl1(limit)} gram gebruikt; let op vanaf ${nlShort(warn)} gram, bijna vol vanaf ${nlShort(full)} gram${added > 0 ? `; dit bord ${nl1(added)} gram` : ''}${reserved > 0 ? `; klaargezet ${nl1(reserved)} gram` : ''}`}
        className="relative h-7 overflow-hidden rounded-[6px] border-2 border-ink bg-white"
      >
        <span className="absolute inset-y-0 left-[75%] w-[12.5%] bg-zone-warn" />
        <span className="absolute inset-y-0 left-[87.5%] right-0 bg-zone-full" />
        <span
          className={`absolute inset-y-0 left-0 transition-[width] duration-500 ${total > limit ? 'bg-night' : 'bg-comic-green'} ${
            share > 0 && share < 100 ? 'border-r-2 border-ink' : ''
          }`}
          style={{ width: `${share}%` }}
        />
        {added > 0 && (
          <span
            className="absolute inset-y-0 border-r-2 border-ink transition-[left,width] duration-200"
            style={{
              left: `${share}%`,
              width: `${at(total + added) - share}%`,
              backgroundImage: `repeating-linear-gradient(135deg, ${over ? '#1D243B 0 6px, #5B6690 6px 12px' : '#2ECC71 0 6px, #A5EBC2 6px 12px'})`,
            }}
          />
        )}
        {reserved > 0 && (
          <span
            className="absolute inset-y-0 border-r-2 border-ink bg-blue-soft transition-[left,width] duration-200"
            style={{
              left: `${at(total + added)}%`,
              width: `${at(sum) - at(total + added)}%`,
              backgroundImage: 'radial-gradient(#0077B6 1.6px, transparent 1.8px)',
              backgroundSize: '8px 8px',
            }}
          />
        )}
        <span className={`absolute inset-y-0 left-[75%] border-l-2 border-dashed ${total > limit ? 'border-white' : 'border-ink'}`} />
        <span className={`absolute inset-y-0 left-[87.5%] border-l-2 border-dashed ${total > limit ? 'border-white' : 'border-ink'}`} />
      </div>
      <div className="relative mt-0.5 h-4 text-xs font-black leading-4">
        <span className="font-extrabold text-muted">
          {over
            ? `${nl1(sum - limit)} g erboven`
            : `Nog ${nl1(left)} g over`}
          <span className="hidden min-[430px]:inline"> (≈ {gramsToPhe(over ? sum - limit : left)} mg Phe)</span>
        </span>
        <span className="absolute left-[75%] -translate-x-1/2">{nlShort(warn)} g</span>
        <span className="absolute left-[87.5%] -translate-x-1/2">{nlShort(full)} g</span>
        <span className="absolute right-0">{nlShort(limit)} g</span>
      </div>
    </div>
  )
}
