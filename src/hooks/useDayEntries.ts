import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAppStore } from '@/hooks/useAppStore'
import { backend, type FoodEntry } from '@/lib/backend'
import { addDays, todayISO } from '@/lib/dates'
import { byTime } from '@/lib/plate'

/**
 * All logs of one day, in order. The store holds the last 60 days, unsent
 * changes included; older pages come straight from the backend.
 */
export function useDayEntries(date: string): { entries: FoodEntry[]; reload: () => void } {
  const stored = useAppStore((s) => s.entries)
  const inStore = date >= addDays(todayISO(), -58)
  const [fetched, setFetched] = useState<{ date: string; rows: FoodEntry[] } | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (inStore) return
    let cancelled = false
    backend
      .listEntries(date, date)
      .then((rows) => !cancelled && setFetched({ date, rows }))
      .catch(() => !cancelled && setFetched(null))
    return () => {
      cancelled = true
    }
  }, [date, inStore, version])

  const entries = useMemo(() => {
    const source = !inStore && fetched?.date === date ? fetched.rows : stored.filter((e) => e.date === date)
    return [...source].sort(byTime)
  }, [fetched, stored, date, inStore])
  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { entries, reload }
}
