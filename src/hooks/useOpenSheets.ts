import { useEffect } from 'react'
import { create } from 'zustand'

/** How many sheets are open. A toast on top of one would cover its buttons. */
export const useOpenSheets = create<{ count: number }>(() => ({ count: 0 }))

/** Counts a sheet for as long as it is open. */
export function useCountSheet(open: boolean): void {
  useEffect(() => {
    if (!open) return
    useOpenSheets.setState((s) => ({ count: s.count + 1 }))
    return () => useOpenSheets.setState((s) => ({ count: s.count - 1 }))
  }, [open])
}
