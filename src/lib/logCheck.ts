import type { FoodEntry, MealType } from './backend/types'
import { addDays } from './dates'
import { foodGlyph, type FoodGlyph } from './foodGlyph'
import { itemFuel, parseEntryName, plateKey, type PlateItem } from './plate'

/**
 * Catches the slips that matter in a diary that a dietitian relies on: a
 * comma in the wrong place, the same thing twice, ordinary bread where it is
 * always low-protein bread. Questions only, never a refusal.
 */

const keyOf = (foodName: string) => parseEntryName(foodName).name.toLowerCase()

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

// -- before logging (child and parent) --------------------------------------

export type Doubt = 'weight' | 'label' | 'much' | 'again'

/** Label values above this are rare; most often the comma was forgotten. */
export const LABEL_DOUBT = 30

export function doubtAbout(
  item: PlateItem,
  ctx: { today: readonly FoodEntry[]; meal: MealType; history: readonly FoodEntry[]; limit: number },
): Doubt | null {
  const fuel = itemFuel(item)
  if (item.source === 'manual' && item.per100 > LABEL_DOUBT) return 'label'
  if (item.amount.kind === 'weight') {
    const before = ctx.history
      .map((e) => parseEntryName(e.food_name))
      .filter((p) => p.name.toLowerCase() === item.name.toLowerCase() && p.amount.kind === 'weight')
      .map((p) => (p.amount.kind === 'weight' ? p.amount.grams : 0))
    const usual = before.length >= 2 ? median(before) : null
    if (item.amount.grams >= 700 || (usual !== null && item.amount.grams > 120 && item.amount.grams >= usual * 4)) return 'weight'
  }
  if (fuel > ctx.limit * 0.75) return 'much'
  if (ctx.today.some((e) => e.meal_type === ctx.meal && keyOf(e.food_name) === item.name.toLowerCase())) return 'again'
  return null
}

// -- afterwards (parent) ------------------------------------------------------

export type ReviewReason = 'double' | 'amount' | 'nameless' | 'big' | 'other'

export interface ReviewItem {
  entry: FoodEntry
  reason: ReviewReason
  /** What it is compared with: the usual product or the usual fuel. */
  usual?: string
}

const STAPLES: ReadonlySet<FoodGlyph> = new Set<FoodGlyph>(['bread', 'pasta', 'bowl', 'cookie', 'carton', 'cheese', 'pancake', 'baguette'])

/**
 * Logs of the last days that deserve a second look. One reason per log, the
 * most telling one first. Logs that a parent wrote or approved are left out.
 */
export function reviewLogs(input: {
  entries: readonly FoodEntry[]
  heroId: string | null
  limit: number
  today: string
  checked: ReadonlySet<string>
  days?: number
}): ReviewItem[] {
  const { entries, heroId, limit, today, checked, days = 3 } = input
  const from = addDays(today, 1 - days)
  const recent = entries
    .filter((e) => e.date >= from && e.date <= today && (heroId === null || e.logged_by === heroId) && !checked.has(e.id))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))

  const fuels = new Map<string, number[]>()
  const products = new Map<FoodGlyph, Map<string, { name: string; count: number; fuel: number }>>()
  for (const e of entries) {
    const { name, amount } = parseEntryName(e.food_name)
    if (!name) continue
    const fuel = Number(e.protein_grams)
    fuels.set(name.toLowerCase(), [...(fuels.get(name.toLowerCase()) ?? []), fuel])
    const glyph = foodGlyph(name)
    if (!STAPLES.has(glyph)) continue
    const group = products.get(glyph) ?? new Map<string, { name: string; count: number; fuel: number }>()
    const per = amount.kind === 'portion' ? fuel / amount.qty : fuel
    const known = group.get(name.toLowerCase())
    group.set(name.toLowerCase(), { name, count: (known?.count ?? 0) + 1, fuel: known ? Math.max(known.fuel, per) : per })
    products.set(glyph, group)
  }

  const found: ReviewItem[] = []
  for (const entry of recent) {
    const { name, amount } = parseEntryName(entry.food_name)
    const key = name.toLowerCase()
    const fuel = Number(entry.protein_grams)

    const twin = recent.find(
      (o) =>
        o !== entry &&
        o.date === entry.date &&
        o.meal_type === entry.meal_type &&
        plateKey(o) !== plateKey(entry) &&
        keyOf(o.food_name) === key &&
        o.created_at < entry.created_at &&
        Date.parse(entry.created_at) - Date.parse(o.created_at) < 45 * 60_000,
    )
    if (twin && key) {
      found.push({ entry, reason: 'double' })
      continue
    }

    const group = products.get(foodGlyph(name))
    if (group && key) {
      const usual = [...group.values()].sort((a, b) => b.count - a.count)[0]
      const own = group.get(key)
      const per = amount.kind === 'portion' ? fuel / amount.qty : fuel
      if (own && usual.name.toLowerCase() !== key && usual.count >= 3 && usual.count >= own.count * 2 && per >= 1 && per >= usual.fuel * 4) {
        found.push({ entry, reason: 'other', usual: usual.name })
        continue
      }
    }

    const others = [...(fuels.get(key) ?? [])]
    others.splice(others.indexOf(fuel), 1)
    if (others.length >= 3) {
      const usual = median(others)
      if (fuel >= usual * 2.5 && fuel - usual >= 1) {
        found.push({ entry, reason: 'amount', usual: String(usual) })
        continue
      }
    }
    if (fuel >= limit * 0.6) {
      found.push({ entry, reason: 'big' })
      continue
    }
    if (!name && fuel >= 0.5) found.push({ entry, reason: 'nameless' })
  }
  return found
}
