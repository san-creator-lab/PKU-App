import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { ComicArrowLeft } from '@/components/ComicIcons'
import { HeroPodium } from '@/components/hero/HeroPodium'
import { ShelfFilters, ShopShelf } from '@/components/hero/ShopShelf'
import { SLOTS, useWardrobe } from '@/components/hero/useWardrobe'
import { StarsChip } from '@/components/hero/Wallet'
import { useIsTablet } from '@/hooks/useIsTablet'

/** Hero shop on phones; tablets show it inside the Heldenkamer. */
export function ShopScreen() {
  const isTablet = useIsTablet()
  if (isTablet) return <Navigate to="/avatar" replace />
  return <PhoneShop />
}

function PhoneShop() {
  const [params] = useSearchParams()
  const slot = SLOTS.find((s) => s.slot === params.get('soort'))?.slot
  const wardrobe = useWardrobe(slot ?? 'all')
  if (!wardrobe) return null
  return (
    <div className="flex flex-col gap-3 p-4 pt-5">
      <header className="flex min-h-[52px] items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/avatar"
            aria-label="Terug naar je held"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white text-ink shadow-[3px_3px_0_#141414]"
          >
            <ComicArrowLeft className="h-6 w-6" />
          </Link>
          <h1 className="comic-heading text-[25px] min-[380px]:text-[28px]">Heldenwinkel</h1>
        </div>
        <StarsChip coins={wardrobe.coins} />
      </header>
      {/* The mirror stays in view, so trying something on is always visible. */}
      <div className="sticky top-2 z-20">
        <HeroPodium wardrobe={wardrobe} mini />
      </div>
      <ShelfFilters wardrobe={wardrobe} />
      <ShopShelf wardrobe={wardrobe} />
    </div>
  )
}
