import { motion } from 'framer-motion'
import { useState } from 'react'
import { CrystalArt } from '@/components/basis/CrystalArt'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { buzz, HAPTIC } from '@/lib/haptics'
import { sfx } from '@/lib/sfx'

const STAGES = [
  { bg: 'bg-[#DDD0FF] text-ink', title: 'Energie-kristal klaar!', sub: 'Tik 3 keer om hem te kraken' },
  { bg: 'bg-blue-soft text-ink', title: 'Kraak! Nog 2 keer!', sub: 'Er zit iets in…' },
  { bg: 'bg-comic-yellow text-ink', title: 'Bijna open! Nog 1 keer!', sub: 'Hij barst uit elkaar!' },
] as const

/** Daily surprise after the first log: three taps break it open. */
export function DailyCrystalCard() {
  const entries = useAppStore((s) => s.entries)
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const openDailyCrystal = useAppStore((s) => s.openDailyCrystal)

  const [taps, setTaps] = useState(0)
  const [busy, setBusy] = useState(false)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const today = todayISO()
  if (!hero || parseGear(hero).daily.crystalOpened || !entries.some((e) => e.date === today)) return null

  const stage = STAGES[Math.min(taps, 2)]

  async function tap() {
    if (busy) return
    const next = taps + 1
    sfx.crack(Math.min(next, 3))
    if (next < 3) {
      setTaps(next)
      buzz()
      return
    }
    setBusy(true)
    buzz(HAPTIC.big)
    try {
      await openDailyCrystal()
    } finally {
      setBusy(false)
      setTaps(0)
    }
  }

  return (
    <motion.button
      type="button"
      onClick={() => void tap()}
      whileTap={{ scale: 0.96 }}
      aria-label={`${stage.title} ${stage.sub}`}
      className={`flex min-h-[84px] w-full items-center gap-3 rounded-[14px] border-[3px] border-ink px-3.5 py-2 text-left shadow-[5px_5px_0_#141414] ${stage.bg}`}
    >
      <motion.span
        key={taps}
        className="shrink-0"
        initial={taps > 0 ? { scale: 1.35, rotate: -10 } : false}
        animate={{ scale: 1, rotate: [0, -7, 7, -4, 0] }}
        transition={{ duration: 0.42 }}
      >
        <CrystalArt cracks={taps} className="h-[68px] w-[68px]" />
      </motion.span>
      <span className="min-w-0 flex-1">
        <span className="comic-heading block text-[23px] leading-[1.02]">{stage.title}</span>
        <span className="mt-0.5 block text-[13px] font-extrabold leading-[18px]">{stage.sub}</span>
      </span>
      <span className="flex shrink-0 gap-1.5" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`h-4 w-4 rounded-full border-[2.5px] border-ink ${i < taps ? 'bg-comic-red' : 'bg-white'}`} />
        ))}
      </span>
    </motion.button>
  )
}
