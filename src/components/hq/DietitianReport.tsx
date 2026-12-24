import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { ComicDocument } from '@/components/ComicIcons'
import { Sheet } from '@/components/Sheet'
import type { FoodEntry } from '@/lib/backend'
import { addDays, formatDateNL, formatShortNL } from '@/lib/dates'
import type { Gear } from '@/lib/economy'
import { nl1 } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import { MEAL_ORDER } from '@/lib/i18n'
import { trendDays, trendStats } from '@/lib/parentInsights'
import { byTime } from '@/lib/plate'
import { HqButton, Segments } from './kit'
import type { TrendRange } from './panels'

const dayCount = (n: number) => `${n} ${n === 1 ? 'dag' : 'dagen'}`

const byMeal = (a: FoodEntry, b: FoodEntry) =>
  MEAL_ORDER.indexOf(a.meal_type) - MEAL_ORDER.indexOf(b.meal_type) || byTime(a, b)

/** Overview for the dietitian: preview in a sheet, print or PDF as a clean page. */
export function DietitianReport({
  open,
  onClose,
  heroName,
  limit,
  entries,
  gear,
  today,
  initialRange,
}: {
  open: boolean
  onClose: () => void
  heroName: string
  limit: number
  entries: FoodEntry[]
  gear: Pick<Gear, 'potionTarget' | 'dailyLog'>
  today: string
  initialRange: TrendRange
}) {
  const [picked, setRange] = useState<TrendRange | null>(null)
  const range = picked ?? initialRange

  const { rows, stats } = useMemo(() => {
    const list = trendDays(entries, limit, today, range)
    return {
      stats: trendStats(list),
      rows: list
        .filter((d) => d.state === 'within' || d.state === 'over')
        .reverse()
        .map((d) => ({
          ...d,
          potions: gear.dailyLog[d.date]?.potions ?? 0,
          items: entries
            .filter((e) => e.date === d.date)
            .sort(byMeal)
            .map((e) => `${e.food_name || 'Zonder naam'} (${nl1(Number(e.protein_grams))} g)`)
            .join(', '),
        })),
    }
  }, [entries, gear, limit, range, today])

  const facts: Array<[string, string]> = [
    ['Dagbudget', `${nl1(limit)} g eiwit (≈ ${gramsToPhe(limit)} mg Phe)`],
    [
      'Gemiddeld per gelogde dag',
      stats.average === null ? 'nog geen volle dag' : `${nl1(stats.average)} g (≈ ${gramsToPhe(stats.average)} mg Phe)`,
    ],
    ['Binnen budget', dayCount(stats.within)],
    ['Boven budget', dayCount(stats.over)],
    ['Niet gelogd', dayCount(stats.none)],
  ]
  const period = `${formatDateNL(addDays(today, 1 - range))} t/m ${formatDateNL(today)}`

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Diëtistenrapport">
        <div className="flex flex-col gap-3.5 pb-4 lg:pb-0">
          <Segments
            label="Periode van het rapport"
            options={[
              { value: 7, label: '7 dagen' },
              { value: 14, label: '14 dagen' },
              { value: 30, label: '30 dagen' },
            ]}
            value={range}
            onChange={setRange}
          />
          <dl className="rounded-[8px] border-2 border-ink bg-paper-calm px-3.5 py-2.5 text-[13px] leading-5">
            {facts.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="font-bold text-muted">{label}</dt>
                <dd className="text-right font-black">{value}</dd>
              </div>
            ))}
          </dl>
          <div tabIndex={0} role="region" aria-label="Dagen in het rapport" className="max-h-[34dvh] overflow-y-auto rounded-[8px] border-2 border-ink">
            {rows.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm font-extrabold text-muted">Nog niets gelogd in deze periode.</p>
            ) : (
              <ul>
                {rows.map((r) => (
                  <li key={r.date} className="border-b-[1.5px] border-line-soft px-3.5 py-2.5 text-[13px] leading-[18px] last:border-0">
                    <p className="flex items-baseline justify-between gap-3 font-black">
                      <span className="first-letter:uppercase">{formatDateNL(r.date)}</span>
                      <span className="shrink-0 tabular-nums">
                        {nl1(r.total)} g · {gramsToPhe(r.total)} mg
                      </span>
                    </p>
                    <p className="font-bold text-muted">{r.items}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="text-xs font-bold leading-4 text-muted">Gerekend met 1 g eiwit ≈ 50 mg fenylalanine (Phe).</p>
          <HqButton tone="yellow" disabled={rows.length === 0} onClick={() => window.print()}>
            <ComicDocument className="h-5 w-5" />
            Print of bewaar als PDF
          </HqButton>
        </div>
      </Sheet>

      {open &&
        createPortal(
          <div className="print-paper font-body text-[11pt] leading-snug text-black" aria-hidden="true">
            <p className="text-[20pt] font-black">Voedingsoverzicht {heroName}</p>
            <p className="mb-4">{period}</p>
            <table className="mb-5">
              <tbody>
                {facts.map(([label, value]) => (
                  <tr key={label}>
                    <th className="pr-6 text-left font-bold">{label}</th>
                    <td>{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="w-full border-collapse text-[9.5pt]">
              <thead>
                <tr className="border-b-2 border-black text-left">
                  <th className="py-1 pr-3">Datum</th>
                  <th className="py-1 pr-3 text-right">Eiwit</th>
                  <th className="py-1 pr-3 text-right">Phe</th>
                  {gear.potionTarget > 0 && <th className="py-1 pr-3 text-right">Aminozuren</th>}
                  <th className="py-1">Gegeten</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.date} className="border-b border-black/30 align-top">
                    <td className="whitespace-nowrap py-1 pr-3">{formatShortNL(r.date)}</td>
                    <td className="whitespace-nowrap py-1 pr-3 text-right font-bold">{nl1(r.total)} g</td>
                    <td className="whitespace-nowrap py-1 pr-3 text-right">{gramsToPhe(r.total)} mg</td>
                    {gear.potionTarget > 0 && (
                      <td className="whitespace-nowrap py-1 pr-3 text-right">
                        {r.potions} van {gear.potionTarget}
                      </td>
                    )}
                    <td className="py-1">{r.items}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-4 text-[9pt]">
              Bijgehouden door het gezin in Hero Fuel. Gerekend met 1 g eiwit ≈ 50 mg fenylalanine (Phe).
              {rows.some((r) => r.isToday) && ' De laatste dag loopt nog en telt niet mee in het gemiddelde.'}
            </p>
          </div>,
          document.body,
        )}
    </>
  )
}
