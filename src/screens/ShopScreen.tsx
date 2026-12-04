import { motion } from 'framer-motion'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { HeroAvatar } from '@/components/HeroAvatar'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import {
  COINS,
  MAX_SHIELDS,
  parseGear,
  SHOP_ITEMS,
  SLOT_LABELS,
  type GearSlot,
} from '@/lib/economy'
import { todayISO } from '@/lib/dates'
import { dayTotal, zoneFor } from '@/lib/gamification'

const SLOT_ORDER: GearSlot[] = ['suit', 'helmet', 'cape', 'pet', 'aura']

/** Hero shop: spend stars on gear (live preview on your own hero) + shields. */
export function ShopScreen() {
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  const buyItem = useAppStore((s) => s.buyItem)
  const equipItem = useAppStore((s) => s.equipItem)
  const buyShield = useAppStore((s) => s.buyShield)
  const [confirmItem, setConfirmItem] = useState<string | null>(null)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  if (!hero) return null
  const gear = parseGear(hero)
  const coins = hero.coins ?? 0
  const today = todayISO()
  const state = entries.some((e) => e.date === today)
    ? zoneFor(dayTotal(entries, today), Number(hero.daily_protein_limit))
    : 'charging'

  async function handleBuy(itemId: string) {
    if (confirmItem !== itemId) {
      setConfirmItem(itemId)
      return
    }
    setConfirmItem(null)
    await buyItem(itemId)
  }

  return (
    <div className="flex flex-col gap-4 p-4 pt-5">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            to="/avatar"
            className="flex h-10 w-10 items-center justify-center rounded-[6px] border-2 border-ink bg-white font-black text-ink shadow-comic-sm"
            aria-label="Terug"
          >
            ←
          </Link>
          <h1 className="comic-heading text-3xl text-ink">Heldenwinkel</h1>
        </div>
        <span className="rounded-[6px] border-[3px] border-ink bg-white px-3 py-1 font-display text-lg font-black text-ink shadow-comic-sm">
          ⭐ {coins}
        </span>
      </header>

      {/* live preview */}
      <div className="flex justify-center">
        <HeroAvatar state={state} level={hero.avatar_level} size={150} gear={gear.equipped} />
      </div>
      <p className="-mt-2 text-center text-xs font-bold text-stone-600">
        Alles wat je koopt zie je meteen op je stripheld!
      </p>

      {/* extra shield */}
      <div className="comic-panel flex items-center gap-3 p-4">
        <span className="text-3xl" aria-hidden="true">🛡️</span>
        <div className="min-w-0 flex-1">
          <div className="font-display font-black text-ink">Extra streak-schild</div>
          <div className="text-xs font-semibold text-stone-600">
            Beschermt je streak bij een gemiste dag (max {MAX_SHIELDS})
          </div>
        </div>
        {hero.streak_shields >= MAX_SHIELDS ? (
          <span className="rounded border-2 border-ink bg-comic-green px-2 py-1 font-display text-xs font-black text-ink">
            MAX ✓
          </span>
        ) : (
          <button
            className="btn-hero min-h-[42px] px-3 py-1 text-sm"
            disabled={coins < COINS.SHIELD_PRICE}
            onClick={() => void buyShield()}
          >
            <span className="inline-flex items-center gap-1 rounded border border-ink bg-ink px-2 py-0.5 text-xs font-black text-comic-yellow">
              ★ {COINS.SHIELD_PRICE}
            </span>
          </button>
        )}
      </div>

      {SLOT_ORDER.map((slot) => (
        <section key={slot} aria-label={SLOT_LABELS[slot]}>
          <h2 className="comic-heading mb-2 text-lg text-ink">{SLOT_LABELS[slot]}</h2>
          <div className="grid grid-cols-2 gap-3">
            {SHOP_ITEMS.filter((item) => item.slot === slot).map((item) => {
              const owned = item.free || gear.owned.includes(item.id)
              const equipped =
                gear.equipped[slot] === item.id ||
                (!gear.equipped[slot] && item.free)
              const affordable = coins >= item.price
              return (
                <motion.div
                  key={item.id}
                  className={`comic-panel flex flex-col gap-1 p-3 ${
                    equipped ? 'bg-paper' : 'bg-white'
                  }`}
                  whileTap={{ scale: 0.97 }}
                >
                  <div className="flex items-start justify-between">
                    <span className="text-3xl" aria-hidden="true">{item.emoji}</span>
                    {equipped && (
                      <span className="rounded border-2 border-ink bg-comic-green px-2 py-0.5 font-display text-[10px] font-black text-ink">
                        AAN
                      </span>
                    )}
                  </div>
                  <div className="font-display text-sm font-black leading-tight text-ink">
                    {item.name}
                  </div>
                  <div className="min-h-[2rem] text-[11px] font-semibold leading-snug text-stone-600">
                    {item.description}
                  </div>
                  {owned ? (
                    equipped ? (
                      <span className="mt-1 text-center font-display text-xs font-black text-stone-500">
                        Uitgerust ✓
                      </span>
                    ) : (
                      <button
                        className="btn-ghost mt-1 min-h-[40px] py-1 text-sm"
                        onClick={() => void equipItem(slot, item.id)}
                      >
                        Draag dit
                      </button>
                    )
                  ) : (
                    <button
                      className={`mt-1 min-h-[40px] rounded-[6px] border-2 border-ink py-1 font-display text-sm font-black shadow-comic-sm transition ${
                        affordable
                          ? confirmItem === item.id
                            ? 'bg-comic-green text-ink'
                            : 'bg-comic-yellow text-ink'
                          : 'bg-stone-200 text-stone-500'
                      }`}
                      disabled={!affordable}
                      onClick={() => void handleBuy(item.id)}
                    >
                      {confirmItem === item.id ? 'Zeker weten?' : `Koop · ⭐ ${item.price}`}
                    </button>
                  )}
                </motion.div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
