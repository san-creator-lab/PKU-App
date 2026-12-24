import { useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BadgeArt } from '@/components/BadgeArt'
import { ComicArrowRight } from '@/components/ComicIcons'
import { GearArt } from '@/components/GearArt'
import { BookProgress, CardGrid, RarityLegend } from '@/components/hero/CardBook'
import { HeroPodium } from '@/components/hero/HeroPodium'
import { LevelPanel } from '@/components/hero/LevelPanel'
import { PlayCorner } from '@/components/hero/PlayCorner'
import { ShelfFilters, ShopShelf } from '@/components/hero/ShopShelf'
import { useWardrobe, type Wardrobe } from '@/components/hero/useWardrobe'
import { Wallet } from '@/components/hero/Wallet'
import { StreakCalendar } from '@/components/StreakCalendar'
import { Panel } from '@/components/ui'
import { useAppStore } from '@/hooks/useAppStore'
import { useCardBook } from '@/hooks/useCardBook'
import { useIsTablet } from '@/hooks/useIsTablet'

/**
 * Heldenkamer (`reference/heldenkamer.html`): dress the hero, look at the
 * cards and shop. Tablets show it all at once; phones keep separate screens
 * for the card book and the shop.
 */
export function AvatarRoomScreen() {
  const wardrobe = useWardrobe()
  const isTablet = useIsTablet()
  const entries = useAppStore((s) => s.entries)
  if (!wardrobe) return null
  const { hero, gear } = wardrobe

  const extras = (
    <>
      <PlayCorner gear={gear} />
      <StreakCalendar entries={entries} streak={hero.streak_current} />
    </>
  )

  return (
    <div className="flex flex-col gap-4 p-4 pt-5 lg:px-7 lg:pt-6">
      <header className="flex min-h-[52px] items-center justify-between gap-3 lg:min-h-[60px]">
        <div className="min-w-0">
          <h1 className="comic-heading text-[27px] lg:text-[34px]">
            {isTablet ? 'Heldenkamer' : 'Held'}
          </h1>
          {isTablet && (
            <p className="mt-1.5 text-sm font-extrabold leading-[18px] text-muted">
              Jouw held, je kaarten en de winkel op één plek
            </p>
          )}
        </div>
        <Wallet hero={hero} />
      </header>
      {isTablet ? <TabletRoom wardrobe={wardrobe} /> : <PhoneRoom wardrobe={wardrobe} />}
      {isTablet ? <div className="mt-1 grid grid-cols-2 items-start gap-5">{extras}</div> : extras}
    </div>
  )
}

function TabletRoom({ wardrobe }: { wardrobe: Wardrobe }) {
  const book = useCardBook()
  const shelf = useRef<HTMLDivElement>(null)
  return (
    <div className="grid grid-cols-[minmax(320px,392px)_minmax(0,1fr)] gap-x-5 gap-y-4">
      <HeroPodium
        wardrobe={wardrobe}
        onSlot={(slot) => {
          wardrobe.setFilter(wardrobe.filter === slot ? 'all' : slot)
          shelf.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
        }}
      />
      <Panel aria-label="Kaartenboek" className="flex h-[392px] flex-col px-[22px] pb-0 pt-4">
        <div className="mb-3 flex h-8 items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="comic-heading text-[26px]">Kaartenboek</h2>
            <span className="rounded-[6px] bg-ink px-2.5 py-0.5 text-[13px] font-black text-white">
              {book.earned} van {book.total}
            </span>
          </div>
          <RarityLegend className="hidden min-[1140px]:flex" />
        </div>
        <BookProgress earned={book.earned} total={book.total} />
        <div className="log-scroll mt-3 min-h-0 flex-1 overflow-y-auto pb-3 pt-1">
          <CardGrid columns="grid-cols-4 min-[1140px]:grid-cols-5" />
        </div>
      </Panel>

      <LevelPanel wardrobe={wardrobe} />
      <div ref={shelf} className="min-w-0 scroll-m-6">
        <Panel aria-label="Heldenwinkel" className="flex h-full flex-col gap-2 px-[22px] pb-1.5 pt-4">
          <div className="flex min-h-8 items-center justify-between gap-4">
            <h2 className="comic-heading shrink-0 text-[26px]">Heldenwinkel</h2>
            <p className="hidden text-right text-[13px] font-extrabold text-muted min-[1140px]:block">
              Tik op iets om het te passen
            </p>
          </div>
          <ShelfFilters wardrobe={wardrobe} />
          <ShopShelf wardrobe={wardrobe} row />
        </Panel>
      </div>
    </div>
  )
}

function PhoneRoom({ wardrobe }: { wardrobe: Wardrobe }) {
  const navigate = useNavigate()
  const book = useCardBook()
  return (
    <>
      <HeroPodium wardrobe={wardrobe} onSlot={(slot) => navigate(`/shop?soort=${slot}`)} />
      <nav aria-label="Winkel en kaarten" className="grid grid-cols-2 gap-3">
        <Link
          to="/shop"
          className="flex min-h-[96px] flex-col justify-between rounded-[12px] border-[3px] border-ink bg-comic-yellow p-3 shadow-comic active:translate-x-px active:translate-y-px"
        >
          <span className="flex items-center justify-between">
            <GearArt id="cape_sterren" className="h-11 w-11" />
            <ComicArrowRight className="h-6 w-6" />
          </span>
          <span className="comic-heading mt-1 text-[22px] text-ink">Heldenwinkel</span>
        </Link>
        <Link
          to="/badges"
          className="flex min-h-[96px] flex-col justify-between rounded-[12px] border-[3px] border-ink bg-[#DCCFFC] p-3 shadow-comic active:translate-x-px active:translate-y-px"
        >
          <span className="flex items-center justify-between">
            <BadgeArt type="challenge_champion" className="h-11 w-11" />
            <span className="rounded-[6px] bg-ink px-2 py-0.5 text-[13px] font-black text-white">
              {book.earned} van {book.total}
            </span>
          </span>
          <span className="comic-heading mt-1 text-[22px] text-ink">Kaartenboek</span>
        </Link>
      </nav>
      <LevelPanel wardrobe={wardrobe} />
    </>
  )
}
