import { servingGrams, type PlateFood } from './plate'

/** Which figure of a label is in the form; the other one follows from it. */
export type LabelBasis = 'per100' | 'portion'

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

export const labelBasis = (food: Pick<PlateFood, 'per100' | 'perServing'>): LabelBasis =>
  food.per100 > 0 || food.perServing === 0 ? 'per100' : 'portion'

/**
 * A corrected label value: the portion moves along with the value per 100 g,
 * by its weight when that is known, and otherwise in proportion.
 */
export function withLabelValue(food: PlateFood, basis: LabelBasis, value: number): PlateFood {
  const before = basis === 'per100' ? food.per100 : food.perServing
  if (Math.abs(value - before) < 0.001) return food
  const grams = servingGrams(food.serving)
  if (basis === 'per100') {
    const perServing =
      grams !== null ? (value * grams) / 100 : food.per100 > 0 ? (food.perServing * value) / food.per100 : value
    return {
      ...food,
      per100: value,
      perServing: round2(perServing),
      // Without a weight a portion of an unknown size says nothing: weigh it.
      serving: grams === null && food.per100 <= 0 ? 'per 100 g' : food.serving,
    }
  }
  return { ...food, perServing: value, per100: grams ? round2((value / grams) * 100) : 0 }
}
