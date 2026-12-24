import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ComicPencil, ComicPlus, ComicScanFrame, ComicStar } from '@/components/ComicIcons'
import { ChoiceForm } from '@/components/log/ChoiceForm'
import { EmptyChoice, SidePanel } from '@/components/log/ChoicePanel'
import { FoodRow, GroupLabel } from '@/components/log/FoodCards'
import { SearchField } from '@/components/log/SearchField'
import type { SelectableFood } from '@/components/log/types'
import { ServingsSheet } from '@/components/ServingsSheet'
import { Sheet } from '@/components/Sheet'
import { useAppStore } from '@/hooks/useAppStore'
import { useDayFuel } from '@/hooks/useDayFuel'
import { offToFood, useExternalFoods } from '@/hooks/useFoodSearch'
import { useIsTablet } from '@/hooks/useIsTablet'
import type { CustomFood, MealType } from '@/lib/backend'
import { t } from '@/lib/i18n'
import { defaultMealType } from '@/lib/meals'
import type { OffProduct } from '@/lib/openfoodfacts'
import { fitsToday } from '@/lib/preview'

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
  name: string
  protein_per_100g: number
  protein_per_serving: number
  serving_description: string
  category: string
  emoji: string | null
  custom: CustomFood | null
  isFavorite: boolean
}

/** Heldenhandboek: every food the family can log, with stars and own products. */
export function LibraryScreen() {
  const navigate = useNavigate()
  const isTablet = useIsTablet()
  const day = useDayFuel()
  const foods = useAppStore((s) => s.foods)
  const customFoods = useAppStore((s) => s.customFoods)
  const addCustomFood = useAppStore((s) => s.addCustomFood)
  const updateCustomFood = useAppStore((s) => s.updateCustomFood)

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<string>(ALL)
  const [selected, setSelected] = useState<SelectableFood | null>(null)
  const [mealType, setMealType] = useState<MealType>(defaultMealType)
  const [editing, setEditing] = useState<CustomFood | 'new' | null>(null)
  const { online, searching } = useExternalFoods(query, false)

  const rows = useMemo<Row[]>(() => {
    const customRows: Row[] = customFoods.map((f) => ({
      key: `c-${f.id}`,
      name: f.name,
      protein_per_100g: Number(f.protein_per_100g),
      protein_per_serving: Number(f.protein_per_serving),
      serving_description: f.serving_description,
      category: f.category,
      emoji: f.emoji,
      custom: f,
      isFavorite: f.is_favorite,
    }))
    const customNames = new Set(customFoods.map((f) => f.name.toLowerCase()))
    const seedRows: Row[] = foods
      .filter((f) => !customNames.has(f.name.toLowerCase()))
      .map((f) => ({
        key: `s-${f.id}`,
        name: f.name,
        protein_per_100g: Number(f.protein_per_100g),
        protein_per_serving: Number(f.protein_per_serving),
        serving_description: f.serving_description,
        category: f.category,
        emoji: f.emoji,
        custom: null,
        isFavorite: false,
      }))
    return [...customRows, ...seedRows].sort((a, b) => a.name.localeCompare(b.name, 'nl'))
  }, [foods, customFoods])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((r) => {
      if (q && !r.name.toLowerCase().includes(q)) return false
      if (filter === ALL) return true
      if (filter === FAVORITES) return r.isFavorite
      if (filter === OWN) return r.custom !== null
      return r.category === filter
    })
  }, [rows, query, filter])

  /** Star toggle: customs flip is_favorite; seed foods get cloned into
   *  custom_foods first so the family can also edit the values later. */
  async function toggleFavorite(row: Row) {
    if (row.custom) {
      await updateCustomFood(row.custom.id, { is_favorite: !row.custom.is_favorite })
    } else {
      await addCustomFood({
        name: row.name,
        protein_per_100g: row.protein_per_100g,
        protein_per_serving: row.protein_per_serving,
        serving_description: row.serving_description,
        category: row.category,
        emoji: row.emoji,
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
        {visible.map((row) => (
          <li key={row.key}>
            <FoodRow
              name={row.name}
              category={row.category}
              emoji={row.emoji}
              fuel={row.protein_per_serving}
              fits={fitsToday(day.total, row.protein_per_serving, day.limit)}
              chosen={isTablet && selected?.name === row.name}
              detail={row.serving_description || '1 portie'}
              onClick={() =>
                setSelected({
                  name: row.name,
                  protein_per_serving: row.protein_per_serving,
                  protein_per_100g: row.protein_per_100g,
                  serving_description: row.serving_description,
                  emoji: row.emoji,
                  category: row.category,
                  source: row.isFavorite ? 'favorite' : 'library',
                })
              }
              trailing={
                <span className="flex shrink-0 items-stretch border-l-2 border-line-soft">
                  {row.custom && (
                    <button
                      type="button"
                      className="flex w-12 items-center justify-center text-ink active:bg-paper-warm"
                      onClick={() => setEditing(row.custom)}
                      aria-label={`${t('common.edit')}: ${row.name}`}
                    >
                      <ComicPencil className="h-5 w-5" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="flex w-12 items-center justify-center rounded-r-[8px] active:bg-paper-warm"
                    onClick={() => void toggleFavorite(row)}
                    aria-label={row.isFavorite ? 'Verwijder uit powerfoods' : 'Voeg toe aan powerfoods'}
                    aria-pressed={row.isFavorite}
                  >
                    <StarMark on={row.isFavorite} />
                  </button>
                </span>
              }
            />
          </li>
        ))}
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
                    <FoodRow
                      name={item.name}
                      emoji={item.emoji}
                      fuel={item.protein_per_serving}
                      fits={fitsToday(day.total, item.protein_per_serving, day.limit)}
                      chosen={isTablet && selected?.name === item.name}
                      detail={item.serving_description}
                      onClick={() => setSelected(offToFood(item))}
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
          <p className="mt-1.5 text-sm font-extrabold leading-[18px] text-muted">Kies, weeg en log</p>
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

      {isTablet ? (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(340px,382px)] items-start gap-5">
          {list}
          <SidePanel label="Jouw keuze">
            {selected ? (
              <ChoiceForm
                key={selected.name}
                food={selected}
                mealType={mealType}
                onMealType={setMealType}
                onDone={() => navigate('/')}
              />
            ) : (
              <EmptyChoice title="Jouw keuze" text="Kies iets uit het handboek. Dan zie je hier wat het met je tank doet." />
            )}
          </SidePanel>
        </div>
      ) : (
        <>
          {list}
          <ServingsSheet food={selected} onClose={() => setSelected(null)} />
        </>
      )}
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
