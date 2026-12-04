import { motion } from 'framer-motion'
import type { FoodEntry, Profile } from '@/lib/backend'
import { formatTimeNL } from '@/lib/dates'
import { MEAL_EMOJI, MEAL_LABELS, t } from '@/lib/i18n'

interface Props {
  entry: FoodEntry
  profiles: Profile[]
  onClick?: () => void
}

/** Comic-panel meal card for the horizontal timeline. */
export function MealCard({ entry, profiles, onClick }: Props) {
  const logger = profiles.find((p) => p.id === entry.logged_by)
  const bySidekick = logger?.role === 'sidekick'

  return (
    <motion.button
      type="button"
      onClick={onClick}
      className="comic-panel relative w-40 shrink-0 snap-start p-3 text-left"
      initial={{ opacity: 0, y: 20, rotate: -1 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      whileTap={{ scale: 0.96 }}
    >
      <div className="flex items-start justify-between">
        <span className="text-3xl" aria-hidden="true">
          {MEAL_EMOJI[entry.meal_type]}
        </span>
        <span className="rounded border-2 border-ink bg-comic-yellow px-1.5 py-0.5 font-display text-xs font-black text-ink">
          +{Number(entry.protein_grams).toFixed(1).replace('.', ',')}
        </span>
      </div>
      <div className="mt-2 line-clamp-2 min-h-[2.5rem] font-display text-sm font-black leading-tight text-ink">
        {entry.food_name || t(MEAL_LABELS[entry.meal_type])}
      </div>
      <div className="mt-1 flex items-center gap-1 text-xs font-semibold text-stone-500">
        <span>{formatTimeNL(entry.created_at)}</span>
        {entry.source === 'scan' && <span aria-label="gescand">📸</span>}
        {bySidekick && (
          <span className="ml-auto rounded border border-ink bg-paper px-1.5 py-0.5 text-[10px] font-bold text-ink">
            {logger?.display_name}
          </span>
        )}
      </div>
    </motion.button>
  )
}
