import { FoodIcon } from '@/components/FoodIcon'
import type { FoodEntry, Profile } from '@/lib/backend'
import { logTime } from '@/lib/dates'
import { nl1 } from '@/lib/format'
import { MEAL_LABELS, t } from '@/lib/i18n'

/** One log of today in the phone drawer. */
export function MealCard({ entry, profiles }: { entry: FoodEntry; profiles: Profile[] }) {
  const logger = profiles.find((p) => p.id === entry.logged_by)
  const sub = [t(MEAL_LABELS[entry.meal_type]), logTime(entry), logger?.role === 'sidekick' ? `door ${logger.display_name}` : null]
  return (
    <li className="flex min-h-[60px] items-center gap-3 border-b-2 border-line-soft py-1.5 last:border-0">
      <FoodIcon name={entry.food_name ?? ''} />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-black leading-5 text-ink">
          {entry.food_name || t(MEAL_LABELS[entry.meal_type])}
        </span>
        <span className="block text-xs font-bold leading-4 text-muted">{sub.filter(Boolean).join(' · ')}</span>
      </span>
      <span className="shrink-0 font-comic text-2xl font-extrabold leading-none text-ink">{nl1(Number(entry.protein_grams))}</span>
    </li>
  )
}
