import { describe, expect, it } from 'vitest'
import { labelBasis, withLabelValue } from '../label'
import { offToProduct } from '../openfoodfacts'
import type { PlateFood } from '../plate'

const ketchup: PlateFood = { name: 'Ketchup', per100: 1.2, perServing: 0.18, serving: 'portie (15 g)', source: 'scan' }

describe('a corrected label', () => {
  it('moves the portion along by its weight', () => {
    expect(withLabelValue(ketchup, 'per100', 2)).toMatchObject({ per100: 2, perServing: 0.3 })
  })
  it('keeps the printed portion when nothing was changed', () => {
    expect(withLabelValue({ ...ketchup, perServing: 0.2 }, 'per100', 1.2).perServing).toBe(0.2)
  })
  it('scales a portion of unknown weight in proportion', () => {
    expect(withLabelValue({ ...ketchup, serving: '1 zakje' }, 'per100', 2.4).perServing).toBe(0.36)
  })
  it('works from a portion when that is all the label says', () => {
    const only = { ...ketchup, per100: 0, serving: '30 g' }
    expect(labelBasis(only)).toBe('portion')
    expect(withLabelValue(only, 'portion', 0.6)).toMatchObject({ perServing: 0.6, per100: 2 })
  })
  it('treats a product without any fuel as a value per 100 g', () => {
    expect(labelBasis({ per100: 0, perServing: 0 })).toBe('per100')
  })
})

describe('Open Food Facts values', () => {
  it('keeps the second decimal: a small portion adds up over a day', () => {
    const p = offToProduct({ product_name: 'Ketchup', serving_size: '15 g', nutriments: { proteins_100g: 1.24 } })
    expect(p).toMatchObject({ protein_per_100g: 1.24, protein_per_serving: 0.19 })
  })
  it('does not believe a portion that contradicts its own weight', () => {
    const p = offToProduct({
      product_name: 'Koek',
      serving_size: '1 koek (12,5 g)',
      nutriments: { proteins_100g: 6, proteins_serving: 6 },
    })
    expect(p?.protein_per_serving).toBe(0.75)
  })
  it('asks for weighing when the portion is unknown', () => {
    expect(offToProduct({ product_name: 'Koek', nutriments: { proteins_100g: 6 } })?.serving_description).toBe('per 100 g')
  })
  it('refuses a product without a value', () => {
    expect(offToProduct({ product_name: 'Koek', nutriments: {} })).toBeNull()
  })
})
