import { useCallback, useState } from 'react'
import { useAppStore } from '@/hooks/useAppStore'
import { useDayFuel } from '@/hooks/useDayFuel'
import { usePlate } from '@/hooks/usePlate'
import type { MealType } from '@/lib/backend'
import { todayISO } from '@/lib/dates'
import { doubtAbout, type Doubt } from '@/lib/logCheck'
import type { PlateItem } from '@/lib/plate'

export interface DoubtItem {
  item: PlateItem
  doubt: Doubt
}

/** The food flies into the tank before the celebration takes over. */
const ZAP_MS = 360

/** Logs the child's plate: one check when something looks off, then all in one go. */
export function useLogPlate(meal: MealType, onLogged: () => void) {
  const logPlate = useAppStore((s) => s.logPlate)
  const day = useDayFuel()
  const [phase, setPhase] = useState<'idle' | 'busy' | 'zap'>('idle')
  const [failed, setFailed] = useState(false)
  const [doubts, setDoubts] = useState<DoubtItem[] | null>(null)

  const send = useCallback(async () => {
    const { items } = usePlate.getState()
    if (items.length === 0) return
    setDoubts(null)
    setFailed(false)
    setPhase('busy')
    try {
      await logPlate({ items, meal })
      setPhase('zap')
      usePlate.setState({ logged: { items, meal } })
      await new Promise((r) => setTimeout(r, ZAP_MS))
      usePlate.getState().clear()
      onLogged()
    } catch {
      setFailed(true)
    } finally {
      setPhase('idle')
    }
  }, [logPlate, meal, onLogged])

  const log = useCallback(() => {
    if (phase !== 'idle') return
    const { entries } = useAppStore.getState()
    const today = entries.filter((e) => e.date === todayISO())
    const history = entries.filter((e) => e.date !== todayISO())
    const found = usePlate.getState().items.flatMap((item) => {
      const doubt = doubtAbout(item, { today, meal, history, limit: day.limit })
      return doubt ? [{ item, doubt }] : []
    })
    if (found.length > 0) setDoubts(found)
    else void send()
  }, [phase, meal, day.limit, send])

  return { phase, failed, doubts, log, confirm: () => void send(), dismiss: () => setDoubts(null) }
}
