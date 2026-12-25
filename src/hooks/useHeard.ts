import { useEffect, useMemo, useState } from 'react'
import type { FoodBook } from '@/hooks/useFoodBook'
import { nevoToFood } from '@/hooks/useFoodSearch'
import { withTable, type ReadItem } from '@/lib/mealText'
import { loadNevoFoods } from '@/lib/nevo'
import type { PlateFood } from '@/lib/plate'

/**
 * What the app reads in a typed or spoken sentence; null for a single word to
 * search for. Products outside the handbook are looked up in the national food
 * table, which is only loaded once it is needed.
 */
export function useHeard(query: string, book: FoodBook): ReadItem[] | null {
  const [table, setTable] = useState<PlateFood[]>([])
  const read = useMemo(() => (query.trim() ? book.read(query) : null), [query, book])
  const missing = read?.some((i) => i.status === 'unknown' || i.loose) ?? false

  useEffect(() => {
    if (!missing || table.length > 0) return
    let cancelled = false
    void loadNevoFoods().then((foods) => !cancelled && setTable(foods.map(nevoToFood)))
    return () => {
      cancelled = true
    }
  }, [missing, table.length])

  return useMemo(() => (read && missing ? withTable(read, table) : read), [read, missing, table])
}
