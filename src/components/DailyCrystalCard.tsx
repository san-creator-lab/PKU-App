import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  heroProfileOf,
  useAppStore,
  type CrystalReward,
} from '@/hooks/useAppStore'
import { todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { sfx } from '@/lib/sfx'

const RARITY_STYLES: Record<
  CrystalReward['rarity'],
  { label: string; color: string; border: string }
> = {
  zeldzaam: {
    label: '💎 ZELDZAAM KRISTAL!',
    color: 'text-electric-300',
    border: 'border-electric-400 shadow-glow',
  },
  episch: {
    label: '🌌 EPISCH KRISTAL!',
    color: 'text-purple-300',
    border: 'border-purple-400 shadow-glow',
  },
  legendarisch: {
    label: '👑 LEGENDARISCH KRISTAL!',
    color: 'text-gold-400',
    border: 'border-gold-400 shadow-glow-gold',
  },
}

/**
 * Brawl-Stars-style daily mystery drop ("Energie-kristal"):
 * Unlocks as soon as the child logs his first diary item of the day,
 * then takes 3 exciting taps ("KRAAK!") to burst open into loot!
 */
export function DailyCrystalCard() {
  const navigate = useNavigate()
  const entries = useAppStore((s) => s.entries)
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const openDailyCrystal = useAppStore((s) => s.openDailyCrystal)

  const [taps, setTaps] = useState(0)
  const [busy, setBusy] = useState(false)
  const [reward, setReward] = useState<CrystalReward | null>(null)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)
  const today = todayISO()
  const hasLoggedToday = entries.some((e) => e.date === today)

  if (!hero) return null

  async function handleCrystalTap() {
    if (busy || gear.daily.crystalOpened) return
    const next = taps + 1
    if (next < 3) {
      setTaps(next)
      sfx.crack(next)
      return
    }
    setTaps(3)
    setBusy(true)
    sfx.crack(3)
    try {
      const res = await openDailyCrystal()
      if (res) setReward(res)
    } finally {
      setBusy(false)
    }
  }

  // Already opened today and reward modal dismissed -> compact celebratory strip
  if (gear.daily.crystalOpened && !reward) {
    return (
      <div className="glass-card flex items-center justify-between border-purple-400/25 px-4 py-2.5 text-xs">
        <span className="font-display font-semibold text-purple-300">
          🔮 Energie-kristal van vandaag gekraakt!
        </span>
        <span className="text-slate-400">Morgen een nieuwe ✨</span>
      </div>
    )
  }

  return (
    <>
      {!hasLoggedToday ? (
        <section className="glass-card flex items-center gap-3 border-purple-400/35 p-4">
          <motion.span
            className="text-4xl opacity-80"
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 2.4, repeat: Infinity }}
            aria-hidden="true"
          >
            🔮
          </motion.span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base font-bold text-purple-300">
              Geheim Energie-kristal 🔒
            </h2>
            <p className="text-xs text-slate-300">
              Log vandaag je 1e brandstof in je dagboek om dit verrassingskristal vrij te spelen!
            </p>
          </div>
          <button
            type="button"
            className="btn-hero min-h-[44px] shrink-0 px-3 py-1.5 text-xs"
            onClick={() => navigate('/add')}
          >
            ⚡ Log nu
          </button>
        </section>
      ) : (
        <motion.button
          type="button"
          onClick={() => void handleCrystalTap()}
          whileTap={{ scale: 0.94 }}
          animate={
            taps === 2
              ? { rotate: [-3, 3, -3, 3, 0], scale: [1, 1.04, 1] }
              : taps === 1
                ? { rotate: [-1.5, 1.5, 0] }
                : { y: [0, -3, 0] }
          }
          transition={{ duration: taps > 0 ? 0.35 : 2, repeat: Infinity }}
          className={`glass-card flex w-full items-center gap-3 border-2 p-4 text-left ${
            taps === 2
              ? 'border-gold-400 bg-gold-500/15 shadow-glow-gold'
              : taps === 1
                ? 'border-electric-400 bg-electric-500/15 shadow-glow'
                : 'border-purple-400 bg-purple-500/15 shadow-glow-soft'
          }`}
        >
          <motion.span
            key={taps}
            initial={{ scale: 1.4, rotate: -12 }}
            animate={{ scale: 1, rotate: 0 }}
            className="text-5xl"
            aria-hidden="true"
          >
            {taps === 0 ? '🔮' : taps === 1 ? '⚡' : '💥'}
          </motion.span>
          <div className="min-w-0 flex-1">
            <div className="font-display text-lg font-bold text-white">
              {taps === 0
                ? 'Energie-kristal ontgrendeld!'
                : taps === 1
                  ? 'KRAAK! Hij begint te gloeien…'
                  : 'BIJNA OPEN! Nog 1 harde tik!'}
            </div>
            <div className="text-xs text-slate-200">
              {taps === 0
                ? 'Tik 3× achter elkaar om je verrassingsbuit te kraken!'
                : `Nog ${3 - taps}× tikken!`}
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-gold-500 px-3 py-1.5 font-display text-xs font-bold text-navy-950">
            TIK {taps}/3
          </span>
        </motion.button>
      )}

      {/* Crystal loot reveal modal */}
      <AnimatePresence>
        {reward && (
          <motion.div
            className="fixed inset-0 z-[86] flex items-center justify-center bg-navy-950/85 p-6 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setReward(null)}
            role="dialog"
            aria-label="Energie-kristal beloning"
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.5, rotate: -6 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 280, damping: 18 }}
              className={`w-full max-w-sm rounded-card border-2 bg-navy-900 p-7 text-center ${
                RARITY_STYLES[reward.rarity].border
              }`}
            >
              <div
                className={`font-display text-sm font-bold uppercase tracking-wider ${
                  RARITY_STYLES[reward.rarity].color
                }`}
              >
                {RARITY_STYLES[reward.rarity].label}
              </div>
              <motion.div
                className="my-3 text-7xl"
                animate={{ scale: [1, 1.18, 1], rotate: [0, -8, 8, 0] }}
                transition={{ duration: 0.8 }}
                aria-hidden="true"
              >
                🔮
              </motion.div>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-hero bg-gold-500/15 p-2.5">
                  <div className="font-display text-xl font-bold text-gold-400">
                    +{reward.coins} 🪙
                  </div>
                  <div className="text-[10px] text-slate-300">Munten</div>
                </div>
                <div className="rounded-hero bg-electric-500/15 p-2.5">
                  <div className="font-display text-xl font-bold text-electric-300">
                    +{reward.xp} ⭐
                  </div>
                  <div className="text-[10px] text-slate-300">XP</div>
                </div>
                <div className="rounded-hero bg-purple-500/15 p-2.5">
                  <div className="font-display text-xl font-bold text-purple-300">
                    +{reward.tokens} ⚡
                  </div>
                  <div className="text-[10px] text-slate-300">Tokens</div>
                </div>
              </div>

              {reward.item && (
                <motion.div
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.25 }}
                  className="mt-3 rounded-hero border border-gold-400/60 bg-gold-500/15 p-3"
                >
                  <div className="text-3xl">{reward.item.emoji}</div>
                  <div className="font-display text-sm font-bold text-gold-300">
                    BONUS GEAR: {reward.item.name}!
                  </div>
                </motion.div>
              )}

              <button
                type="button"
                className="btn-gold mt-5 w-full text-lg"
                onClick={() => setReward(null)}
              >
                VET!! 🎉
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
