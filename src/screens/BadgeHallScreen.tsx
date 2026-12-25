import { Navigate, useLocation } from 'react-router-dom'
import { BookProgress, CardGrid, RarityLegend } from '@/components/hero/CardBook'
import { useCardBook } from '@/hooks/useCardBook'
import { useIsTablet } from '@/hooks/useIsTablet'

/** Card book on phones; tablets show it inside the Heldenkamer. */
export function BadgeHallScreen() {
  const isTablet = useIsTablet()
  const { search } = useLocation()
  if (isTablet) return <Navigate to={`/avatar${search}`} replace />
  return <PhoneCardBook />
}

function PhoneCardBook() {
  const { earned, total } = useCardBook()
  return (
    <div className="flex flex-col gap-3 p-4 pt-5">
      <header className="flex min-h-[52px] items-center justify-between gap-3">
        <h1 className="comic-heading text-[30px]">Kaartenboek</h1>
        <span className="rounded-[6px] bg-ink px-2.5 py-1 text-sm font-black text-white">
          {earned} van {total}
        </span>
      </header>
      <BookProgress earned={earned} total={total} />
      <RarityLegend />
      <div className="mt-1">
        <CardGrid columns="grid-cols-3" />
      </div>
    </div>
  )
}
