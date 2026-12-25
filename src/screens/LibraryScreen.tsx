import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ComicPencil, ComicPlus, ComicScanFrame, ComicStar } from '@/components/ComicIcons'
import { GroupLabel } from '@/components/log/GroupLabel'
import { SearchField } from '@/components/log/SearchField'
import { PickRow } from '@/components/plate/PickCards'
import { PlateDesk } from '@/components/plate/PlateDesk'
import { Sheet } from '@/components/Sheet'
import { useAppStore } from '@/hooks/useAppStore'
import { useFoodBook } from '@/hooks/useFoodBook'
import { offToFood, useExternalFoods } from '@/hooks/useFoodSearch'
import { usePlate } from '@/hooks/usePlate'
import { usePlateDesk } from '@/hooks/usePlateDesk'
import type { CustomFood } from '@/lib/backend'
import { searchFoods } from '@/lib/foodSearch'
import { t } from '@/lib/i18n'
import { defaultMealType } from '@/lib/meals'
import type { OffProduct } from '@/lib/openfoodfacts'
import type { PlateFood } from '@/lib/plate'

const CATEGORIES = [
  'Fruit',
  'Groente',
  'Broodbeleg',
  'Brood',
  'Snacks',
  'Maaltijden',
  'Sauzen',
  'Dranken',
  'Zuivelvervangers',
  'PKU-producten',
  'Samengesteld',
]

const ALL = 'Alles'
const FAVORITES = 'Powerfoods'
const OWN = 'Eigen'

interface Row {
  key: string
  food: PlateFood
  /** The family's own version, which can be changed. */
  custom: CustomFood | null
}

/** Heldenhandboek: every food the family can log, with stars and own products. */
export function LibraryScreen() {
  const navigate = useNavigate()
  const customFoods = useAppStore((s) => s.customFoods)
  const addCustomFood = useAppStore((s) => s.addCustomFood)
  const updateCustomFood = useAppStore((s) => s.updateCustomFood)

  const meal = usePlate((s) => s.meal) ?? defaultMealType()
  const hasPlate = usePlate((s) => s.items.length > 0)
  const book = useFoodBook(meal)
  const desk = usePlateDesk(meal, book)

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<string>(ALL)
  const [editing, setEditing] = useState<CustomFood | 'new' | null>(null)
  const { online, searching } = useExternalFoods(query, false)

  const visible = useMemo<Row[]>(() => {
    const own = new Map(customFoods.map((f) => [f.name.toLowerCase(), f]))
    const inFilter = book.library.filter((f) => {
      if (filter === ALL) return true
      if (filter === FAVORITES) return f.source === 'favorite'
      if (filter === OWN) return own.has(f.name.toLowerCase())
      return f.category === filter
    })
    const found = query.trim()
      ? searchFoods(inFilter, query, 60, () => 0).map((h) => h.food)
      : [...inFilter].sort((a, b) => a.name.localeCompare(b.name, 'nl'))
    return found.map((food) => {
      const custom = own.get(food.name.toLowerCase()) ?? null
      return { key: custom ? `c-${custom.id}` : `s-${food.name}`, food, custom }
    })
  }, [book.library, customFoods, query, filter])

  /** Star toggle: customs flip is_favorite; seed foods get cloned into
   *  custom_foods first so the family can also edit the values later. */
  async function toggleFavorite(row: Row) {
    if (row.custom) {
      await updateCustomFood(row.custom.id, { is_favorite: !row.custom.is_favorite })
    } else {
      const { food } = row
      await addCustomFood({
        name: food.name,
        protein_per_100g: food.per100,
        protein_per_serving: food.perServing,
        serving_description: food.serving,
        category: food.category ?? 'Snacks',
        emoji: food.emoji ?? null,
        is_favorite: true,
      })
    }
  }

  async function saveOnlineProduct(item: OffProduct) {
    const exists = customFoods.some((f) => f.name.toLowerCase() === item.name.toLowerCase())
    if (exists) return
    await addCustomFood({
      name: item.name,
      protein_per_100g: item.protein_per_100g,
      protein_per_serving: item.protein_per_serving,
      serving_description: item.serving_description,
      category: 'Snacks',
      emoji: item.emoji,
      is_favorite: true,
    })
  }

  const list = (
    <div className="flex min-w-0 flex-col gap-3.5">
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder="Zoek in handboek of supermarkt…"
        label={t('lib.search')}
      />

      <div
        className="log-scroll -mx-4 flex gap-2 overflow-x-auto px-4 pb-1.5 lg:mx-0 lg:flex-wrap lg:px-0"
        role="group"
        aria-label="Soort eten"
      >
        {[ALL, FAVORITES, OWN, ...CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            aria-pressed={filter === cat}
            className={`min-h-[48px] shrink-0 rounded-[8px] border-[2.5px] border-ink px-3.5 text-sm font-black transition ${
              filter === cat ? 'bg-ink text-white' : 'bg-white text-ink'
            }`}
            onClick={() => setFilter(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <ul className="flex flex-col gap-2">
        {visible.map((row) => {
          const star = row.food.source === 'favorite'
          return (
            <li key={row.key}>
              <PickRow
                {...desk.pickProps(row.food)}
                trailing={
                  <span className="flex shrink-0 items-stretch border-l-2 border-line-soft">
                    {row.custom && (
                      <button
                        type="button"
                        className="flex w-12 items-center justify-center text-ink active:bg-paper-warm"
                        onClick={() => setEditing(row.custom)}
                        aria-label={`${t('common.edit')}: ${row.food.name}`}
                      >
                        <ComicPencil className="h-5 w-5" />
                      </button>
                    )}
                    <button
                      type="button"
                      className="flex w-12 items-center justify-center rounded-r-[8px] active:bg-paper-warm"
                      onClick={() => void toggleFavorite(row)}
                      aria-label={star ? 'Verwijder uit powerfoods' : 'Voeg toe aan powerfoods'}
                      aria-pressed={star}
                    >
                      <StarMark on={star} />
                    </button>
                  </span>
                }
              />
            </li>
          )
        })}
        {visible.length === 0 && (
          <li className="rounded-[10px] border-[2.5px] border-dashed border-locked bg-white px-4 py-5 text-center text-sm font-extrabold">
            {filter === FAVORITES && !query
              ? 'Nog geen powerfoods. Tik op een ster om er een te maken.'
              : 'Niks gevonden in het handboek.'}
          </li>
        )}
      </ul>

      {query.trim().length >= 2 && (
        <section className="flex flex-col gap-2" aria-label="Supermarktproducten">
          <GroupLabel aside={searching ? t('common.loading') : undefined}>Uit de supermarkt</GroupLabel>
          {!searching && online.length === 0 ? (
            <p className="text-sm font-bold text-muted">
              Geen merkproducten gevonden voor &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {online.map((item) => {
                const saved = customFoods.some((f) => f.name.toLowerCase() === item.name.toLowerCase())
                return (
                  <li key={`${item.code}-${item.name}`}>
                    <PickRow
                      {...desk.pickProps(offToFood(item))}
                      trailing={
                        <button
                          type="button"
                          className="flex w-12 shrink-0 items-center justify-center rounded-r-[8px] border-l-2 border-line-soft"
                          onClick={() => void saveOnlineProduct(item)}
                          disabled={saved}
                          aria-label={saved ? 'Staat in je handboek' : 'Bewaar in mijn handboek'}
                        >
                          {saved ? <StarMark on /> : <ComicPlus className="h-5 w-5 text-ink" />}
                        </button>
                      }
                    />
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      <p className="text-center text-xs font-bold leading-4 text-muted">
        De waarden zijn een richtlijn. Kijk op het etiket of vraag het je diëtist.
      </p>
    </div>
  )

  return (
    <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-4 p-4 pt-5 lg:px-7 lg:py-6">
      <header className="flex min-h-[52px] items-center justify-between gap-3 lg:min-h-[60px]">
        <div className="min-w-0">
          <h1 className="comic-heading text-[25px] min-[430px]:text-[30px] lg:text-[34px]">{t('lib.title')}</h1>
          <p className="mt-1.5 text-sm font-extrabold leading-[18px] text-muted">Tik op eten voor op je bord</p>
        </div>
        <div className="flex shrink-0 gap-3">
          <button
            type="button"
            className="flex h-12 min-w-[48px] items-center justify-center gap-2 rounded-[8px] border-[3px] border-ink bg-white px-2.5 text-[15px] font-black text-ink shadow-[3px_3px_0_#141414] transition active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_#141414] lg:px-4"
            onClick={() => navigate('/scan?mode=barcode')}
            aria-label="Scan streepjescode"
          >
            <ComicScanFrame className="h-6 w-6" />
            <span className="hidden lg:inline">Scan</span>
          </button>
          <button
            type="button"
            className="flex h-12 items-center justify-center gap-2 rounded-[8px] border-[3px] border-ink bg-comic-yellow px-3 text-[15px] font-black text-ink shadow-[3px_3px_0_#141414] transition active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_#141414] lg:px-4"
            onClick={() => setEditing('new')}
            aria-label={t('lib.addCustom')}
          >
            <ComicPlus className="h-5 w-5" />
            {t('lib.custom')}
          </button>
        </div>
      </header>

      <div
        className={`lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(340px,382px)] lg:items-start lg:gap-5 lg:pb-0 ${
          hasPlate ? 'pb-[104px]' : ''
        }`}
      >
        {list}
        <PlateDesk desk={desk} pickMoment />
      </div>
      <CustomFoodSheet editing={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

/** Outlined when off, filled when on; the outline keeps it visible on yellow. */
function StarMark({ on }: { on: boolean }) {
  return on ? (
    <ComicStar className="h-6 w-6" />
  ) : (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
      <polygon
        points="12,2.5 15,9 22,9.8 16.8,14.6 18.3,21.5 12,18 5.7,21.5 7.2,14.6 2,9.8 9,9"
        fill="#FFFFFF"
        stroke="#8A8472"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// -------------------------------------------------------- custom food form --

function CustomFoodSheet({
  editing,
  onClose,
}: {
  editing: CustomFood | 'new' | null
  onClose: () => void
}) {
  const addCustomFood = useAppStore((s) => s.addCustomFood)
  const updateCustomFood = useAppStore((s) => s.updateCustomFood)
  const deleteCustomFood = useAppStore((s) => s.deleteCustomFood)
  const existing = editing !== 'new' ? editing : null

  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const parse = (key: string) =>
      Math.max(0, Number(String(data.get(key) ?? '0').replace(',', '.')) || 0)
    const payload = {
      name: String(data.get('name') ?? '').trim(),
      protein_per_100g: parse('per100'),
      protein_per_serving: parse('perServing'),
      serving_description: String(data.get('serving') ?? '').trim(),
      category: String(data.get('category') ?? 'Snacks'),
      emoji: existing?.emoji ?? null,
    }
    if (!payload.name) return
    setBusy(true)
    try {
      if (existing) await updateCustomFood(existing.id, payload)
      else await addCustomFood(payload)
      onClose()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={editing !== null}
      onClose={onClose}
      title={existing ? `${t('common.edit')}: ${existing.name}` : t('lib.addCustom')}
    >
      <form key={existing?.id ?? 'new'} className="flex flex-col gap-3" onSubmit={submit}>
        <div className="flex gap-2">
          <div className="flex-1">
            <label className="log-label mb-1 block" htmlFor="cf-name">
              Naam
            </label>
            <input id="cf-name" name="name" className="input-hero" required
              defaultValue={existing?.name ?? ''} placeholder="Bijv. muffin van oma" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="log-label mb-1 block" htmlFor="cf-100">
              Brandstof per 100 g
            </label>
            <input id="cf-100" name="per100" className="input-hero" inputMode="decimal"
              defaultValue={existing ? String(existing.protein_per_100g) : ''} placeholder="0,5" />
          </div>
          <div>
            <label className="log-label mb-1 block" htmlFor="cf-serv">
              Brandstof per portie
            </label>
            <input id="cf-serv" name="perServing" className="input-hero" inputMode="decimal"
              defaultValue={existing ? String(existing.protein_per_serving) : ''} placeholder="0,3" />
          </div>
        </div>
        <div>
          <label className="log-label mb-1 block" htmlFor="cf-desc">
            Portie-omschrijving
          </label>
          <input id="cf-desc" name="serving" className="input-hero"
            defaultValue={existing?.serving_description ?? ''} placeholder="1 muffin (45 g)" />
        </div>
        <div>
          <label className="log-label mb-1 block" htmlFor="cf-cat">
            Categorie
          </label>
          <select id="cf-cat" name="category" className="input-hero"
            defaultValue={existing?.category ?? 'Snacks'}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <button className="btn-hero" disabled={busy}>
          {busy ? t('common.loading') : t('common.save')}
        </button>
        {existing && (
          <button
            type="button"
            className="btn-ghost text-red-text"
            onClick={() => {
              void deleteCustomFood(existing.id).then(onClose)
            }}
          >
            {t('common.delete')}
          </button>
        )}
      </form>
    </Sheet>
  )
}
