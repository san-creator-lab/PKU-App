import { Link } from 'react-router-dom'
import { ComicBook } from '@/components/ComicIcons'
import { FuelCells, Panel } from '@/components/ui'
import { useDayPlan } from '@/hooks/useDayPlan'
import { zoneFor } from '@/lib/gamification'

export interface FuelPanelProps {
  total: number
  limit: number
}

function fmt(v: number): string {
  return v.toFixed(1).replace('.', ',')
}

/**
 * Tablet Basis fuel meter panel (`reference/basis.html` lines 120–144).
 * Never displays "eiwit" or "gram"; calm, encouraging copy in every zone.
 */
export function FuelPanel({ total, limit }: FuelPanelProps) {
  const plan = useDayPlan()
  const reserved = plan.reserved()
  const safeLimit = Math.max(1, limit)
  const zone = zoneFor(total, safeLimit)
  const remaining = Math.max(0, safeLimit - total)
  const niceLimit = Number.isInteger(safeLimit) ? String(safeLimit) : fmt(safeLimit)

  const zoneCopy =
    zone === 'green'
      ? { text: 'Groene zone: je zit goed!', cls: 'text-green-text' }
      : zone === 'yellow'
        ? { text: 'Let op-zone: kies iets lichts', cls: 'text-muted' }
        : zone === 'red'
          ? { text: 'Bijna vol: kijk even samen', cls: 'text-red-text' }
          : { text: 'Tank vol voor vandaag — morgen nieuwe kracht!', cls: 'text-muted' }

  return (
    <Panel
      mode="hero"
      className="flex min-h-[204px] flex-col px-[22px] py-4"
      aria-label="Brandstof vandaag"
    >
      <div className="flex h-14 items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="comic-heading text-[26px] text-ink">
            Brandstof vandaag
          </h2>
          <p className={`text-[13px] font-extrabold ${zoneCopy.cls}`}>
            {zoneCopy.text}
          </p>
        </div>
        <p className="comic-heading text-[56px] tabular-nums text-ink">
          {fmt(total)}{' '}
          <span className="text-2xl text-muted">van {niceLimit}</span>
        </p>
      </div>

      <div className="mt-3">
        <FuelCells total={total} reserved={reserved} limit={safeLimit} size="lg" framed={false} />
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-3">
        <p className="text-sm font-extrabold text-ink">
          {remaining > 0.05
            ? reserved > 0
              ? `Nog ${fmt(remaining)} over. ${fmt(reserved)} is bewaard voor ${plan.reservedFor()}.`
              : `Nog ${fmt(remaining)} over voor vandaag`
            : 'Morgen weer een frisse start!'}
        </p>
        <Link
          to="/schrift"
          className="-my-2 inline-flex min-h-[48px] items-center px-1 gap-1.5 text-sm font-black text-ink underline"
        >
          <ComicBook className="h-[18px] w-[18px]" />
          <span>Mijn schrift</span>
        </Link>
      </div>
    </Panel>
  )
}
