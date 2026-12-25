import { Link } from 'react-router-dom'
import { ComicBolt, ComicSliders, ComicStar } from '@/components/ComicIcons'
import type { Profile } from '@/lib/backend'

const chip =
  'comic-heading flex h-12 items-center gap-2 rounded-[8px] border-[3px] border-ink px-3 text-[22px] text-ink shadow-[3px_3px_0_#141414] lg:px-3.5'

export function StarsChip({ coins }: { coins: number }) {
  return (
    <span className={`${chip} bg-comic-yellow tabular-nums`} aria-label={`${coins} sterren`}>
      <span className="flex" aria-hidden="true">
        <ComicStar className="h-[22px] w-[22px]" />
      </span>
      {coins.toLocaleString('nl-NL')}
    </span>
  )
}

/** Turns, stars and the way to voice settings. */
export function Wallet({ hero }: { hero: Profile }) {
  const turns = hero.game_tokens ?? 0
  return (
    <div className="flex items-center gap-2 lg:gap-3">
      <span className={`${chip} bg-white`} aria-label={`${turns} speelbeurten`}>
        <ComicBolt className="h-[22px] w-[22px]" fill="#00A8E8" />
        {turns}
        <span className="hidden lg:inline">{turns === 1 ? 'beurt' : 'beurten'}</span>
      </span>
      <StarsChip coins={hero.coins ?? 0} />
      <Link
        to="/settings"
        aria-label="Stem en instellingen"
        className="flex h-12 w-12 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white text-ink shadow-[3px_3px_0_#141414] active:translate-x-px active:translate-y-px"
      >
        <ComicSliders className="h-6 w-6" />
      </Link>
    </div>
  )
}
