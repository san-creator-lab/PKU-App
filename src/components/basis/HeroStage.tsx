import { ComicShield } from '@/components/ComicIcons'
import { HeroAvatar, type AvatarState } from '@/components/HeroAvatar'
import type { Gear } from '@/lib/economy'
import { AVATAR_STAGES, avatarStageForLevel } from '@/lib/gamification'

export interface HeroStageProps {
  state: AvatarState
  level: number
  gear: Gear['equipped']
  bubbleText: string
  onHighFive: () => void
}

/**
 * Dark comic-book hero podium for tablet Basis (`reference/basis.html` lines 81–101).
 */
export function HeroStage({
  state,
  level,
  gear,
  bubbleText,
  onHighFive,
}: HeroStageProps) {
  const currentStage = avatarStageForLevel(level)
  const nextStage = AVATAR_STAGES.find((s) => s.level > level) ?? null

  return (
    <section
      aria-label="Jouw held"
      className="relative h-[478px] overflow-hidden rounded-[14px] border-[3px] border-ink bg-night shadow-[6px_6px_0_#141414]"
    >
      {/* Comic background rays */}
      <svg
        viewBox="0 0 386 472"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <g fill="#2A3358">
          <polygon points="193,240 -20,60 30,-10" />
          <polygon points="193,240 90,-20 150,-20" />
          <polygon points="193,240 215,-20 275,-20" />
          <polygon points="193,240 340,-20 410,40" />
          <polygon points="193,240 410,150 410,215" />
          <polygon points="193,240 410,320 410,390" />
          <polygon points="193,240 -20,170 -20,235" />
          <polygon points="193,240 -20,330 -20,400" />
        </g>
      </svg>

      {/* Yellow comic sun circle */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[104px] h-[280px] w-[280px] -translate-x-1/2 rounded-full border-[3px] border-ink bg-comic-yellow shadow-[8px_8px_0_#0C1020]"
      />

      {/* Current stage badge */}
      <div className="absolute left-3.5 top-4 z-10 rounded-[6px] border-[2.5px] border-ink bg-comic-yellow px-2.5 py-1 font-display text-xs font-black uppercase tracking-wider text-ink">
        {currentStage.label}
      </div>

      {/* Speech bubble (tap for high-five + voice) */}
      <button
        type="button"
        onClick={onHighFive}
        aria-label={`Held zegt: ${bubbleText}. Tik voor een high-five`}
        className="absolute right-3.5 top-4 z-20 rounded-[14px] border-[3px] border-ink bg-white px-3.5 py-2.5 text-left transition active:scale-95"
      >
        <span className="comic-heading block text-2xl text-ink">
          {bubbleText}
        </span>
        <span
          aria-hidden="true"
          className="absolute -bottom-[9px] left-7 h-3.5 w-3.5 rotate-45 border-b-[3px] border-r-[3px] border-ink bg-white"
        />
      </button>

      {/* Hero figure */}
      <button
        type="button"
        onClick={onHighFive}
        aria-label="Geef je held een high-five"
        className="absolute bottom-[56px] left-1/2 z-10 -translate-x-1/2 focus:outline-none"
      >
        <HeroAvatar state={state} level={level} size={280} gear={gear} />
      </button>

      {/* Bottom yellow strip: Next upgrade */}
      <div className="absolute inset-x-0 bottom-0 z-20 flex h-16 items-center justify-end gap-3 border-t-[3px] border-ink bg-comic-yellow px-4">
        <div className="text-right">
          <p className="font-display text-[11px] font-black uppercase tracking-[0.06em] text-ink">
            {nextStage ? 'Volgende upgrade' : 'Hoogste rang'}
          </p>
          <p className="font-display text-[15px] font-black text-ink">
            {nextStage
              ? `Level ${nextStage.level}: ${nextStage.label}`
              : currentStage.label}
          </p>
        </div>
        <div
          aria-hidden="true"
          className="flex h-10 w-10 items-center justify-center rounded-[8px] border-[2.5px] border-ink bg-white"
        >
          <ComicShield className="h-[22px] w-[22px]" />
        </div>
      </div>
    </section>
  )
}
