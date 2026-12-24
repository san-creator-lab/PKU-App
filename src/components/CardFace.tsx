import { BadgeArt } from '@/components/BadgeArt'
import { RARITY, rarityOf } from '@/lib/cards'
import type { BadgeDef } from '@/lib/gamification'

/** Front of a collectible card; the parent sets the width. */
export function CardFace({
  badge,
  locked = false,
  hint,
  soon = false,
  compact = false,
  className = '',
}: {
  badge: BadgeDef
  locked?: boolean
  /** Shown under a locked card instead of the rarity. */
  hint?: string
  /** Almost there: the hint turns red. */
  soon?: boolean
  /** Picture only, for tiny cards with the name written beside them. */
  compact?: boolean
  className?: string
}) {
  const rarity = RARITY[rarityOf(badge.type)]
  return (
    <span
      className={`flex aspect-[7/10] w-full flex-col overflow-hidden rounded-[10px] border-[3px] border-ink bg-white text-center ${className}`}
    >
      <span
        className={`relative flex min-h-0 flex-1 items-center justify-center ${compact ? '' : 'border-b-[3px] border-ink'} ${
          locked ? 'bg-[#E6E0CE]' : rarity.bg
        }`}
      >
        {locked ? (
          <span className="flex h-[42%] max-h-16 min-h-8 aspect-square -rotate-6 items-center justify-center rounded-[6px] border-[2.5px] border-ink bg-comic-yellow">
            <span className="comic-heading text-2xl text-ink">?</span>
          </span>
        ) : (
          <>
            {/* halftone dots in the corner, like a printed card */}
            <span
              className="pointer-events-none absolute inset-0 opacity-25 [background-image:radial-gradient(#141414_1.1px,transparent_1.2px)] [background-size:7px_7px] [mask-image:linear-gradient(225deg,#000,transparent_45%)]"
              aria-hidden="true"
            />
            <BadgeArt type={badge.type} className="relative h-[72%] w-[72%]" />
          </>
        )}
      </span>
      {!compact && <span className="flex h-[38%] flex-col items-center justify-center gap-0.5 px-1">
        <span className="line-clamp-2 text-[13px] font-black leading-[15px] text-ink">
          {badge.name}
        </span>
        <span
          className={`text-[11px] font-extrabold uppercase leading-[13px] tracking-[0.02em] ${
            locked && soon ? 'text-red-text' : 'text-muted'
          }`}
        >
          {locked ? (hint ?? 'Nog te verdienen') : rarity.label}
        </span>
      </span>}
    </span>
  )
}
