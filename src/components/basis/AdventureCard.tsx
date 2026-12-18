import { Link } from 'react-router-dom'
import { Art } from '@/components/Art'
import { Panel } from '@/components/ui'

export interface AdventureCardProps {
  chapterLabel?: string
  levelTitle?: string
  description?: string
}

/**
 * Bliksemstad adventure teaser card below the hero podium (`reference/basis.html` lines 103–114).
 */
export function AdventureCard({
  chapterLabel = 'Bliksemstad · hoofdstuk 1',
  levelTitle = 'Level 1: De eerste vonk',
  description = 'Ren door 5 stripvakjes en zet de wijklamp aan!',
}: AdventureCardProps) {
  return (
    <Panel
      mode="hero"
      className="flex h-[216px] gap-3.5 p-4"
      aria-label="Stripavontuur"
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="font-display text-[11px] font-black uppercase tracking-[0.06em] text-red-text">
          {chapterLabel}
        </p>
        <h2 className="comic-heading mt-1 text-[26px] text-ink">
          {levelTitle}
        </h2>
        <p className="mt-1.5 text-[13px] font-bold leading-[18px] text-muted">
          {description}
        </p>
        <div className="flex-1" />
        <Link
          to="/strip"
          className="comic-heading flex h-[46px] items-center justify-center rounded-[8px] border-[3px] border-ink bg-comic-yellow text-xl text-ink shadow-[3px_3px_0_#141414] transition active:translate-x-[1px] active:translate-y-[1px]"
        >
          Speel · 1 beurt
        </Link>
      </div>
      <div
        aria-hidden="true"
        className="flex w-[112px] shrink-0 items-center justify-center overflow-hidden rounded-[10px] border-[3px] border-ink bg-comic-blue"
      >
        <Art name="boss-dr-duister" className="h-[109px] w-[104px]" />
      </div>
    </Panel>
  )
}
