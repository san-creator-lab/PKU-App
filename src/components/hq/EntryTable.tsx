import { ComicPencil } from '@/components/ComicIcons'
import type { FoodEntry } from '@/lib/backend'
import { logTime } from '@/lib/dates'
import { nl2 } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import { MEAL_SHORT } from '@/lib/i18n'

const HEAD = 'border-b-2 border-ink px-1.5 text-left text-[11px] font-black uppercase tracking-[0.05em] text-muted'
const CELL = 'border-b-[1.5px] border-line-soft px-1.5'

/**
 * Logs of one day as a real table. On phones the moment and the person move
 * under the food and Phe under the protein, so names keep their room.
 */
export function EntryTable({
  entries,
  nameOf,
  onEdit,
  caption,
  totalLabel = 'Totaal',
  narrow = false,
}: {
  entries: FoodEntry[]
  nameOf: (profileId: string | null) => string
  onEdit: (entry: FoodEntry) => void
  caption: string
  totalLabel?: string
  /** Always use the phone layout, for dialogs. */
  narrow?: boolean
}) {
  const wide = narrow ? 'hidden' : 'hidden sm:table-cell'
  /** Second line of a cell, for what has no column of its own on a phone. */
  const under = `block text-xs leading-4 ${narrow ? '' : 'sm:hidden'}`
  const total = Math.round(entries.reduce((sum, e) => sum + Number(e.protein_grams), 0) * 100) / 100
  return (
    <table className="w-full text-[13px] leading-[18px]">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="h-[30px]">
          <th scope="col" className={`${HEAD} w-[50px] !pl-0`}>Tijd</th>
          <th scope="col" className={`${HEAD} ${wide} w-[86px]`}>Moment</th>
          <th scope="col" className={HEAD}>Wat</th>
          <th scope="col" className={`${HEAD} ${wide} w-[68px]`}>Door</th>
          <th scope="col" className={`${HEAD} w-[58px] !text-right`}>Eiwit</th>
          <th scope="col" className={`${HEAD} ${wide} w-[62px] !text-right`}>Phe</th>
          <th scope="col" className={`${HEAD} w-12 !px-0`}>
            <span className="sr-only">Bewerken</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {entries.map((e, i) => {
          const grams = Number(e.protein_grams)
          const cell = i === entries.length - 1 ? 'px-1.5' : CELL
          const time = logTime(e)
          return (
            <tr key={e.id} className="h-12">
              <td className={`${cell} !pl-0 font-extrabold tabular-nums text-muted`}>
                {time ?? <span title="Later ingevuld">later</span>}
              </td>
              <td className={`${cell} ${wide} font-extrabold`}>{MEAL_SHORT[e.meal_type]}</td>
              <th scope="row" className={`${cell} text-left font-black`}>
                <span className="block break-words">{e.food_name || 'Zonder naam'}</span>
                <span className={`${under} font-bold text-muted`}>
                  {MEAL_SHORT[e.meal_type]} · {nameOf(e.logged_by)}
                </span>
              </th>
              <td className={`${cell} ${wide} max-w-[68px] truncate font-extrabold`}>{nameOf(e.logged_by)}</td>
              <td className={`${cell} whitespace-nowrap text-right font-black tabular-nums`}>
                {nl2(grams)} g<span className={`${under} font-bold text-muted`}>{gramsToPhe(grams)} mg</span>
              </td>
              <td className={`${cell} ${wide} whitespace-nowrap text-right font-extrabold tabular-nums text-muted`}>
                {gramsToPhe(grams)} mg
              </td>
              <td className={`${cell} !px-0 text-right`}>
                <button
                  type="button"
                  aria-label={`Bewerk ${e.food_name || 'invoer'}`}
                  onClick={() => onEdit(e)}
                  className="inline-flex h-12 w-12 items-center justify-center rounded-[8px] text-ink active:bg-paper-warm"
                >
                  <ComicPencil className="h-[18px] w-[18px]" />
                </button>
              </td>
            </tr>
          )
        })}
      </tbody>
      <tfoot>
        <tr className="h-10">
          <td className="border-t-2 border-ink" />
          <td className={`border-t-2 border-ink ${wide}`} />
          <th scope="row" className="border-t-2 border-ink px-1.5 text-left font-black">{totalLabel}</th>
          <td className={`border-t-2 border-ink ${wide}`} />
          <td className="whitespace-nowrap border-t-2 border-ink px-1.5 text-right font-black tabular-nums">
            {nl2(total)} g<span className={`${under} font-extrabold`}>{gramsToPhe(total)} mg</span>
          </td>
          <td className={`${wide} whitespace-nowrap border-t-2 border-ink px-1.5 text-right font-black tabular-nums`}>{gramsToPhe(total)} mg</td>
          <td className="border-t-2 border-ink" />
        </tr>
      </tfoot>
    </table>
  )
}
