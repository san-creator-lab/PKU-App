import type { FoodEntry, MealType } from './backend/types'
import { addDays } from './dates'
import { byTime, entryToRepeat, parseEntryName, plateFuel, type Amount, type PlateFood, type PlateItem } from './plate'

/**
 * What this child usually eats, learned from the diary itself. With PKU the
 * menu is small and repeats a lot, so the usual breakfast should be one tap.
 */

export interface Habit {
  food: PlateFood
  /** The amount of last time. */
  amount: Amount
  count: number
  /** Rises with how often, how recent and how fitting for this moment. */
  score: number
}

export interface UsualPlate {
  id: string
  /** "Gisteren", "Maandag" or "Vaak". */
  label: string
  items: PlateItem[]
  fuel: number
  count: number
}

const DAY_MS = 86_400_000
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY_MS)

/** Halves in value every ten days. */
const freshness = (date: string, today: string) => 0.5 ** (Math.max(0, daysBetween(date, today)) / 10)

const keyOf = (name: string) => name.trim().toLowerCase()

type Row = Pick<FoodEntry, 'id' | 'client_id' | 'food_name' | 'protein_grams' | 'source' | 'meal_type' | 'date' | 'created_at'>

/** Products by how likely they are at this moment, most likely first. */
export function usualFoods(
  entries: readonly Row[],
  meal: MealType,
  today: string,
  find: (name: string) => PlateFood | undefined,
): Habit[] {
  const seen = new Map<string, Habit & { last: string }>()
  for (const e of entries) {
    if (!e.food_name.trim()) continue
    const { name } = parseEntryName(e.food_name)
    const gain = freshness(e.date, today) * (e.meal_type === meal ? 3 : 1)
    const known = seen.get(keyOf(name))
    if (known) {
      known.count += 1
      known.score += gain
      if (e.created_at >= known.last) {
        const item = entryToRepeat(e, find)
        known.food = strip(item)
        known.amount = item.amount
        known.last = e.created_at
      }
    } else {
      const item = entryToRepeat(e, find)
      seen.set(keyOf(name), { food: strip(item), amount: item.amount, count: 1, score: gain, last: e.created_at })
    }
  }
  return [...seen.values()]
    .sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name))
    .map(({ food, amount, count, score }) => ({ food, amount, count, score }))
}

function strip(item: PlateItem): PlateFood {
  const { name, per100, perServing, serving, category, emoji, source } = item
  return { name, per100, perServing, serving, category, emoji, source }
}

function dayLabel(date: string, today: string): string {
  if (date === today) return 'Eerder vandaag'
  if (date === addDays(today, -1)) return 'Gisteren'
  const day = new Date(`${date}T12:00:00`).toLocaleDateString('nl-NL', { weekday: 'long' })
  return daysBetween(date, today) < 7 ? day[0].toUpperCase() + day.slice(1) : 'Een tijdje terug'
}

/** Complete moments to repeat: the last one first, then what comes back most. */
export function usualPlates(
  entries: readonly Row[],
  meal: MealType,
  today: string,
  find: (name: string) => PlateFood | undefined,
  max = 3,
): UsualPlate[] {
  const byDate = new Map<string, Row[]>()
  for (const e of entries) {
    if (e.meal_type !== meal || e.date >= today || !e.food_name.trim()) continue
    byDate.set(e.date, [...(byDate.get(e.date) ?? []), e])
  }
  const plates = new Map<string, { rows: Row[]; date: string; count: number; score: number }>()
  for (const [date, rows] of [...byDate].sort(([a], [b]) => b.localeCompare(a))) {
    const signature = rows.map((r) => keyOf(r.food_name)).sort().join('|')
    const known = plates.get(signature)
    if (known) {
      known.count += 1
      known.score += freshness(date, today)
    } else {
      plates.set(signature, { rows: [...rows].sort(byTime), date, count: 1, score: freshness(date, today) })
    }
  }
  const all = [...plates.entries()]
  if (all.length === 0) return []
  const [latest, ...rest] = all // newest date first by construction
  return [latest, ...rest.sort(([, a], [, b]) => b.score - a.score)].slice(0, max).map(([id, p], i) => {
    const items = p.rows.map((r) => entryToRepeat(r, find))
    return {
      id,
      label: i > 0 && p.count > 1 ? `${p.count}× gegeten` : dayLabel(p.date, today),
      items,
      fuel: plateFuel(items),
      count: p.count,
    }
  })
}
