import { ComicCheck } from '@/components/ComicIcons'
import type { MealType } from '@/lib/backend'
import { MEAL_ORDER, MEAL_SHORT } from '@/lib/i18n'

/** "Welke missie?": stamped moments show a check but stay available for seconds. */
export function MissionPicker({
  value,
  stamped,
  onChange,
  className = '',
}: {
  value: MealType
  stamped: ReadonlySet<MealType>
  onChange: (meal: MealType) => void
  className?: string
}) {
  return (
    <div role="group" aria-label="Welke missie?" className={className}>
      <p className="log-label" aria-hidden="true">
        Welke missie?
      </p>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        {MEAL_ORDER.map((meal) => {
          const active = value === meal
          const done = stamped.has(meal)
          return (
            <button
              key={meal}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(meal)}
              className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-[8px] px-2 text-sm font-black transition active:translate-y-[1px] ${
                active
                  ? 'border-[3px] border-ink bg-comic-yellow text-ink shadow-[3px_3px_0_#141414]'
                  : done
                    ? 'border-[2.5px] border-locked bg-white text-muted'
                    : 'border-[2.5px] border-ink bg-white text-ink'
              }`}
            >
              {done && <ComicCheck className="h-4 w-4 shrink-0" />}
              {MEAL_SHORT[meal]}
              {done && <span className="sr-only"> (al gestempeld)</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
