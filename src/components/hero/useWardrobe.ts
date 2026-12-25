import { useEffect, useState } from 'react'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import type { Profile } from '@/lib/backend'
import { COINS, MAX_SHIELDS, parseGear, SHOP_ITEMS, shopItem, type Gear, type GearSlot } from '@/lib/economy'
import { levelForXp } from '@/lib/gamification'
import { buzz, HAPTIC } from '@/lib/haptics'

export const SLOTS: Array<{ slot: GearSlot; label: string; plural: string }> = [
  { slot: 'suit', label: 'Pak', plural: 'Pakken' },
  { slot: 'helmet', label: 'Masker', plural: 'Maskers' },
  { slot: 'cape', label: 'Cape', plural: 'Capes' },
  { slot: 'pet', label: 'Maatje', plural: 'Maatjes' },
  { slot: 'aura', label: 'Aura', plural: "Aura's" },
]

/** What the hero wears when nothing was picked; null means an empty slot. */
const DEFAULTS: Record<GearSlot, string | null> = {
  suit: 'suit_classic',
  helmet: 'helm_klassiek',
  cape: 'cape_start',
  pet: null,
  aura: null,
}

export function wornIn(equipped: Gear['equipped'], slot: GearSlot): string | null {
  const id = equipped[slot] ?? DEFAULTS[slot]
  return id === 'aura_geen' ? null : id
}

/** Trying on: a shop item, or how a future level looks. */
export type TryOn = { item: string } | { level: number } | null
export type ShelfFilter = GearSlot | 'all'

export interface Wardrobe {
  hero: Profile
  gear: Gear
  coins: number
  level: number
  /** Gear and level to draw, with the try-on applied. */
  look: Gear['equipped']
  lookLevel: number
  tryOn: TryOn
  setTryOn: (t: TryOn) => void
  filter: ShelfFilter
  setFilter: (f: ShelfFilter) => void
  /** Item waiting for the second tap on "Koop". */
  confirm: string | null
  buy: (id: string) => Promise<void>
  wear: (slot: GearSlot, id: string | null) => void
}

/** Dressing room state shared by the podium and the shop shelf. */
export function useWardrobe(initial: ShelfFilter = 'all'): Wardrobe | null {
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const buyItem = useAppStore((s) => s.buyItem)
  const buyShield = useAppStore((s) => s.buyShield)
  const equipItem = useAppStore((s) => s.equipItem)
  const [tryOn, setTryOn] = useState<TryOn>(null)
  const [filter, setFilter] = useState<ShelfFilter>(initial)
  const [confirm, setConfirm] = useState<string | null>(null)

  // A forgotten "Zeker weten?" must not buy something on a stray tap later.
  useEffect(() => {
    if (!confirm) return
    const timer = setTimeout(() => setConfirm(null), 5000)
    return () => clearTimeout(timer)
  }, [confirm])

  const hero = heroProfileOf({ familyProfiles, myProfile })
  if (!hero) return null
  const gear = parseGear(hero)
  const level = levelForXp(hero.xp)

  const tried = tryOn && 'item' in tryOn ? shopItem(tryOn.item) : undefined
  const look = tried ? { ...gear.equipped, [tried.slot]: tried.id } : gear.equipped

  return {
    hero,
    gear,
    coins: hero.coins ?? 0,
    level,
    look,
    lookLevel: tryOn && 'level' in tryOn ? tryOn.level : level,
    tryOn,
    setTryOn,
    filter,
    setFilter,
    confirm,
    async buy(id) {
      if (confirm !== id) {
        if (id !== 'shield') setTryOn({ item: id })
        setConfirm(id)
        return
      }
      setConfirm(null)
      const ok = id === 'shield' ? await buyShield() : await buyItem(id)
      if (ok) {
        buzz(HAPTIC.success)
        setTryOn(null)
      }
    },
    wear(slot, id) {
      setTryOn(null)
      setConfirm(null)
      void equipItem(slot, id)
    },
  }
}

export interface ShelfItem {
  /** Shop id, or `cape_start` / `none` for the free start options. */
  id: string
  slot: GearSlot | null
  name: string
  price: number
  state: 'on' | 'owned' | 'buy' | 'max'
}

/** Shelf order: what can be bought now, what to save for, then what is owned. */
export function shelfItems(w: Wardrobe): ShelfItem[] {
  const items = SHOP_ITEMS.filter((i) => i.id !== 'aura_geen')
    .filter((i) => w.filter === 'all' || i.slot === w.filter)
    .map((i): ShelfItem => {
      const owned = i.free || w.gear.owned.includes(i.id)
      const on = wornIn(w.gear.equipped, i.slot) === i.id
      return {
        id: i.id,
        slot: i.slot,
        name: i.name,
        price: i.price,
        state: on ? 'on' : owned ? 'owned' : 'buy',
      }
    })
  if (w.filter === 'cape') {
    items.unshift(startOption('cape_start', 'cape', 'Startcape', wornIn(w.gear.equipped, 'cape') === 'cape_start'))
  }
  if (w.filter === 'pet' || w.filter === 'aura') {
    items.unshift(
      startOption('none', w.filter, w.filter === 'pet' ? 'Geen maatje' : 'Geen aura', !wornIn(w.gear.equipped, w.filter)),
    )
  }
  if (w.filter !== 'all') return items
  const shield: ShelfItem = {
    id: 'shield',
    slot: null,
    name: 'Extra streak-schild',
    price: COINS.SHIELD_PRICE,
    state: w.hero.streak_shields >= MAX_SHIELDS ? 'max' : 'buy',
  }
  const toBuy = items.filter((i) => i.state === 'buy').sort((a, b) => a.price - b.price)
  const rest = items.filter((i) => i.state !== 'buy')
  return shield.state === 'buy'
    ? [...toBuy.slice(0, 3), shield, ...toBuy.slice(3), ...rest]
    : [...toBuy, ...rest, shield]
}

function startOption(id: string, slot: GearSlot, name: string, on: boolean): ShelfItem {
  return { id, slot, name, price: 0, state: on ? 'on' : 'owned' }
}
