import type { Profile } from './backend/types'
import { cleanItems, readItems } from './dayPlan'
import type { PlateItem } from './plate'

/**
 * Meals the family has given a name, such as "Pastadag". The products stay
 * separate, so the diary and the dietitian still see the parts. Like a laid
 * out meal they live on the profile of whoever saved them; under the same name
 * the newest one wins, and an empty one takes it off the list.
 */
export interface TeamMeal {
  name: string
  items: PlateItem[]
  at: string
}

const MAX = 24
const NAME_MAX = 40

const idOf = (name: string) => name.trim().toLowerCase()

/** Safe read of the stored jsonb. */
export function readMeals(raw: unknown): TeamMeal[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((r: Partial<TeamMeal> | null) =>
    r && typeof r.name === 'string' && r.name.trim() && typeof r.at === 'string' && Array.isArray(r.items)
      ? [{ name: r.name.trim().slice(0, NAME_MAX), at: r.at, items: readItems(r.items) }]
      : [],
  )
}

export function writeMeal(book: readonly TeamMeal[], name: string, items: readonly PlateItem[], at: string): TeamMeal[] {
  const clean = name.trim().slice(0, NAME_MAX)
  return [{ name: clean, at, items: cleanItems(items) }, ...book.filter((m) => idOf(m.name) !== idOf(clean))].slice(0, MAX)
}

/** Everything the family has saved, by name. */
export function teamMeals(profiles: readonly Profile[]): TeamMeal[] {
  const newest = new Map<string, TeamMeal>()
  for (const profile of profiles) {
    for (const meal of readMeals((profile.gear as { meals?: unknown } | null)?.meals)) {
      const known = newest.get(idOf(meal.name))
      if (!known || meal.at > known.at) newest.set(idOf(meal.name), meal)
    }
  }
  return [...newest.values()].filter((m) => m.items.length > 0).sort((a, b) => a.name.localeCompare(b.name, 'nl'))
}
