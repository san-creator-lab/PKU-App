import { ComicCheck } from '@/components/ComicIcons'
import { Segments } from '@/components/hq/kit'
import type { DayPlan } from '@/hooks/useDayPlan'
import type { FoodEntry, MealType } from '@/lib/backend'
import { addDays, formatShortNL } from '@/lib/dates'
import { planFuel } from '@/lib/dayPlan'
import { nl2 } from '@/lib/format'
import { MEAL_ORDER, MEAL_SHORT } from '@/lib/i18n'
import { parseEntryName } from '@/lib/plate'

/** How far back and ahead a parent can write: the store holds 60 days. */
const BACK = 58
const AHEAD = 14

/** Which day, which moment, and at one glance what is there already. */
export function DayBoard({
  date,
  today,
  onDate,
  meal,
  onMeal,
  entries,
  plan,
}: {
  date: string
  today: string
  onDate: (date: string) => void
  meal: MealType
  onMeal: (meal: MealType) => void
  entries: readonly FoodEntry[]
  plan: DayPlan
}) {
  const near = [
    { value: addDays(today, -1), label: 'Gisteren' },
    { value: today, label: 'Vandaag' },
    { value: addDays(today, 1), label: 'Morgen' },
  ]
  const other = !near.some((d) => d.value === date)
  return (
    <section aria-label="Dag en eetmoment" className="flex flex-col gap-2.5">
      <div className="flex items-stretch gap-2.5">
        <Segments label="Dag" options={near} value={date} onChange={onDate} className="flex-1 bg-white min-[600px]:max-w-[330px]" />
        {/* The field lies over the button, so a tap opens the date picker of the device itself. */}
        <label
          className={`relative flex min-h-[52px] min-w-[52px] shrink-0 items-center justify-center gap-2 rounded-[8px] border-2 border-ink px-3 text-[13px] font-black focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-comic-blue ${
            other ? 'bg-ink text-white' : 'bg-white'
          }`}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="h-[22px] w-[22px] shrink-0" aria-hidden="true">
            <path d="M5 6h14v14H5zM5 11h14M9 3v5M15 3v5" />
          </svg>
          <span className={other ? 'whitespace-nowrap' : 'hidden whitespace-nowrap min-[600px]:inline'} aria-hidden="true">
            {other ? formatShortNL(date) : 'Andere dag'}
          </span>
          <input
            type="date"
            aria-label="Andere dag"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            value={date}
            min={addDays(today, -BACK)}
            max={addDays(today, AHEAD)}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker()
              } catch {
                // Older Safari opens it by itself.
              }
            }}
            onChange={(e) => {
              const picked = e.target.value
              if (picked >= addDays(today, -BACK) && picked <= addDays(today, AHEAD)) onDate(picked)
            }}
          />
        </label>
      </div>
      <div role="group" aria-label="Eetmoment" className="grid grid-cols-2 gap-2 min-[600px]:grid-cols-4">
        {MEAL_ORDER.map((m) => {
          const rows = entries.filter((e) => e.meal_type === m)
          const waiting = plan.open[m]
          const active = m === meal
          const names = rows.length > 0 ? rows.map((e) => parseEntryName(e.food_name).name) : (waiting?.items.map((i) => i.name) ?? [])
          const fuel = rows.length > 0 ? rows.reduce((sum, e) => sum + Number(e.protein_grams), 0) : planFuel(waiting)
          const state = rows.length > 0 ? 'gelogd' : waiting ? 'klaargezet' : 'leeg'
          return (
            <button
              key={m}
              type="button"
              aria-pressed={active}
              aria-label={`${MEAL_SHORT[m]}, ${state}${names.length > 0 ? `, ${nl2(fuel)} gram` : ''}`}
              onClick={() => onMeal(m)}
              className={`flex min-h-[84px] flex-col justify-between gap-0.5 rounded-[10px] border-2 border-ink p-2.5 text-left transition active:translate-y-px ${
                active ? 'bg-comic-yellow shadow-[3px_3px_0_#141414]' : state === 'klaargezet' ? 'bg-blue-soft' : 'bg-white'
              }`}
            >
              <span className="flex w-full items-center justify-between gap-1 text-[13px] font-black leading-4">
                {MEAL_SHORT[m]}
                {state === 'gelogd' && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-ink bg-comic-green">
                    <ComicCheck className="h-2.5 w-2.5" />
                  </span>
                )}
                {state === 'klaargezet' && (
                  <span className="rounded-[5px] border-2 border-ink bg-white px-1 text-[11px] font-black leading-4">Klaar</span>
                )}
              </span>
              <span className="font-comic text-2xl font-extrabold leading-none tabular-nums">
                {state === 'leeg' ? <span className="text-muted">–</span> : <>{nl2(fuel)} g</>}
              </span>
              <span className={`line-clamp-1 text-xs font-bold leading-4 ${active ? 'text-ink' : 'text-muted'}`}>
                {names.length > 0 ? names.join(', ') : 'Nog leeg'}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
