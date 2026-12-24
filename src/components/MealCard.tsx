import { LogRow, type FixView } from '@/components/plate/FixSheet'
import type { FoodEntry, MealType, Profile } from '@/lib/backend'
import { logTime } from '@/lib/dates'
import { nl1 } from '@/lib/format'
import { MEAL_SHORT } from '@/lib/i18n'
import { byTime } from '@/lib/plate'

/** Everything logged at one moment today, in the phone drawer. Tap a line to correct it. */
export function MealCard({
  meal,
  entries,
  profiles,
  onFix,
}: {
  meal: MealType
  entries: readonly FoodEntry[]
  profiles: readonly Profile[]
  onFix: (view: FixView) => void
}) {
  const rows = entries.filter((e) => e.meal_type === meal).sort(byTime)
  if (rows.length === 0) return null
  const helper = (e: FoodEntry) => {
    const by = profiles.find((p) => p.id === e.logged_by)
    return by?.role === 'sidekick' ? `door ${by.display_name.replace(/ \(.*\)$/, '')}` : null
  }
  return (
    <section aria-label={MEAL_SHORT[meal]} className="py-2">
      <h3 className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="log-label">{MEAL_SHORT[meal]}</span>
        <span className="font-comic text-xl font-extrabold leading-none tabular-nums text-ink">
          {nl1(rows.reduce((sum, e) => sum + Number(e.protein_grams), 0))}
        </span>
      </h3>
      <ul className="flex flex-col gap-1.5">
        {rows.map((entry) => (
          <li key={entry.id}>
            <LogRow
              entry={entry}
              note={[logTime(entry), helper(entry)].filter(Boolean).join(' · ')}
              onPick={() => onFix({ kind: 'entry', entry })}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
