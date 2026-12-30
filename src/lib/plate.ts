import type { CustomFood, EntrySource, Food, FoodEntry, MealType, NewFoodEntry } from './backend/types'
import { formerFoodValues } from './data/formerFoodValues'
import { addDays } from './dates'

/**
 * The plate: everything eaten at one moment, logged in one go. Every product
 * stays its own row in the diary (the dietitian needs the parts), and the rows
 * of one plate are recognised by their shared `client_id` prefix.
 */

export type Amount = { kind: 'portion'; qty: number } | { kind: 'weight'; grams: number }

/** A product as the handbook, a scan or a search result knows it. */
export interface PlateFood {
  name: string
  /** Other names in the national food table, only to find it by. */
  aliases?: string[]
  /** Fuel per 100 g; 0 with a filled portion value means "unknown, cannot be weighed". */
  per100: number
  perServing: number
  serving: string
  category?: string | null
  emoji?: string | null
  source: EntrySource
}

/** Handbook row or the family's own product, as something for on a plate. */
export function asPlateFood(row: Food | CustomFood): PlateFood {
  return {
    name: row.name,
    per100: Number(row.protein_per_100g),
    perServing: Number(row.protein_per_serving),
    serving: row.serving_description,
    category: row.category,
    emoji: row.emoji,
    source: 'is_favorite' in row && row.is_favorite ? 'favorite' : 'library',
  }
}

export interface PlateItem extends PlateFood {
  key: string
  amount: Amount
  photo?: string | null
}

export const PLATE_MAX = 16
export const QTY_LIMIT = 20
export const GRAMS_LIMIT = 2000
/** `food_name` is a varchar(120): a longer name would be refused by the server. */
const NAME_MAX = 120

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

export function fuelOf(food: Pick<PlateFood, 'per100' | 'perServing'>, amount: Amount): number {
  return round2(amount.kind === 'weight' ? (food.per100 * amount.grams) / 100 : food.perServing * amount.qty)
}

export const itemFuel = (item: PlateItem): number => fuelOf(item, item.amount)

export const plateFuel = (items: readonly PlateItem[]): number =>
  round2(items.reduce((sum, item) => sum + itemFuel(item), 0))

/** Weighing needs a value per 100 g. A product without any fuel can always be weighed. */
export const canWeigh = (food: Pick<PlateFood, 'per100' | 'perServing'>): boolean =>
  food.per100 > 0 || food.perServing === 0

/** Grams in a serving text: "1 appel (150 g)" gives 150. */
export function servingGrams(serving: string): number | null {
  const m = /(\d+(?:[.,]\d+)?)\s*(?:g|gram|ml)\b/i.exec(serving)
  return m ? Number(m[1].replace(',', '.')) : null
}

/** A value per 100 g is not a portion: such a product has to be weighed. */
export const onlyByWeight = (food: Pick<PlateFood, 'per100' | 'serving'>): boolean =>
  food.per100 > 0 && /^(per )?100 (g|gram|ml)\b/i.test(food.serving.trim())

export function defaultAmount(food: Pick<PlateFood, 'per100' | 'serving'>): Amount {
  return onlyByWeight(food) ? { kind: 'weight', grams: 100 } : { kind: 'portion', qty: 1 }
}

let counter = 0
export function toItem(food: PlateFood, amount: Amount = defaultAmount(food)): PlateItem {
  const plain = { ...food }
  delete plain.aliases // only there to find it by
  return { ...plain, amount, key: `${Date.now().toString(36)}-${(counter++).toString(36)}` }
}

// -- amounts in words ------------------------------------------------------

const FRACTION: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' }

/** 1.5 gives "1½", 0.3 gives "0,3". */
export function qtyText(qty: number): string {
  const whole = Math.floor(qty)
  const rest = FRACTION[String(round2(qty - whole))]
  if (rest) return whole === 0 ? rest : `${whole}${rest}`
  return String(round2(qty)).replace('.', ',')
}

export const gramsText = (grams: number): string => `${String(round2(grams)).replace('.', ',')} g`

/** Short amount for a plate row: "2×" or "120 g". */
export const amountText = (amount: Amount): string =>
  amount.kind === 'weight' ? gramsText(amount.grams) : `${qtyText(amount.qty)}×`

/** What one step on the plus button means, e.g. "1 snee (30 g)". */
export const servingText = (food: Pick<PlateFood, 'serving'>): string => food.serving.trim() || '1 portie'

/** Full amount for people who want to read it: "2 × 1 snee (30 g)". */
export function amountDetail(item: Pick<PlateItem, 'amount' | 'serving'>): string {
  if (item.amount.kind === 'weight') return `${gramsText(item.amount.grams)} gewogen`
  const serving = servingText(item)
  return item.amount.qty === 1 ? serving : `${qtyText(item.amount.qty)} × ${serving}`
}

export function stepAmount(amount: Amount, dir: 1 | -1): Amount {
  if (amount.kind === 'weight') {
    const g = amount.grams
    const next = dir > 0 ? Math.floor(g / 5) * 5 + 5 : Math.ceil(g / 5) * 5 - 5
    return { kind: 'weight', grams: Math.min(GRAMS_LIMIT, Math.max(5, next)) }
  }
  const q = amount.qty
  const next = dir > 0 ? Math.floor(q * 2) / 2 + 0.5 : Math.ceil(q * 2) / 2 - 0.5
  return { kind: 'portion', qty: Math.min(QTY_LIMIT, Math.max(0.5, next)) }
}

/** Part of what was planned to be eaten: 0.5 of 2 slices is 1 slice. */
export function scaleAmount(amount: Amount, factor: number): Amount {
  return amount.kind === 'weight'
    ? { kind: 'weight', grams: round2(amount.grams * factor) }
    : { kind: 'portion', qty: round2(amount.qty * factor) }
}

// -- names in the diary ----------------------------------------------------

/** "Banaan", "Banaan ×2" or "Banaan (120 g)"; the base is shortened, never the amount. */
export function entryName(name: string, amount: Amount): string {
  const suffix =
    amount.kind === 'weight'
      ? ` (${gramsText(amount.grams)})`
      : amount.qty === 1
        ? ''
        : ` ×${String(round2(amount.qty)).replace('.', ',')}`
  return name.trim().slice(0, NAME_MAX - suffix.length).trimEnd() + suffix
}

/** Splits a diary name back into product and amount; the reverse of `entryName`. */
export function parseEntryName(text: string): { name: string; amount: Amount } {
  const clean = text.trim()
  const weight = /^(.+?) \((\d+(?:,\d+)?) g\)$/.exec(clean)
  if (weight) return { name: weight[1], amount: { kind: 'weight', grams: Number(weight[2].replace(',', '.')) } }
  const times = /^(.+?) ×(\d+(?:,\d+)?)$/.exec(clean)
  if (times) {
    const qty = Number(times[2].replace(',', '.'))
    if (qty > 0) return { name: times[1], amount: { kind: 'portion', qty } }
  }
  return { name: clean, amount: { kind: 'portion', qty: 1 } }
}

/** Turns a diary row back into something that can go on a plate again. */
export function entryToItem(
  entry: Pick<FoodEntry, 'food_name' | 'protein_grams' | 'source'>,
  find: (name: string) => PlateFood | undefined,
): PlateItem {
  const { name, amount } = parseEntryName(entry.food_name)
  const fuel = Number(entry.protein_grams)
  const known = find(name)
  // The handbook value may have been changed since: only trust it when it fits.
  if (known && Math.abs(fuelOf(known, amount) - fuel) <= Math.max(0.06, fuel * 0.04)) return toItem(known, amount)
  return toItem(
    {
      name: name || 'Zonder naam',
      per100: amount.kind === 'weight' && amount.grams > 0 ? (fuel / amount.grams) * 100 : 0,
      perServing: amount.kind === 'weight' ? fuel : fuel / amount.qty,
      serving: '',
      category: known?.category ?? null,
      emoji: known?.emoji ?? null,
      source: entry.source === 'manual' ? 'manual' : 'library',
    },
    amount,
  )
}

/**
 * The same, to eat it again. A library value that was corrected since is no
 * longer copied from the old log; a value somebody filled in themselves is.
 */
export function entryToRepeat(
  entry: Pick<FoodEntry, 'food_name' | 'protein_grams' | 'source'>,
  find: (name: string) => PlateFood | undefined,
): PlateItem {
  const item = entryToItem(entry, find)
  const known = find(item.name)
  if (!known || entry.source === 'manual') return item
  const fuel = Number(entry.protein_grams)
  const outdated = formerFoodValues[item.name.trim().toLowerCase()]?.was.some((w) => Math.abs(fuelOf(w, item.amount) - fuel) < 0.006)
  return outdated ? toItem(known, item.amount) : item
}

/** A stored copy of a product (a laid-out or named meal) with today's library value. */
export function renewed<T extends Pick<PlateFood, 'name' | 'per100' | 'perServing' | 'source'>>(item: T): T {
  const change = item.source === 'library' ? formerFoodValues[item.name.trim().toLowerCase()] : undefined
  const outdated = change?.was.some((w) => w.per100 === item.per100 && w.perServing === item.perServing)
  return change && outdated ? { ...item, ...change.now } : item
}

// -- one plate, several rows -----------------------------------------------

/** All but the last two hex digits of the uuid are shared by one plate. */
const PLATE_PREFIX = 34

export function plateIds(count: number): string[] {
  const root = crypto.randomUUID()
  if (count <= 1) return [root]
  return Array.from({ length: count }, (_, i) => root.slice(0, PLATE_PREFIX) + i.toString(16).padStart(2, '0'))
}

export const plateKey = (e: Pick<FoodEntry, 'id' | 'client_id'>): string => (e.client_id ?? e.id).slice(0, PLATE_PREFIX)

/**
 * One entry per plate. Everything that counts logs (Logstreak, missions,
 * combo) uses this, so a plate with five products still counts as one log.
 */
export function perPlate<T extends Pick<FoodEntry, 'id' | 'client_id' | 'date' | 'meal_type'>>(entries: readonly T[]): T[] {
  const seen = new Set<string>()
  return entries.filter((e) => {
    const key = `${plateKey(e)}|${e.date}|${e.meal_type}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** By time; rows of one plate share their moment, so their own order decides. */
export function byTime(
  a: Pick<FoodEntry, 'created_at' | 'client_id' | 'id'>,
  b: Pick<FoodEntry, 'created_at' | 'client_id' | 'id'>,
): number {
  if (plateKey(a) === plateKey(b)) return (a.client_id ?? '').localeCompare(b.client_id ?? '')
  return a.created_at.localeCompare(b.created_at)
}

export function toNewEntries(items: readonly PlateItem[], meal: MealType, date: string): NewFoodEntry[] {
  const ids = plateIds(items.length)
  return items.map((item, i) => ({
    client_id: ids[i],
    food_name: entryName(item.name, item.amount),
    protein_grams: itemFuel(item),
    meal_type: meal,
    source: item.source,
    photo_url: item.photo ?? null,
    date,
  }))
}

// -- what still fits -------------------------------------------------------

/** Largest amount that stays within `left` fuel, or null when fuel is no limit. */
export function mostThatFits(food: Pick<PlateFood, 'per100' | 'perServing'>, kind: Amount['kind'], left: number): Amount | null {
  const room = Math.max(0, left) + 1e-9
  if (kind === 'weight') {
    if (food.per100 <= 0) return null
    return { kind, grams: Math.min(GRAMS_LIMIT, Math.floor((room / food.per100) * 100)) }
  }
  if (food.perServing <= 0) return null
  return { kind, qty: Math.min(QTY_LIMIT, Math.floor((room / food.perServing) * 2) / 2) }
}

/** The child corrects today and yesterday; older pages belong to the parents. */
export const canFix = (date: string, today: string): boolean => date === today || date === addDays(today, -1)
