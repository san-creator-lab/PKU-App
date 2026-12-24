import { Link } from 'react-router-dom'
import { ComicArrowRight, ComicBolt } from '@/components/ComicIcons'
import { useFlightTeaser } from '@/hooks/useFlightTeaser'

const art = (name: string): string => `${import.meta.env.BASE_URL}assets/flight/${name}.webp`

/**
 * Door to the 3D game: key art, the next mission and one big button. The older
 * comic-strip adventure stays one tap away.
 */
export function AdventureCard({ compact = false }: { compact?: boolean }) {
  const teaser = useFlightTeaser()
  return (
    <section
      aria-label="Bliksemvlucht"
      className="relative overflow-hidden rounded-[14px] border-[3px] border-ink bg-comic-blue shadow-comic"
    >
      <Link
        to="/vlucht"
        aria-label={`Speel Bliksemvlucht${teaser ? `: ${teaser.title}` : ''}`}
        className="group block focus-visible:outline-offset-[-6px]"
      >
        <img
          src={art('key-wide')}
          alt=""
          width={960}
          height={540}
          decoding="async"
          className={`w-full object-cover object-[60%_28%] transition duration-300 motion-safe:group-hover:scale-[1.03] ${compact ? 'h-[132px]' : 'h-[178px]'}`}
        />
        <span
          aria-hidden="true"
          className={`comic-heading absolute left-3 -rotate-3 leading-[.8] text-comic-yellow [-webkit-text-stroke:.09em_#141414] [paint-order:stroke_fill] [text-shadow:.06em_.07em_0_#141414] ${compact ? 'top-3 text-[34px]' : 'top-4 text-[44px]'}`}
        >
          Bliksem
          <span className="ml-[.8em] block text-white">vlucht</span>
        </span>
        <span className="relative flex items-center gap-3 border-t-[3px] border-ink bg-comic-yellow py-2.5 pl-3.5 pr-3">
          <span className="min-w-0 flex-1">
            <span className="comic-heading block truncate text-[23px] leading-none text-ink">
              {teaser?.title ?? 'Vlieg door de stad'}
            </span>
            <span className="mt-1 flex items-center gap-1 truncate text-[13px] font-extrabold leading-tight text-ink">
              {teaser ? (
                <>
                  {teaser.place}
                  <ComicBolt className="ml-1 h-4 w-4 shrink-0" />
                  {teaser.bolts}/{teaser.maxBolts}
                </>
              ) : (
                'Red Bliksemstad!'
              )}
            </span>
          </span>
          <span className="comic-heading flex h-[52px] shrink-0 items-center gap-1.5 rounded-[10px] border-[3px] border-ink bg-[#D92B2A] px-4 text-2xl text-white shadow-[3px_3px_0_#141414] transition group-active:translate-x-px group-active:translate-y-px group-active:shadow-none">
            Speel
          </span>
        </span>
      </Link>
      <Link
        to="/strip"
        className={`absolute left-2.5 flex min-h-[48px] items-center gap-1 rounded-[10px] border-[3px] border-ink bg-white px-3 font-display text-[13px] font-black text-ink shadow-[2px_2px_0_#141414] active:translate-y-px ${compact ? 'top-[76px]' : 'top-[118px]'}`}
      >
        Stripavontuur
        <ComicArrowRight className="h-4 w-4" />
      </Link>
    </section>
  )
}
