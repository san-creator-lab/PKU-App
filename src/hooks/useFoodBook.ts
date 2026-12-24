import { useMemo } from 'react'
import { useAppStore } from '@/hooks/useAppStore'
import type { MealType } from '@/lib/backend'
import { todayISO } from '@/lib/dates'
import { searchFoods } from '@/lib/foodSearch'
import { usualFoods, usualPlates, type Habit, type UsualPlate } from '@/lib/habits'
import { looksLikeMeal, readMeal, type ReadItem } from '@/lib/mealText'
import { asPlateFood, type Amount, type PlateFood } from '@/lib/plate'

export interface FoodBook {
  /** Own foods first, then the handbook; a family version replaces the original. */
  library: PlateFood[]
  find: (name: string) => PlateFood | undefined
  /** What this child usually has at this moment. */
  usual: Habit[]
  plates: UsualPlate[]
  /** The amount of last time, for a product that was logged before. */
  lastAmount: (name: string) => Amount | undefined
  search: (query: string, max?: number) => PlateFood[]
  /** Reads a sentence; null when it is just a word to search for. */
  read: (text: string) => ReadItem[] | null
}

/** Everything the family can log, ordered by what this child really eats. */
export function useFoodBook(meal: MealType): FoodBook {
  const foods = useAppStore((s) => s.foods)
  const customFoods = useAppStore((s) => s.customFoods)
  const entries = useAppStore((s) => s.entries)
  const today = todayISO()

  const { library, find } = useMemo(() => {
    const own = new Set(customFoods.map((f) => f.name.toLowerCase()))
    const list: PlateFood[] = [
      ...customFoods.map(asPlateFood),
      ...foods.filter((f) => !own.has(f.name.toLowerCase())).map(asPlateFood),
    ]
    const byName = new Map(list.map((f) => [f.name.toLowerCase(), f]))
    return { library: list, find: (name: string) => byName.get(name.trim().toLowerCase()) }
  }, [foods, customFoods])

  return useMemo(() => {
    const usual = usualFoods(entries, meal, today, find)
    const best = Math.max(1, ...usual.map((h) => h.score))
    const habit = new Map(usual.map((h) => [h.food.name.toLowerCase(), h]))
    /** 0 is never eaten, 1 is the daily bread. */
    const weight = (f: PlateFood) => {
      const known = habit.get(f.name.toLowerCase())
      const star = f.source === 'favorite' ? 0.3 : 0
      return known ? Math.min(1, 0.35 + 0.65 * (known.score / best) + star) : star
    }
    // Food that was logged under a name of its own can be found again too.
    const everything = [...library, ...usual.map((h) => h.food).filter((f) => !find(f.name))]
    return {
      library,
      find,
      usual,
      plates: usualPlates(entries, meal, today, find),
      lastAmount: (name) => habit.get(name.trim().toLowerCase())?.amount,
      search: (query, max = 30) => searchFoods(everything, query, max, (f) => weight(f) * 1.4).map((h) => h.food),
      read: (text) => {
        const items = readMeal(text, { library: everything, usual: weight })
        return looksLikeMeal(text, items) ? items : null
      },
    }
  }, [entries, meal, today, library, find])
}
