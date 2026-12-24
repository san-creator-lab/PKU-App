import { motion } from 'framer-motion'
import { useEffect, useRef, type ReactNode } from 'react'
import { CrystalArt } from '@/components/basis/CrystalArt'
import { ComicBolt, ComicChest, ComicStar } from '@/components/ComicIcons'
import { ComicRays } from '@/components/ComicRays'
import { GearArt } from '@/components/GearArt'
import { PowerIcon } from '@/components/PowerIcon'
import type { Loot } from '@/hooks/useAppStore'
import { useDialogFocus } from '@/hooks/useDialogFocus'
import { buzz, HAPTIC } from '@/lib/haptics'
import { speak } from '@/lib/voice'

const RARITY = { zeldzaam: 'Zeldzaam', episch: 'Episch', legendarisch: 'Legendarisch' } as const

/** What came out of the crystal or the bonus chest. Part of the one-dialog queue. */
export function LootDialog({ loot, onDone }: { loot: Loot; onDone: () => void }) {
  const panel = useRef<HTMLDivElement>(null)
  useDialogFocus(true, panel, onDone)
  const crystal = loot.kind === 'crystal'

  useEffect(() => {
    buzz(HAPTIC.big)
    speak(`${loot.kind === 'crystal' ? 'Kristal gekraakt!' : 'Bonuskist open!'} Plus ${loot.coins} sterren!`)
  }, [loot])

  return (
    <motion.div
      ref={panel}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={crystal ? 'Kristal gekraakt' : 'Bonuskist'}
      className="fixed inset-0 z-[82] flex flex-col items-center overflow-y-auto overflow-x-hidden bg-night p-6 outline-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
    >
      <ComicRays spin cy={42} />
      <div className="relative my-auto flex w-full max-w-md flex-col items-center py-4">
        {loot.rarity && (
          <p className="comic-heading -rotate-3 rounded-[6px] border-[3px] border-ink bg-white px-3.5 pb-1 pt-1.5 text-xl text-ink shadow-[3px_3px_0_#0C1020]">
            {RARITY[loot.rarity]}
          </p>
        )}
        <motion.h2
          className="comic-heading mt-2 text-center text-[clamp(56px,16vw,92px)] leading-[0.92] text-comic-yellow [paint-order:stroke_fill] [text-shadow:5px_5px_0_#0C1020] [-webkit-text-stroke:7px_#141414]"
          initial={{ scale: 0.4, rotate: -8 }}
          animate={{ scale: 1, rotate: -2 }}
          transition={{ type: 'spring', stiffness: 380, damping: 15 }}
        >
          {crystal ? 'Gekraakt!' : 'Bonuskist!'}
        </motion.h2>

        <motion.div
          className="mt-3 flex h-[clamp(130px,24vh,190px)] w-full items-center justify-center"
          initial={{ scale: 0.4, y: 40 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 15, delay: 0.08 }}
        >
          {crystal ? (
            <CrystalArt tone={loot.rarity} className="h-full" />
          ) : (
            <ComicChest className="h-[85%] w-auto" />
          )}
        </motion.div>

        <ul className="mt-3 grid w-full auto-cols-fr grid-flow-col gap-2.5">
          <Tile value={`+${loot.coins}`} label="sterren" icon={<ComicStar className="h-6 w-6" />} delay={0.2} />
          {loot.xp > 0 && (
            <Tile value={`+${loot.xp}`} label="XP" icon={<PowerIcon id="super" className="h-6 w-6" />} delay={0.28} />
          )}
          {loot.tokens > 0 && (
            <Tile
              value={`+${loot.tokens}`}
              label={loot.tokens === 1 ? 'beurt' : 'beurten'}
              icon={<ComicBolt className="h-6 w-6" />}
              delay={0.36}
            />
          )}
        </ul>

        {loot.item && (
          <motion.div
            className="mt-2.5 flex w-full items-center gap-3.5 rounded-[10px] border-[3px] border-ink bg-white p-3 shadow-[4px_4px_0_#0C1020]"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.46 }}
          >
            <GearArt id={loot.item.id} className="h-16 w-16 shrink-0" />
            <p className="min-w-0 flex-1 text-lg font-black leading-6 text-ink">
              {loot.item.name}
              <span className="block text-[13px] font-extrabold leading-[18px] text-muted">Nieuw! Ligt klaar bij je held</span>
            </p>
          </motion.div>
        )}

        <button
          type="button"
          data-autofocus
          onClick={onDone}
          className="comic-heading mt-6 flex h-[60px] w-full max-w-[320px] items-center justify-center rounded-[10px] border-[3px] border-ink bg-comic-yellow text-[28px] text-ink shadow-[4px_4px_0_#0C1020] transition focus-visible:outline-white active:translate-x-[2px] active:translate-y-[2px]"
        >
          {crystal ? 'Ka-boem!' : 'Yes!'}
        </button>
      </div>
    </motion.div>
  )
}

function Tile({ value, label, icon, delay }: { value: string; label: string; icon: ReactNode; delay: number }) {
  return (
    <motion.li
      className="flex flex-col items-center rounded-[10px] border-[3px] border-ink bg-white px-2 pb-2 pt-2.5 text-ink shadow-[4px_4px_0_#0C1020]"
      initial={{ scale: 0.6, opacity: 0, y: 20 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 340, damping: 18, delay }}
    >
      <span className="flex items-center gap-1.5">
        {icon}
        <span className="font-comic text-[32px] font-extrabold leading-none">{value}</span>
      </span>
      <span className="mt-1 text-[13px] font-black leading-4">{label}</span>
    </motion.li>
  )
}
