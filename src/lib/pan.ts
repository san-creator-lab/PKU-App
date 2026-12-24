import { plateFuel, servingGrams, type PlateFood, type PlateItem } from './plate'

/** Weight of one line, or null when a portion has no known weight. */
export function itemGrams(item: Pick<PlateItem, 'amount' | 'serving'>): number | null {
  if (item.amount.kind === 'weight') return item.amount.grams
  const one = servingGrams(item.serving)
  return one === null ? null : one * item.amount.qty
}

/** What everything weighs before cooking; `complete` is false when a weight is missing. */
export function rawWeight(items: readonly PlateItem[]): { grams: number; complete: boolean } {
  const weights = items.map(itemGrams)
  return {
    grams: Math.round(weights.reduce<number>((sum, g) => sum + (g ?? 0), 0)),
    complete: items.length > 0 && weights.every((g) => g !== null),
  }
}

/**
 * One pan as one product. Water boils away or is soaked up, so the protein is
 * divided over what the pan weighs when it is on the table, not over the raw
 * ingredients. Kept exact: rounding per 100 g would show in a big portion.
 */
export function panFood(name: string, items: readonly PlateItem[], cookedGrams: number): PlateFood | null {
  if (!(cookedGrams > 0) || items.length === 0) return null
  const per100 = Math.round((plateFuel(items) / cookedGrams) * 100 * 1000) / 1000
  return { name, per100, perServing: per100, serving: 'per 100 g', category: 'Samengesteld', emoji: null, source: 'library' }
}
