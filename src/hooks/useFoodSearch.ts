import { useEffect, useState } from 'react'
import { searchNevoFoods, type NevoFood } from '@/lib/nevo'
import { searchOpenFoodFacts, type OffProduct } from '@/lib/openfoodfacts'
import type { PlateFood } from '@/lib/plate'

export function nevoToFood(item: NevoFood): PlateFood {
  return {
    name: item.name,
    aliases: item.aliases,
    per100: item.protein_per_100g,
    perServing: item.protein_per_serving,
    serving: '100 g',
    emoji: item.emoji,
    category: item.group,
    source: 'library',
  }
}

export function offToFood(item: OffProduct): PlateFood {
  return {
    name: item.name,
    per100: item.protein_per_100g,
    perServing: item.protein_per_serving,
    serving: item.serving_description,
    emoji: item.emoji,
    source: 'library',
  }
}

export interface ExternalFoods {
  nevo: NevoFood[]
  online: OffProduct[]
  searching: boolean
}

/** Official Dutch food table (offline) and supermarket products (online). */
export function useExternalFoods(query: string, withNevo = true): ExternalFoods {
  const [nevo, setNevo] = useState<NevoFood[]>([])
  const [online, setOnline] = useState<OffProduct[]>([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setNevo([])
      setOnline([])
      setSearching(false)
      return
    }
    let cancelled = false
    if (withNevo) {
      void searchNevoFoods(q, 20).then((items) => {
        if (!cancelled) setNevo(items)
      })
    }
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      setSearching(true)
      void searchOpenFoodFacts(q, ctrl.signal).then((items) => {
        if (!ctrl.signal.aborted) {
          setOnline(items)
          setSearching(false)
        }
      })
    }, 350)
    return () => {
      cancelled = true
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [query, withNevo])

  return { nevo, online, searching }
}
