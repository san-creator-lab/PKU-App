import { useEffect, useMemo, useState } from 'react'
import type { SelectableFood } from '@/components/log/types'
import { useAppStore } from '@/hooks/useAppStore'
import { searchNevoFoods, type NevoFood } from '@/lib/nevo'
import { searchOpenFoodFacts, type OffProduct } from '@/lib/openfoodfacts'

/** Own foods first, then the handbook; a family version replaces the original. */
export function useLibraryFoods(): SelectableFood[] {
  const foods = useAppStore((s) => s.foods)
  const customFoods = useAppStore((s) => s.customFoods)
  return useMemo(() => {
    const own = new Set(customFoods.map((f) => f.name.toLowerCase()))
    return [
      ...customFoods.map((f) => ({
        name: f.name,
        protein_per_serving: Number(f.protein_per_serving),
        protein_per_100g: Number(f.protein_per_100g),
        serving_description: f.serving_description,
        emoji: f.emoji,
        category: f.category,
        source: f.is_favorite ? ('favorite' as const) : ('library' as const),
      })),
      ...foods
        .filter((f) => !own.has(f.name.toLowerCase()))
        .map((f) => ({
          name: f.name,
          protein_per_serving: Number(f.protein_per_serving),
          protein_per_100g: Number(f.protein_per_100g),
          serving_description: f.serving_description,
          emoji: f.emoji,
          category: f.category,
          source: 'library' as const,
        })),
    ]
  }, [foods, customFoods])
}

/** Matches at the start of a word beat matches in the middle. */
export function filterFoods(all: SelectableFood[], query: string, max: number): SelectableFood[] {
  const q = query.trim().toLowerCase()
  if (!q) return all.slice(0, max)
  const score = (name: string) => {
    const n = name.toLowerCase()
    if (n.startsWith(q)) return 0
    if (n.includes(` ${q}`)) return 1
    return n.includes(q) ? 2 : 9
  }
  return all
    .map((food, i) => ({ food, i, s: score(food.name) }))
    .filter((x) => x.s < 9)
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .slice(0, max)
    .map((x) => x.food)
}

/** Distinct foods from the diary, newest first, enriched with handbook data. */
export function useRecentFoods(library: SelectableFood[], max: number): SelectableFood[] {
  const entries = useAppStore((s) => s.entries)
  return useMemo(() => {
    const byName = new Map(library.map((f) => [f.name.toLowerCase(), f]))
    const seen = new Set<string>()
    const result: SelectableFood[] = []
    for (const e of [...entries].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
      const key = e.food_name.trim().toLowerCase()
      if (!key || seen.has(key)) continue
      seen.add(key)
      result.push(
        byName.get(key) ?? {
          name: e.food_name,
          protein_per_serving: Number(e.protein_grams),
          protein_per_100g: 0,
          serving_description: 'zoals vorige keer',
          emoji: null,
          source: 'library',
        },
      )
      if (result.length >= max) break
    }
    return result
  }, [entries, library, max])
}

export function nevoToFood(item: NevoFood): SelectableFood {
  return {
    name: item.name,
    protein_per_serving: item.protein_per_serving,
    protein_per_100g: item.protein_per_100g,
    serving_description: '100 g',
    emoji: item.emoji,
    category: item.group,
    source: 'library',
  }
}

export function offToFood(item: OffProduct): SelectableFood {
  return {
    name: item.name,
    protein_per_serving: item.protein_per_serving,
    protein_per_100g: item.protein_per_100g,
    serving_description: item.serving_description,
    emoji: item.emoji,
    source: 'library',
  }
}

/** Official Dutch food table (offline) and supermarket products (online). */
export function useExternalFoods(query: string, withNevo = true) {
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
