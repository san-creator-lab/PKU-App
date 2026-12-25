import { ComicCheck, ComicStar } from '@/components/ComicIcons'
import { GearArt } from '@/components/GearArt'
import { MAX_SHIELDS } from '@/lib/economy'
import { sfx } from '@/lib/sfx'
import { shelfItems, SLOTS, type ShelfFilter, type ShelfItem, type Wardrobe } from './useWardrobe'

const FILTERS: Array<{ id: ShelfFilter; label: string }> = [
  { id: 'all', label: 'Alles' },
  ...SLOTS.map((s) => ({ id: s.slot, label: s.plural })),
]

export function ShelfFilters({ wardrobe: w }: { wardrobe: Wardrobe }) {
  return (
    <div role="group" aria-label="Soort" className="log-scroll -my-1.5 flex gap-2 overflow-x-auto py-1.5">
      {FILTERS.map((f) => (
        <button
          key={f.id}
          type="button"
          aria-pressed={w.filter === f.id}
          onClick={() => w.setFilter(f.id)}
          className={`min-h-[48px] shrink-0 rounded-[8px] px-3 text-sm font-black transition active:translate-y-px ${
            w.filter === f.id
              ? 'border-[3px] border-ink bg-comic-yellow text-ink shadow-[2px_2px_0_#141414]'
              : 'border-[2.5px] border-ink bg-white text-ink'
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  )
}

/** Everything the hero can wear. Tapping the picture tries it on. */
export function ShopShelf({ wardrobe: w, row = false }: { wardrobe: Wardrobe; row?: boolean }) {
  const items = shelfItems(w)
  return (
    <ul
      key={w.filter}
      className={
        row
          ? 'log-scroll flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 pt-1.5 [scroll-padding:0_6px]'
          : 'grid grid-cols-2 gap-3'
      }
    >
      {items.map((item) => (
        <li
          key={item.id}
          className={row ? 'w-[calc((100%-36px)/4)] min-w-[136px] shrink-0 snap-start' : ''}
        >
          <ShelfCard item={item} wardrobe={w} />
        </li>
      ))}
    </ul>
  )
}

function ShelfCard({ item, wardrobe: w }: { item: ShelfItem; wardrobe: Wardrobe }) {
  const trying = w.tryOn && 'item' in w.tryOn && w.tryOn.item === item.id
  const canTry = item.state === 'buy' && item.slot !== null
  const missing = item.price - w.coins
  const tint =
    item.price >= 200 ? 'bg-comic-yellow' : item.price >= 140 ? 'bg-[#DCCFFC]' : 'bg-comic-blue-soft'

  return (
    <div
      className={`flex h-full flex-col rounded-[10px] border-[3px] border-ink p-2 ${
        trying || item.state === 'on' ? 'bg-paper-warm' : 'bg-white'
      } ${trying ? 'ring-4 ring-comic-red' : ''}`}
    >
      <button
        type="button"
        disabled={!canTry}
        aria-pressed={canTry ? Boolean(trying) : undefined}
        aria-label={canTry ? `Pas ${item.name}` : item.name}
        onClick={() => {
          sfx.pop()
          w.setTryOn(trying ? null : { item: item.id })
        }}
        className={`relative flex h-[76px] items-center justify-center rounded-[6px] border-[2.5px] border-ink transition enabled:active:scale-[0.97] ${tint}`}
      >
        {item.id === 'none' ? (
          <GearArt id="aura_geen" className="h-14 w-14" />
        ) : (
          <GearArt id={item.id} className="h-16 w-16" />
        )}
        {item.state === 'on' && (
          <span className="absolute -right-1.5 -top-1.5 flex h-7 w-7 items-center justify-center rounded-full border-[2.5px] border-ink bg-comic-green">
            <ComicCheck className="h-4 w-4" />
          </span>
        )}
      </button>
      <p className="mt-1.5 flex min-h-[34px] flex-1 items-center text-sm font-black leading-[17px] text-ink">
        {item.name}
      </p>
      <ShelfAction item={item} wardrobe={w} missing={missing} />
    </div>
  )
}

function ShelfAction({ item, wardrobe: w, missing }: { item: ShelfItem; wardrobe: Wardrobe; missing: number }) {
  const base =
    'comic-heading mt-1.5 flex h-12 w-full items-center justify-center gap-1 rounded-[8px] text-[19px] transition'
  if (item.state === 'on') {
    return <p className={`${base} text-green-text`}>Draag je</p>
  }
  if (item.state === 'max') {
    return <p className={`${base} text-green-text`}>{MAX_SHIELDS} van {MAX_SHIELDS}</p>
  }
  if (item.state === 'owned') {
    return (
      <button
        type="button"
        onClick={() => w.wear(item.slot!, item.id === 'none' || item.id === 'cape_start' ? null : item.id)}
        className={`${base} border-[3px] border-ink bg-white text-ink shadow-[3px_3px_0_#141414] active:translate-x-px active:translate-y-px active:shadow-[1px_1px_0_#141414]`}
      >
        Draag dit
      </button>
    )
  }
  if (missing > 0) {
    return (
      <div className="mt-1.5 flex h-12 flex-col justify-center gap-1">
        <p className="flex items-center justify-center gap-1 text-[13px] font-black text-muted">
          Nog {missing} <ComicStar className="h-4 w-4 shrink-0" /> sparen
        </p>
        <span className="h-2.5 overflow-hidden rounded-[3px] border-2 border-ink bg-white" aria-hidden="true">
          <span className="block h-full bg-comic-yellow" style={{ width: `${(w.coins / item.price) * 100}%` }} />
        </span>
      </div>
    )
  }
  const asking = w.confirm === item.id
  return (
    <button
      type="button"
      onClick={() => void w.buy(item.id)}
      aria-label={asking ? `Zeker weten? ${item.name}` : `Koop · ${item.price} sterren: ${item.name}`}
      className={`${base} border-[3px] border-ink text-ink shadow-[3px_3px_0_#141414] active:translate-x-px active:translate-y-px active:shadow-[1px_1px_0_#141414] ${
        asking ? 'bg-comic-green' : 'bg-comic-yellow'
      }`}
    >
      {asking ? 'Zeker weten?' : `Koop · ${item.price}`}
    </button>
  )
}
