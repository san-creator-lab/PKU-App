import type { EntrySource } from '@/lib/backend'

export interface SelectableFood {
  name: string
  protein_per_serving: number
  protein_per_100g: number
  serving_description: string
  emoji: string | null
  category?: string | null
  source: EntrySource
}

export interface PickedIngredient {
  name: string
  protein_grams: number
  detail: string
  emoji: string
  category?: string | null
}
