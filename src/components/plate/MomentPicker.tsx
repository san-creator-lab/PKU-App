import { ComicCheck } from '@/components/ComicIcons'
import type { MealType } from '@/lib/backend'
import { MEAL_ORDER, MEAL_SHORT } from '@/lib/i18n'
import { buzz } from '@/lib/haptics'

/** For which moment? Stamped moments show a check and stay open for more. */
export function MomentPicker({
  value,
  stamped,
  onChange,
  compact = false,
}: {
  value: MealType
  stamped: ReadonlySet<MealType>
  onChange: (meal: MealType) => void
  /** For the narrow panel. */
  compact?: boolean
}) {
  return (
    <div role="group" aria-label="Voor welk eetmoment?" className={`grid grid-cols-4 gap-1.5 ${compact ? '' : 'lg:gap-2.5'}`}>
      {MEAL_ORDER.map((meal) => {
        const active = value === meal
        const done = stamped.has(meal)
        return (
          <button
            key={meal}
            type="button"
            aria-pressed={active}
            onClick={() => {
              buzz(8)
              onChange(meal)
            }}
            className={`relative flex min-h-[52px] items-center justify-center rounded-[10px] border-[3px] border-ink px-0.5 font-black tracking-tight text-ink transition active:translate-y-[1px] ${
              compact ? 'text-xs' : 'text-[13px] min-[420px]:text-sm lg:text-base'
            } ${active ? 'bg-comic-yellow shadow-[3px_3px_0_#141414]' : 'bg-white'}`}
          >
            {MEAL_SHORT[meal]}
            {done && (
              <span className="absolute -right-1.5 -top-2 flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 border-ink bg-comic-green">
                <ComicCheck className="h-3 w-3" />
                <span className="sr-only">al gestempeld</span>
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
