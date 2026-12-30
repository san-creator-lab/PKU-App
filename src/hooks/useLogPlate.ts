import { useCallback, useState } from 'react'
import { useAppStore } from '@/hooks/useAppStore'
import { useDayFuel } from '@/hooks/useDayFuel'
import { plateOf } from '@/hooks/usePlate'
import type { FoodEntry, MealType } from '@/lib/backend'
import { todayISO } from '@/lib/dates'
import { doubtAbout, usualInstead, type Doubt } from '@/lib/logCheck'
import { asPlateFood, entryToRepeat, parseEntryName, type PlateItem } from '@/lib/plate'

export interface DoubtItem {
  item: PlateItem
  doubt: Doubt
  /** Usually on the plate instead, with last time's amount. */
  usual?: PlateItem
}

/** The product this child nearly always has, ready to trade places. */
function findUsual(item: PlateItem, history: readonly FoodEntry[]): PlateItem | undefined {
  const name = usualInstead(item, history)?.toLowerCase()
  const last = name && history.find((e) => parseEntryName(e.food_name).name.toLowerCase() === name)
  if (!last) return undefined
  const { customFoods, foods } = useAppStore.getState()
  const row = [...customFoods, ...foods].find((f) => f.name.toLowerCase() === name)
  const food = entryToRepeat(last, () => (row ? asPlateFood(row) : undefined))
  // Two slices stay two slices.
  return item.amount.kind === food.amount.kind ? { ...food, amount: item.amount } : food
}

/** The food flies into the tank before the celebration takes over. */
const ZAP_MS = 360

/** Logs a plate: one check when something looks off, then all in one go. */
export function useLogPlate(
  meal: MealType,
  onLogged: (key: string | null, items: readonly PlateItem[]) => void,
  { parent = false, date = todayISO() }: { parent?: boolean; date?: string } = {},
) {
  const logPlate = useAppStore((s) => s.logPlate)
  const day = useDayFuel(date)
  const usePlateHere = plateOf(parent)
  const [phase, setPhase] = useState<'idle' | 'busy' | 'zap'>('idle')
  const [failed, setFailed] = useState(false)
  const [doubts, setDoubts] = useState<DoubtItem[] | null>(null)

  const send = useCallback(async () => {
    const { items } = usePlateHere.getState()
    if (items.length === 0) return
    setDoubts(null)
    setFailed(false)
    setPhase('busy')
    try {
      const key = await logPlate({ items, meal, date })
      const mine = { items, meal }
      usePlateHere.setState({ logged: mine })
      if (!parent) {
        setPhase('zap')
        await new Promise((r) => setTimeout(r, ZAP_MS))
        // "Foutje?" was faster: the plate is back already, so stay here.
        if (usePlateHere.getState().logged !== mine) return
      }
      usePlateHere.getState().clear()
      onLogged(key, items)
    } catch {
      setFailed(true)
    } finally {
      setPhase('idle')
    }
  }, [logPlate, meal, date, parent, usePlateHere, onLogged])

  const log = useCallback(() => {
    if (phase !== 'idle') return
    const { entries } = useAppStore.getState()
    const today = entries.filter((e) => e.date === date)
    const history = entries.filter((e) => e.date !== date)
    const found = usePlateHere.getState().items.flatMap((item) => {
      const doubt = doubtAbout(item, { today, meal, history, limit: day.limit })
      return doubt ? [{ item, doubt, usual: doubt === 'other' ? findUsual(item, history) : undefined }] : []
    })
    if (found.length > 0) setDoubts(found)
    else void send()
  }, [phase, meal, date, day.limit, usePlateHere, send])

  /** "I meant the other one": trade, and look once more. */
  const swap = useCallback(
    (from: PlateItem, to: PlateItem) => {
      const { items } = usePlateHere.getState()
      const have = items.some((i) => i.key !== from.key && i.name === to.name)
      usePlateHere.setState({ items: items.flatMap((i) => (i.key !== from.key ? [i] : have ? [] : [to])), touched: to.key })
      setDoubts((list) => {
        const left = list?.filter((d) => d.item.key !== from.key) ?? []
        return left.length > 0 ? left : null
      })
    },
    [usePlateHere],
  )

  return { phase, failed, doubts, swap, log, confirm: () => void send(), dismiss: () => setDoubts(null) }
}
