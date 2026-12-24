import { useState } from 'react'
import { useDayFuel, type DayFuel } from '@/hooks/useDayFuel'
import { useDayPlan } from '@/hooks/useDayPlan'
import type { FoodBook } from '@/hooks/useFoodBook'
import { plateOf } from '@/hooks/usePlate'
import type { MealType } from '@/lib/backend'
import { buzz } from '@/lib/haptics'
import {
  defaultAmount,
  fuelOf,
  itemFuel,
  onlyByWeight,
  plateFuel,
  type Amount,
  type PlateFood,
  type PlateItem,
} from '@/lib/plate'
import { fitsToday } from '@/lib/preview'
import { sfx } from '@/lib/sfx'

export type Popup =
  | { kind: 'plate' }
  /** A product on the plate, back on the scale. */
  | { kind: 'edit'; item: PlateItem }
  /** A product that has to be weighed before it can go on the plate. */
  | { kind: 'new'; food: PlateFood; amount: Amount; done?: (amount: Amount) => void }
  | { kind: 'own'; name: string }

export interface PlateDeskState {
  meal: MealType
  day: DayFuel
  /** Fuel on the plate, not logged yet. */
  plateTotal: number
  /** Fuel that waits for a meal laid out for another moment. */
  reserved: number
  popup: Popup | null
  show: (popup: Popup | null) => void
  onPlate: (food: PlateFood) => PlateItem | undefined
  /** Everything a tile or row needs: one tap puts it on the plate. */
  pickProps: (food: PlateFood) => {
    food: PlateFood
    amount: Amount
    /** That amount is how it went the last time. */
    usual: boolean
    fuel: number
    onPlate: PlateItem | undefined
    fits: boolean
    onPick: () => void
  }
  addItems: (items: readonly PlateItem[]) => void
}

/** The table around a plate: what a tap on food does, and which sheet is open. */
export function usePlateDesk(
  meal: MealType,
  book: FoodBook,
  { start = null, parent = false, date }: { start?: Popup | null; parent?: boolean; date?: string } = {},
): PlateDeskState {
  const usePlateHere = plateOf(parent)
  const items = usePlateHere((s) => s.items)
  const day = useDayFuel(date)
  const [popup, show] = useState<Popup | null>(start)
  const plateTotal = plateFuel(items)
  const reserved = useDayPlan(date).reserved(meal)

  const onPlate = (food: PlateFood) =>
    items.find(
      (i) => i.name.toLowerCase() === food.name.toLowerCase() && i.perServing === food.perServing && i.per100 === food.per100,
    )

  /** Last time's amount, as long as it still fits this product. */
  const startAmount = (food: PlateFood): Amount => {
    const last = book.lastAmount(food.name)
    if (last && (last.kind === 'portion' ? !onlyByWeight(food) : food.per100 > 0)) return last
    return defaultAmount(food)
  }

  function pick(food: PlateFood) {
    const known = onPlate(food)
    buzz()
    if (known?.amount.kind === 'weight') {
      show({ kind: 'edit', item: known })
      return
    }
    if (!known && onlyByWeight(food)) {
      show({ kind: 'new', food, amount: startAmount(food) })
      return
    }
    sfx.pop()
    usePlateHere.getState().add(food, known ? undefined : startAmount(food))
  }

  return {
    meal,
    day,
    plateTotal,
    reserved,
    popup,
    show,
    onPlate,
    pickProps(food) {
      const lying = onPlate(food)
      const amount = startAmount(food)
      const fuel = lying ? itemFuel(lying) : fuelOf(food, amount)
      return {
        food,
        amount,
        usual: book.lastAmount(food.name) !== undefined,
        fuel,
        onPlate: lying,
        fits: fitsToday(day.total + plateTotal + reserved, fuel, day.limit),
        onPick: () => pick(food),
      }
    },
    addItems(more) {
      if (more.length === 0) return
      sfx.pop()
      buzz()
      usePlateHere.getState().addAll(more)
    },
  }
}
