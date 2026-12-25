import { create, type StoreApi, type UseBoundStore } from 'zustand'
import type { MealType } from '@/lib/backend'
import { todayISO } from '@/lib/dates'
import { PLATE_MAX, stepAmount, toItem, type Amount, type PlateFood, type PlateItem } from '@/lib/plate'

/**
 * The plate being filled. It lives outside the screens, so the handbook and
 * the scanner put things on the same plate, and it survives closing the app.
 * Child and parent each have their own.
 */
export interface PlateDraft {
  items: PlateItem[]
  /** null: the clock (and what is already stamped) decides. */
  meal: MealType | null
  /** Product that was touched last, for a small bounce and for scrolling into view. */
  touched: string | null
  /** The plate that was logged last, to put it back after "Oeps". */
  logged: { items: PlateItem[]; meal: MealType } | null
  add(food: PlateFood, amount?: Amount): PlateItem | null
  addAll(items: readonly PlateItem[]): void
  setAmount(key: string, amount: Amount): void
  /** One step up or down; below the smallest amount it leaves the plate. */
  step(key: string, dir: 1 | -1): void
  /** The picture of a label arrives after the product: uploading takes a moment. */
  setPhoto(key: string, photo: string): void
  remove(key: string): void
  setMeal(meal: MealType | null): void
  clear(): void
}

const sameFood = (a: PlateFood, b: PlateFood) =>
  a.name.toLowerCase() === b.name.toLowerCase() && a.per100 === b.per100 && a.perServing === b.perServing

function createPlate(storageKey: string): UseBoundStore<StoreApi<PlateDraft>> {
  function restore(): Pick<PlateDraft, 'items' | 'meal'> {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as { day: string; items: PlateItem[]; meal: MealType | null } | null
      // Yesterday's half-filled plate is no help today.
      if (saved?.day === todayISO() && Array.isArray(saved.items)) return { items: saved.items, meal: saved.meal ?? null }
    } catch {
      // private mode or damaged: start with a clean plate
    }
    return { items: [], meal: null }
  }

  const store = create<PlateDraft>((set, get) => ({
    ...restore(),
    touched: null,
    logged: null,

    add(food, amount) {
      const { items } = get()
      const known = items.find((i) => sameFood(i, food))
      if (known) {
        // Once more the same: a portion on top. A weight is put on the scale again.
        const next =
          amount ?? (known.amount.kind === 'portion' ? { kind: 'portion' as const, qty: known.amount.qty + 1 } : known.amount)
        get().setAmount(known.key, next)
        return get().items.find((i) => i.key === known.key) ?? null
      }
      if (items.length >= PLATE_MAX) return null
      const item = toItem(food, amount)
      set({ items: [...items, item], touched: item.key })
      return item
    },

    addAll(more) {
      const { items } = get()
      const fresh = more
        .filter((m) => !items.some((i) => sameFood(i, m)))
        .slice(0, PLATE_MAX - items.length)
        .map((m) => ({ ...toItem(m, m.amount), photo: m.photo ?? null }))
      set({ items: [...items, ...fresh], touched: fresh[0]?.key ?? null })
    },

    setAmount(key, amount) {
      set((s) => ({ items: s.items.map((i) => (i.key === key ? { ...i, amount } : i)), touched: key }))
    },

    step(key, dir) {
      const item = get().items.find((i) => i.key === key)
      if (!item) return
      const next = stepAmount(item.amount, dir)
      const stuck = JSON.stringify(next) === JSON.stringify(item.amount)
      if (dir < 0 && stuck) get().remove(key)
      else get().setAmount(key, next)
    },

    setPhoto(key, photo) {
      set((s) => ({ items: s.items.map((i) => (i.key === key ? { ...i, photo } : i)) }))
    },

    remove(key) {
      set((s) => ({ items: s.items.filter((i) => i.key !== key), touched: null }))
    },

    setMeal(meal) {
      set({ meal })
    },

    clear() {
      set({ items: [], meal: null, touched: null })
    },
  }))

  store.subscribe(({ items, meal }, before) => {
    if (items === before.items && meal === before.meal) return
    try {
      if (items.length === 0 && meal === null) localStorage.removeItem(storageKey)
      else localStorage.setItem(storageKey, JSON.stringify({ day: todayISO(), items, meal }))
    } catch {
      // a photo can be too big to keep; the plate itself still works
    }
  })
  return store
}

/** The child's plate. */
export const usePlate = createPlate('hero-fuel-plate')
/** The plate of a parent who logs or lays out a meal. */
export const useParentPlate = createPlate('hero-fuel-plate-parent')
export type PlateHook = typeof usePlate
/** For parts that serve both: which plate this screen fills. */
export const plateOf = (parent: boolean): PlateHook => (parent ? useParentPlate : usePlate)
