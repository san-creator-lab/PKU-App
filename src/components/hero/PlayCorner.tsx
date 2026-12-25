import { Link } from 'react-router-dom'
import { AdventureCard } from '@/components/basis/AdventureCard'
import { BadgeArt } from '@/components/BadgeArt'
import type { Gear } from '@/lib/economy'

/** All games together: the big flight first, the older ones stay one tap away. */
export function PlayCorner({ gear }: { gear: Gear }) {
  return (
    <section aria-label="Spelen" className="flex flex-col gap-3">
      <h2 className="comic-heading text-[26px]">Spelen</h2>
      <AdventureCard compact />
      <div className="grid grid-cols-2 gap-3">
        <GameLink to="/game" art="gamer_100" title="Fuel Rush" record={gear.stats.hiscore} tint="bg-comic-blue-soft" />
        <GameLink to="/game/jump" art="jumper_100" title="Astro Sprong" record={gear.stats.jumpHiscore} tint="bg-[#DCCFFC]" />
      </div>
    </section>
  )
}

function GameLink({ to, art, title, record, tint }: { to: string; art: string; title: string; record: number; tint: string }) {
  return (
    <Link
      to={to}
      className={`flex min-h-[76px] items-center gap-2.5 rounded-[12px] border-[3px] border-ink p-2.5 shadow-comic active:translate-x-px active:translate-y-px ${tint}`}
    >
      <BadgeArt type={art} className="h-12 w-12 shrink-0" />
      <span className="min-w-0">
        <span className="comic-heading block text-xl leading-[22px] text-ink">{title}</span>
        <span className="mt-0.5 block text-[13px] font-extrabold text-ink">
          {record > 0 ? `Record ${record}` : 'Zet een record!'}
        </span>
      </span>
    </Link>
  )
}
