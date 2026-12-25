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
  large = false,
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
  /** Card held close: bigger type. */
  large?: boolean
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
          <span className="flex h-[42%] min-h-8 aspect-square -rotate-6 items-center justify-center rounded-[6px] border-[2.5px] border-ink bg-comic-yellow">
            <span className={`comic-heading text-ink ${large ? 'text-5xl' : 'text-2xl'}`}>?</span>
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
        <span lang="nl" className={`line-clamp-2 max-w-full font-black text-ink [hyphens:auto] [overflow-wrap:anywhere] ${large ? 'text-[23px] leading-[26px]' : 'text-[13px] leading-[15px]'}`}>
          {badge.name}
        </span>
        <span
          className={`font-extrabold uppercase tracking-[0.02em] ${large ? 'text-[15px] leading-5' : 'text-[11px] leading-[13px]'} ${
            locked && soon ? 'text-red-text' : 'text-muted'
          }`}
        >
          {locked ? (hint ?? 'Nog te verdienen') : rarity.label}
        </span>
      </span>}
    </span>
  )
}
