import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ComicArrowLeft, ComicBook, ComicCross, ComicPencil, ComicScanFrame } from '@/components/ComicIcons'
import { FoodGlyphIcon } from '@/components/FoodIcon'
import { GroupLabel } from '@/components/log/GroupLabel'
import { SearchField } from '@/components/log/SearchField'
import { Heard } from '@/components/plate/Heard'
import { MomentPicker } from '@/components/plate/MomentPicker'
import { MealCardPick, PickRow, PickTile } from '@/components/plate/PickCards'
import { PlateDesk } from '@/components/plate/PlateDesk'
import { useDayPlan } from '@/hooks/useDayPlan'
import { useFoodBook } from '@/hooks/useFoodBook'
import { nevoToFood, offToFood, useExternalFoods } from '@/hooks/useFoodSearch'
import { useIsTablet } from '@/hooks/useIsTablet'
import { usePlate } from '@/hooks/usePlate'
import { usePlateDesk } from '@/hooks/usePlateDesk'
import type { MealType } from '@/lib/backend'
import type { FoodGlyph } from '@/lib/foodGlyph'
import { buzz } from '@/lib/haptics'
import { MEAL_ORDER, t } from '@/lib/i18n'
import { defaultMealType } from '@/lib/meals'
import { planFuel } from '@/lib/dayPlan'
import type { PlateFood, PlateItem } from '@/lib/plate'

const MEAL_QUESTION: Record<MealType, string> = {
  breakfast: 'Wat eet je bij het ontbijt?',
  lunch: 'Wat eet je vanmiddag?',
  snack: 'Wat neem je tussendoor?',
  dinner: 'Wat eet je bij het avondeten?',
}

const USUAL_TITLE: Record<MealType, string> = {
  breakfast: 'Eet je vaak bij het ontbijt',
  lunch: 'Eet je vaak in de middag',
  snack: 'Neem je vaak tussendoor',
  dinner: 'Eet je vaak bij het avondeten',
}

/** Picture doors into the handbook, for who would rather look than type. */
const GROUPS: Array<{ label: string; glyph: FoodGlyph; categories: string[] }> = [
  { label: 'Fruit', glyph: 'apple', categories: ['Fruit'] },
  { label: 'Groente', glyph: 'carrot', categories: ['Groente'] },
  { label: 'Brood', glyph: 'bread', categories: ['Brood', 'PKU-producten'] },
  { label: 'Beleg', glyph: 'jar', categories: ['Broodbeleg', 'Zuivelvervangers'] },
  { label: 'Warm eten', glyph: 'pasta', categories: ['Maaltijden', 'Samengesteld'] },
  { label: 'Drinken', glyph: 'juice', categories: ['Dranken'] },
  { label: 'Snacks', glyph: 'chips', categories: ['Snacks'] },
  { label: 'Sauzen', glyph: 'sauce', categories: ['Sauzen'] },
]

/**
 * "Brandstof loggen": fill one plate, log it in one go. Left is everything you
 * can put on it, right (tablet) or in the dock (phone) is the plate itself.
 */
export function AddFoodScreen() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const tablet = useIsTablet()
  const plan = useDayPlan()

  const items = usePlate((s) => s.items)
  const chosenMeal = usePlate((s) => s.meal)
  const { addAll, setMeal } = usePlate.getState()

  const preset = params.get('meal') as MealType | null
  const meal = chosenMeal ?? (preset && MEAL_ORDER.includes(preset) ? preset : defaultMealType())
  const book = useFoodBook(meal)
  const desk = usePlateDesk(meal, book, params.get('tab') === 'manual' ? { kind: 'own', name: '' } : null)

  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<(typeof GROUPS)[number] | null>(null)

  // A link can bring its moment, and a meal that was laid out or is eaten often.
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) return
    opened.current = true
    if (preset && MEAL_ORDER.includes(preset)) setMeal(preset)
    else if (usePlate.getState().items.length === 0) setMeal(null)
    const fill = params.get('zet')
    if (fill === 'klaar') addAll(plan.open[meal]?.items ?? [])
    if (fill === 'vaak') addAll(book.plates[0]?.items ?? [])
    if (params.size > 0) setParams({}, { replace: true })
  }, [preset, params, setParams, setMeal, addAll, plan, meal, book])

  const heard = useMemo(() => (query.trim() ? book.read(query) : null), [query, book])
  const results = useMemo(() => (query.trim() && !heard ? book.search(query) : []), [query, heard, book])
  const external = useExternalFoods(heard ? '' : query)

  const rows = (foods: PlateFood[], key: string) => (
    <ul className="flex flex-col gap-2">
      {foods.map((f, i) => (
        <li key={`${key}-${i}-${f.name}`}>
          <PickRow {...desk.pickProps(f)} />
        </li>
      ))}
    </ul>
  )

  const allOn = (list: readonly PlateItem[]) => list.length > 0 && list.every((i) => Boolean(desk.onPlate(i)))
  const laidOut = plan.open[meal]
  // What a new family sees before there are habits to learn from.
  const often = book.usual.slice(0, tablet ? 10 : 9)
  const starters = book.library.filter((f) => f.source === 'favorite' && !often.some((h) => h.food.name === f.name))
  const tiles: PlateFood[] = [...often.map((h) => book.find(h.food.name) ?? h.food), ...starters].slice(0, tablet ? 10 : 9)
  const grouped = group ? book.library.filter((f) => group.categories.includes(f.category ?? '')) : []

  const nothing =
    query.trim() !== '' && !heard && results.length === 0 && external.nevo.length === 0 && external.online.length === 0 && !external.searching

  return (
    <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-4 p-4 pt-5 lg:px-7 lg:py-6">
      <header className="flex min-h-[52px] items-center justify-between gap-3 lg:min-h-[60px]">
        <div className="min-w-0">
          <h1 className="comic-heading whitespace-nowrap text-[25px] min-[430px]:text-[30px] lg:text-[34px]">{t('add.title')}</h1>
          <p className="mt-1.5 text-sm font-extrabold leading-[18px] text-muted">{MEAL_QUESTION[meal]}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            aria-label="Heldenhandboek"
            onClick={() => navigate('/library')}
            className="flex h-12 min-w-[48px] items-center justify-center gap-2 rounded-[8px] border-[3px] border-ink bg-white px-2.5 text-[15px] font-black text-ink shadow-[3px_3px_0_#141414] transition active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_#141414] lg:px-4"
          >
            <ComicBook className="h-5 w-5" />
            <span className="lg:hidden">Handboek</span>
            <span className="hidden lg:inline">Heldenhandboek</span>
          </button>
          <button
            type="button"
            aria-label="Sluiten, terug naar Basis"
            onClick={() => navigate('/')}
            className="hidden h-12 w-12 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white text-ink shadow-[3px_3px_0_#141414] transition active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_#141414] lg:flex"
          >
            <ComicCross className="h-[22px] w-[22px]" />
          </button>
        </div>
      </header>

      <div
        className={`flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(340px,382px)] lg:items-start lg:gap-5 lg:pb-0 ${
          items.length > 0 ? 'pb-[104px]' : ''
        }`}
      >
        <div className="flex min-w-0 flex-col gap-4">
          <MomentPicker value={meal} stamped={desk.day.stamped} onChange={setMeal} />

          <div className="flex flex-col gap-2 min-[1180px]:flex-row">
            <div className="min-w-0 flex-1">
              <SearchField value={query} onChange={setQuery} placeholder="Bijv. 2 boterhammen met jam" label={t('lib.search')} />
            </div>
            <div className="grid grid-cols-2 gap-2 min-[1180px]:flex">
              <ToolButton icon={<ComicScanFrame className="h-[22px] w-[22px]" />} onClick={() => navigate('/scan')}>
                Scan
              </ToolButton>
              <ToolButton
                icon={<ComicPencil className="h-[22px] w-[22px]" />}
                onClick={() => desk.show({ kind: 'own', name: heard || results.length > 0 ? '' : query.trim() })}
              >
                Zelf invullen
              </ToolButton>
            </div>
          </div>

          {heard && (
            <Heard
              text={query}
              items={heard}
              onAmount={(food, amount, done) => desk.show({ kind: 'new', food, amount, done })}
              onUnknown={(name) => desk.show({ kind: 'own', name })}
              onAdd={(found, rest) => {
                desk.addItems(found)
                setQuery(rest)
              }}
            />
          )}

          {query.trim() === '' && !group && (
            <>
              {(laidOut || book.plates.length > 0) && (
                <section aria-label="In één tik op je bord" className="grid gap-2.5 min-[600px]:grid-cols-2">
                  {laidOut && (
                    <div className="min-[600px]:col-span-2">
                      <MealCardPick
                        label={`Klaargezet door ${plan.makerOf(laidOut)}`}
                        items={laidOut.items}
                        fuel={planFuel(laidOut)}
                        tone="blue"
                        done={allOn(laidOut.items)}
                        onPick={() => desk.addItems(laidOut.items)}
                      />
                    </div>
                  )}
                  {book.plates.slice(0, 2).map((p) => (
                    <MealCardPick
                      key={p.id}
                      label={p.label}
                      items={p.items}
                      fuel={p.fuel}
                      done={allOn(p.items)}
                      onPick={() => desk.addItems(p.items)}
                    />
                  ))}
                </section>
              )}

              {tiles.length > 0 && (
                <section className="flex flex-col gap-2.5">
                  <GroupLabel aside={tablet ? 'Past = het past nog in je tank van vandaag' : undefined}>
                    {often.length > 0 ? USUAL_TITLE[meal] : t('lib.favorites')}
                  </GroupLabel>
                  <div className="grid grid-cols-3 gap-2.5 min-[600px]:grid-cols-4 min-[1180px]:grid-cols-5">
                    {tiles.map((f) => (
                      <PickTile key={f.name} {...desk.pickProps(f)} />
                    ))}
                  </div>
                </section>
              )}

              <section className="flex flex-col gap-2.5">
                <GroupLabel>Zoek met plaatjes</GroupLabel>
                <div className="grid grid-cols-4 gap-2.5">
                  {GROUPS.map((g) => (
                    <button
                      key={g.label}
                      type="button"
                      onClick={() => {
                        buzz(8)
                        setGroup(g)
                      }}
                      className="flex min-h-[86px] flex-col items-center justify-center gap-1 rounded-[12px] border-[3px] border-ink bg-white px-1 text-center text-[13px] font-black leading-4 shadow-[2px_2px_0_#141414] active:translate-y-[1px]"
                    >
                      <FoodGlyphIcon glyph={g.glyph} className="h-10 w-10" />
                      {g.label}
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {query.trim() === '' && group && (
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setGroup(null)}
                  aria-label="Terug naar alle plaatjes"
                  className="flex h-12 w-12 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white"
                >
                  <ComicArrowLeft className="h-5 w-5" />
                </button>
                <FoodGlyphIcon glyph={group.glyph} className="h-9 w-9" />
                <h2 className="comic-heading text-[28px]">{group.label}</h2>
              </div>
              {rows(grouped, group.label)}
            </section>
          )}

          {results.length > 0 && (
            <section className="flex flex-col gap-2">
              <GroupLabel>Gevonden</GroupLabel>
              {rows(results, 'l')}
            </section>
          )}

          {external.nevo.length > 0 && (
            <section className="flex flex-col gap-2">
              <GroupLabel aside="Officiële lijst, werkt ook zonder internet">Grote voedingslijst</GroupLabel>
              {rows(external.nevo.map(nevoToFood), 'n')}
              <p className="text-right text-[11px] font-bold text-muted">Bron: RIVM, NEVO-online versie 2025/9.0</p>
            </section>
          )}

          {query.trim() !== '' && !heard && (external.searching || external.online.length > 0) && (
            <section className="flex flex-col gap-2">
              <GroupLabel aside={external.searching ? t('common.loading') : undefined}>Uit de supermarkt</GroupLabel>
              {rows(external.online.map(offToFood), 'o')}
            </section>
          )}

          {nothing && (
            <div className="flex flex-col items-center gap-3 rounded-[10px] border-[2.5px] border-dashed border-locked bg-white px-4 py-6 text-center">
              <p className="text-[15px] font-extrabold">Niks gevonden voor &ldquo;{query.trim()}&rdquo;.</p>
              <p className="text-sm font-bold text-muted">Weeg het af en vul het zelf in. Dat telt net zo goed.</p>
              <button type="button" onClick={() => desk.show({ kind: 'own', name: query.trim() })} className="btn-hero !normal-case">
                Zelf invullen
              </button>
            </div>
          )}
        </div>

        <PlateDesk desk={desk} onOwn={() => setQuery('')} />
      </div>
    </div>
  )
}

function ToolButton({ icon, onClick, children }: { icon: ReactNode; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[52px] items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border-[3px] border-ink bg-white px-3 text-[15px] font-black text-ink transition active:translate-y-[1px] min-[1180px]:min-h-[56px]"
    >
      {icon}
      {children}
    </button>
  )
}
