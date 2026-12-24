import { useState } from 'react'
import { ComicRays } from '@/components/ComicRays'
import { GearArt } from '@/components/GearArt'
import { HeroAvatar } from '@/components/HeroAvatar'
import { shopItem, type GearSlot } from '@/lib/economy'
import { AVATAR_STAGES } from '@/lib/gamification'
import { buzz } from '@/lib/haptics'
import { sfx } from '@/lib/sfx'
import { SLOTS, wornIn, type Wardrobe } from './useWardrobe'

const LEFT: GearSlot[] = ['suit', 'helmet', 'cape']

/** The hero on his podium with five gear slots; shows what is being tried on. */
export function HeroPodium({
  wardrobe: w,
  mini = false,
  onSlot,
}: {
  wardrobe: Wardrobe
  /** Low version that stays in view above the shop on phones. */
  mini?: boolean
  onSlot?: (slot: GearSlot) => void
}) {
  const [wave, setWave] = useState(0)
  const worn = SLOTS.filter((s) => wornIn(w.gear.equipped, s.slot)).length
  const tried = w.tryOn
    ? 'item' in w.tryOn
      ? shopItem(w.tryOn.item)?.name
      : AVATAR_STAGES.find((s) => 'level' in w.tryOn! && s.level === w.tryOn.level)?.label
    : null

  return (
    <section
      aria-label="Jouw held aankleden"
      className={`relative overflow-hidden rounded-[14px] border-[3px] border-ink bg-night ${
        mini ? 'h-[208px] shadow-[4px_4px_0_#141414]' : 'h-[392px] shadow-[6px_6px_0_#141414]'
      }`}
    >
      <ComicRays cy={mini ? 56 : 50} />
      <span
        aria-hidden="true"
        className={`absolute left-1/2 -translate-x-1/2 rounded-full border-[3px] border-ink bg-comic-yellow shadow-[8px_8px_0_#0C1020] ${
          mini ? 'top-3 h-[156px] w-[156px]' : 'top-[76px] h-[240px] w-[240px]'
        }`}
      />
      {!mini && (
        <>
          <h2 className="comic-heading absolute left-4 top-4 z-10 text-[30px] text-white">
            {w.hero.display_name}
          </h2>
          <p className="absolute right-4 top-[18px] z-10 rounded-[6px] border-2 border-ink bg-white px-2 py-0.5 text-[13px] font-black text-ink">
            Level {w.lookLevel}
          </p>
        </>
      )}

      <button
        type="button"
        onClick={() => {
          setWave((n) => n + 1)
          sfx.pop()
          buzz()
        }}
        aria-label="Geef je held een high-five"
        className={`absolute left-1/2 z-10 -translate-x-1/2 ${mini ? 'bottom-[38px]' : 'bottom-[52px]'}`}
      >
        <HeroAvatar
          key={wave}
          state="green"
          level={w.lookLevel}
          size={mini ? 138 : 246}
          gear={w.look}
          wave={wave > 0}
        />
      </button>

      {!mini &&
        SLOTS.map(({ slot, label }) => {
          const id = wornIn(w.look, slot)
          const left = LEFT.includes(slot)
          const index = left ? LEFT.indexOf(slot) : slot === 'pet' ? 0 : 1
          const active = w.filter === slot
          return (
            <button
              key={slot}
              type="button"
              onClick={() => onSlot?.(slot)}
              aria-label={`${label} wisselen`}
              className={`absolute z-20 flex h-[68px] w-[66px] flex-col items-center justify-center gap-0.5 rounded-[10px] text-[12px] font-black leading-none transition active:scale-95 ${
                left ? 'left-3' : 'right-3'
              } ${
                id
                  ? 'border-[3px] border-ink bg-white text-ink'
                  : 'border-[3px] border-dashed border-white bg-night text-white'
              } ${active ? 'ring-4 ring-comic-red' : ''}`}
              style={{ top: (left ? 62 : 96) + index * 78 }}
            >
              {id ? (
                <GearArt id={id} className="h-9 w-9" />
              ) : (
                <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              )}
              {label}
            </button>
          )
        })}

      <div
        className={`absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t-[3px] border-ink bg-comic-yellow px-4 ${
          mini ? 'h-[42px]' : 'h-14'
        }`}
        aria-live="polite"
      >
        {tried ? (
          <>
            <p className="min-w-0 truncate text-sm font-black text-ink">
              {w.tryOn && 'level' in w.tryOn ? `Zo word je: ${tried}` : `Je past: ${tried}`}
            </p>
            <button
              type="button"
              onClick={() => w.setTryOn(null)}
              className="relative shrink-0 rounded-[8px] border-[2.5px] border-ink bg-white px-3 py-1 text-[13px] font-black text-ink after:absolute after:-inset-2.5"
            >
              Uitdoen
            </button>
          </>
        ) : (
          <>
            <p className="text-sm font-black text-ink">
              {mini ? 'Tik op iets om het te passen' : 'Tik op een vakje om te wisselen'}
            </p>
            <p className="shrink-0 text-xs font-black uppercase tracking-[0.04em] text-ink">{worn} van 5 aan</p>
          </>
        )}
      </div>
    </section>
  )
}
