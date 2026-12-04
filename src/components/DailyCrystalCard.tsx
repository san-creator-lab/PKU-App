import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ComicBolt } from '@/components/ComicIcons'
import {
  heroProfileOf,
  useAppStore,
  type CrystalReward,
} from '@/hooks/useAppStore'
import { todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { buzz, HAPTIC } from '@/lib/haptics'
import { sfx } from '@/lib/sfx'
import { speak } from '@/lib/voice'

const RARITY_STYLES: Record<
  CrystalReward['rarity'],
  { label: string; bg: string }
> = {
  zeldzaam: { label: '💎 ZELDZAAM KRISTAL!', bg: 'bg-[#BAE6FD]' },
  episch: { label: '🌌 EPISCH KRISTAL!', bg: 'bg-[#E9D5FF]' },
  legendarisch: { label: '👑 LEGENDARISCH KRISTAL!', bg: 'bg-comic-yellow' },
}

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
      buzz()
      return
    }
    setTaps(3)
    setBusy(true)
    sfx.crack(3)
    buzz(HAPTIC.big)
    try {
      const res = await openDailyCrystal()
      if (res) {
        setReward(res)
        speak(`Kristal gekraakt! Plus ${res.coins} sterren!`)
      }
    } finally {
      setBusy(false)
    }
  }

  if (gear.daily.crystalOpened && !reward) return null

  return (
    <>
      {!hasLoggedToday ? (
        <section className="comic-panel flex items-center gap-3 p-3.5">
          <span className="text-3xl" aria-hidden="true">🔮</span>
          <div className="min-w-0 flex-1">
            <h2 className="comic-heading text-sm text-ink">Geheim Energie-kristal</h2>
            <p className="text-xs font-semibold text-stone-600">
              Log iets en open je verrassing!
            </p>
          </div>
          <button
            type="button"
            className="btn-hero min-h-[40px] shrink-0 whitespace-nowrap px-3 py-1.5 text-xs"
            onClick={() => navigate('/add')}
          >
            <ComicBolt className="h-3.5 w-3.5 shrink-0" />
            <span>Log nu</span>
          </button>
        </section>
      ) : (
        <motion.button
          type="button"
          onClick={() => void handleCrystalTap()}
          whileTap={{ scale: 0.95 }}
          animate={
            taps > 0
              ? { rotate: [-2, 2, -2, 0] }
              : { y: [0, -2, 0] }
          }
          transition={{ duration: taps > 0 ? 0.3 : 1.8, repeat: Infinity }}
          className={`comic-panel flex w-full items-center gap-3 p-3.5 text-left ${
            taps === 2
              ? 'bg-comic-yellow'
              : taps === 1
                ? 'bg-[#BAE6FD]'
                : 'bg-[#E9D5FF]'
          }`}
        >
          <span className="text-4xl" aria-hidden="true">
            {taps === 0 ? '🔮' : taps === 1 ? '⚡' : '💥'}
          </span>
          <div className="min-w-0 flex-1">
            <div className="comic-heading text-base text-ink">
              {taps === 0
                ? 'Energie-kristal klaar!'
                : taps === 1
                  ? 'KRAAK! Nog 2× tikken!'
                  : 'BIJNA OPEN! Nog 1×!'}
            </div>
            <div className="text-xs font-bold text-stone-700">
              Tik 3× om hem te kraken!
            </div>
          </div>
          <span className="shrink-0 rounded-[6px] border-2 border-ink bg-comic-yellow px-2.5 py-1 font-display text-xs font-black text-ink shadow-comic-sm">
            TIK {taps}/3
          </span>
        </motion.button>
      )}

      <AnimatePresence>
        {reward && (
          <motion.div
            className="fixed inset-0 z-[86] flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm"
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
              className={`w-full max-w-sm rounded-[12px] border-[4px] border-ink p-6 text-center shadow-[6px_6px_0_#141414] ${
                RARITY_STYLES[reward.rarity].bg
              }`}
            >
              <div className="comic-heading text-base text-ink">
                {RARITY_STYLES[reward.rarity].label}
              </div>
              <div className="my-3 text-7xl" aria-hidden="true">🔮</div>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-[8px] border-2 border-ink bg-white p-2 shadow-comic-sm">
                  <div className="font-display text-xl font-black text-ink">
                    +{reward.coins} ⭐
                  </div>
                  <div className="text-[10px] font-bold text-stone-600">Sterren</div>
                </div>
                <div className="rounded-[8px] border-2 border-ink bg-white p-2 shadow-comic-sm">
                  <div className="font-display text-xl font-black text-ink">
                    +{reward.xp} XP
                  </div>
                  <div className="text-[10px] font-bold text-stone-600">Kracht</div>
                </div>
                <div className="rounded-[8px] border-2 border-ink bg-white p-2 shadow-comic-sm">
                  <div className="font-display text-xl font-black text-ink">
                    +{reward.tokens} ⚡
                  </div>
                  <div className="text-[10px] font-bold text-stone-600">Beurten</div>
                </div>
              </div>

              {reward.item && (
                <div className="mt-3 rounded-[8px] border-2 border-ink bg-white p-3 shadow-comic-sm">
                  <div className="text-3xl">{reward.item.emoji}</div>
                  <div className="font-display text-sm font-black text-ink">
                    NIEUW ITEM: {reward.item.name}!
                  </div>
                </div>
              )}

              <button
                type="button"
                className="btn-gold mt-5 w-full text-lg"
                onClick={() => setReward(null)}
              >
                KA-BOEM! 🎉
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
