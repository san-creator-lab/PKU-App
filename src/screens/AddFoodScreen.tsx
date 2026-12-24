import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ComicBook,
  ComicCross,
  ComicPencil,
  ComicPlate,
  ComicScanFrame,
  ComicSearch,
  ComicStar,
} from '@/components/ComicIcons'
import { FoodIcon } from '@/components/FoodIcon'
import { ChoiceForm } from '@/components/log/ChoiceForm'
import { EmptyChoice, SidePanel } from '@/components/log/ChoicePanel'
import { FoodRow, FoodTile, GroupLabel } from '@/components/log/FoodCards'
import { LogBar, LogButton } from '@/components/log/LogButton'
import { MissionPicker } from '@/components/log/MissionPicker'
import { PreviewBox } from '@/components/log/PreviewBox'
import { RewardHint } from '@/components/log/RewardHint'
import { SearchField } from '@/components/log/SearchField'
import type { PickedIngredient, SelectableFood } from '@/components/log/types'
import { ServingsSheet } from '@/components/ServingsSheet'
import { useAppStore } from '@/hooks/useAppStore'
import { useDayFuel } from '@/hooks/useDayFuel'
import {
  filterFoods,
  nevoToFood,
  offToFood,
  useExternalFoods,
  useLibraryFoods,
  useRecentFoods,
} from '@/hooks/useFoodSearch'
import { useIsTablet } from '@/hooks/useIsTablet'
import type { MealType } from '@/lib/backend'
import { nl1, parseDecimal } from '@/lib/format'
import { t } from '@/lib/i18n'
import { defaultMealType } from '@/lib/meals'
import { fitsToday, logRewardPreview, previewLog } from '@/lib/preview'

type Tab = 'scan' | 'search' | 'builder' | 'manual'

const VALID_MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']

const MEAL_QUESTION: Record<MealType, string> = {
  breakfast: 'Wat eet je bij het ontbijt?',
  lunch: 'Wat eet je vanmiddag?',
  snack: 'Wat neem je tussendoor?',
  dinner: 'Wat eet je bij het avondeten?',
}

const TABS: Array<{ key: Tab; label: string; short: string; Icon: typeof ComicSearch }> = [
  { key: 'scan', label: 'Scan etiket', short: 'Scan', Icon: ComicScanFrame },
  { key: 'search', label: 'Zoek', short: 'Zoek', Icon: ComicSearch },
  { key: 'builder', label: 'Maaltijd', short: 'Maaltijd', Icon: ComicPlate },
  { key: 'manual', label: 'Zelf invullen', short: 'Zelf', Icon: ComicPencil },
]

interface TabProps {
  tabs: ReactNode
  mealType: MealType
  onMealType: (meal: MealType) => void
}

/**
 * "Brandstof loggen": four ways to log on the left, "Jouw keuze" on the
 * right (tablet) or in a bottom sheet (phone).
 */
export function AddFoodScreen() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const rawTab = params.get('tab')
  const rawMeal = params.get('meal') as MealType | null
  const presetMeal = rawMeal && VALID_MEALS.includes(rawMeal) ? rawMeal : undefined
  const tab: Tab = rawTab === 'manual' || rawTab === 'builder' ? rawTab : 'search'
  // Lives here so the chosen moment survives switching products and tabs.
  const [mealType, setMealType] = useState<MealType>(() => presetMeal ?? defaultMealType())

  const tabs = (
    <div className="grid grid-cols-4 gap-2 lg:gap-2.5" role="tablist" aria-label="Manier van loggen">
      {TABS.map(({ key, label, short, Icon }) => {
        const active = tab === key
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={label}
            onClick={() =>
              key === 'scan'
                ? navigate('/scan?mode=ocr')
                : setParams(presetMeal ? { tab: key, meal: presetMeal } : { tab: key }, { replace: true })
            }
            className={`flex min-h-[60px] flex-col items-center justify-center gap-0.5 rounded-[10px] border-[3px] border-ink px-1 text-[13px] font-black leading-4 text-ink transition active:translate-y-[1px] lg:min-h-[56px] lg:flex-row lg:gap-2 lg:text-[15px] min-[1180px]:text-base ${
              active ? 'bg-comic-yellow shadow-[4px_4px_0_#141414]' : 'bg-white'
            }`}
          >
            <Icon className="h-[22px] w-[22px] shrink-0" />
            <span className="min-[1180px]:hidden">{short}</span>
            <span className="hidden min-[1180px]:inline">{label}</span>
          </button>
        )
      })}
    </div>
  )

  const props: TabProps = { tabs, mealType, onMealType: setMealType }

  return (
    <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-4 p-4 pt-5 lg:px-7 lg:py-6">
      <header className="flex min-h-[52px] items-center justify-between gap-3 lg:min-h-[60px]">
        <div className="min-w-0">
          <h1 className="comic-heading text-[30px] lg:text-[34px]">{t('add.title')}</h1>
          <p className="mt-1.5 text-sm font-extrabold leading-[18px] text-muted">{MEAL_QUESTION[mealType]}</p>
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

      {tab === 'search' && <SearchTab {...props} />}
      {tab === 'builder' && <MealBuilderTab {...props} />}
      {tab === 'manual' && <ManualTab {...props} />}
    </div>
  )
}

/** Two columns on tablets, one flowing column on phones. */
function Columns({ children, panel }: { children: ReactNode; panel: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 pb-[88px] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(340px,382px)] lg:items-start lg:gap-5 lg:pb-0">
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
      {panel}
    </div>
  )
}

// ---------------------------------------------------------------- search --

function SearchTab({ tabs, mealType, onMealType }: TabProps) {
  const isTablet = useIsTablet()
  const navigate = useNavigate()
  const day = useDayFuel()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<SelectableFood | null>(null)
  const searching = query.trim() !== ''

  const library = useLibraryFoods()
  const favorites = library.filter((f) => f.source === 'favorite')
  const recents = useRecentFoods(library, 5)
  const results = searching
    ? filterFoods(library, query, 30)
    : library.filter((f) => f.source !== 'favorite').slice(0, 12)
  const external = useExternalFoods(query)

  const row = (food: SelectableFood, key: string, detail: string) => (
    <li key={key}>
      <FoodRow
        name={food.name}
        category={food.category}
        emoji={food.emoji}
        fuel={food.protein_per_serving}
        fits={fitsToday(day.total, food.protein_per_serving, day.limit)}
        chosen={isTablet && selected?.name === food.name}
        detail={detail}
        onClick={() => setSelected(food)}
      />
    </li>
  )

  const nothing =
    searching &&
    results.length === 0 &&
    external.nevo.length === 0 &&
    external.online.length === 0 &&
    !external.searching

  return (
    <Columns
      panel={
        isTablet ? (
          <SidePanel label="Jouw keuze">
            {selected ? (
              <ChoiceForm
                key={selected.name}
                food={selected}
                mealType={mealType}
                onMealType={onMealType}
                onDone={() => navigate('/')}
              />
            ) : (
              <EmptyChoice title="Jouw keuze" text="Kies iets uit de lijst. Dan zie je hier wat het met je tank doet." />
            )}
          </SidePanel>
        ) : (
          <ServingsSheet
            food={selected}
            onClose={() => setSelected(null)}
            mealType={mealType}
            onMealType={onMealType}
          />
        )
      }
    >
      {tabs}
      <SearchField value={query} onChange={setQuery} placeholder="Zoek eten of merkproduct…" label={t('lib.search')} />

      {!searching && (
        <>
          <section className="flex flex-col gap-2">
            <GroupLabel aside={isTablet ? 'Past = het past nog in je tank van vandaag' : undefined}>
              {t('lib.favorites')}
            </GroupLabel>
            {favorites.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 min-[600px]:grid-cols-3">
                {favorites.slice(0, 6).map((f) => (
                  <FoodTile
                    key={f.name}
                    name={f.name}
                    category={f.category}
                    emoji={f.emoji}
                    fuel={f.protein_per_serving}
                    fits={fitsToday(day.total, f.protein_per_serving, day.limit)}
                    chosen={isTablet && selected?.name === f.name}
                    onClick={() => setSelected(f)}
                  />
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/library')}
                className="flex min-h-[64px] items-center gap-3 rounded-[10px] border-[2.5px] border-dashed border-locked bg-white/70 px-4 text-left text-sm font-extrabold leading-5 text-ink"
              >
                <ComicStar className="h-7 w-7 shrink-0" />
                Geef je favoriete eten een ster in het Handboek. Dan staat het hier.
              </button>
            )}
          </section>

          {recents.length > 0 && (
            <section className="flex flex-col gap-2">
              <GroupLabel>{t('lib.recent')}</GroupLabel>
              <ul className="flex flex-col gap-2">
                {recents.map((f) => row(f, `r-${f.name}`, f.serving_description || '1 portie'))}
              </ul>
            </section>
          )}
        </>
      )}

      {results.length > 0 && (
        <section className="flex flex-col gap-2">
          <GroupLabel>{searching ? 'Gevonden' : 'Uit het handboek'}</GroupLabel>
          <ul className="flex flex-col gap-2">
            {results.map((f) => row(f, `l-${f.name}`, f.serving_description || '1 portie'))}
          </ul>
          {!searching && (
            <button
              type="button"
              onClick={() => navigate('/library')}
              className="min-h-[48px] text-center text-sm font-black text-ink underline underline-offset-2"
            >
              Meer in het Heldenhandboek
            </button>
          )}
        </section>
      )}

      {external.nevo.length > 0 && (
        <section className="flex flex-col gap-2">
          <GroupLabel aside="Officiële lijst, werkt ook zonder internet">Grote voedingslijst</GroupLabel>
          <ul className="flex flex-col gap-2">
            {external.nevo.map((item) => row(nevoToFood(item), `n-${item.nevoCode}`, `per 100 g · ${item.group}`))}
          </ul>
          <p className="text-right text-[11px] font-bold text-muted">Bron: RIVM, NEVO-online versie 2025/9.0</p>
        </section>
      )}

      {searching && (external.searching || external.online.length > 0) && (
        <section className="flex flex-col gap-2">
          <GroupLabel aside={external.searching ? t('common.loading') : undefined}>Uit de supermarkt</GroupLabel>
          <ul className="flex flex-col gap-2">
            {external.online.map((item) =>
              row(offToFood(item), `o-${item.code}-${item.name}`, item.serving_description),
            )}
          </ul>
        </section>
      )}

      {nothing && (
        <div className="flex flex-col items-center gap-3 rounded-[10px] border-[2.5px] border-dashed border-locked bg-white px-4 py-6 text-center">
          <p className="text-[15px] font-extrabold">Niks gevonden voor &ldquo;{query.trim()}&rdquo;.</p>
          <p className="text-sm font-bold text-muted">Weeg het af en vul het zelf in. Dat telt net zo goed.</p>
          <button
            type="button"
            onClick={() => navigate(`/add?tab=manual&meal=${mealType}`)}
            className="btn-hero !normal-case"
          >
            Zelf invullen
          </button>
        </div>
      )}
    </Columns>
  )
}

// --------------------------------------------------------- meal builder --

function MealBuilderTab({ tabs, mealType, onMealType }: TabProps) {
  const isTablet = useIsTablet()
  const addEntry = useAppStore((s) => s.addEntry)
  const addCustomFood = useAppStore((s) => s.addCustomFood)
  const navigate = useNavigate()
  const day = useDayFuel()
  const library = useLibraryFoods()

  const [items, setItems] = useState<Array<PickedIngredient & { id: string }>>([])
  const [query, setQuery] = useState('')
  const [picking, setPicking] = useState<SelectableFood | null>(null)
  const [mealName, setMealName] = useState('')
  const [saveAsRecipe, setSaveAsRecipe] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const candidates = filterFoods(library, query, query.trim() ? 14 : isTablet ? 10 : 6)
  const totalFuel = Math.round(items.reduce((sum, it) => sum + it.protein_grams, 0) * 10) / 10
  const autoName = items.map((i) => i.name).join(' + ')

  async function submitMeal() {
    if (items.length === 0 || busy) return
    setBusy(true)
    setFailed(false)
    try {
      const finalName = (mealName.trim() || autoName).slice(0, 80)
      if (saveAsRecipe) {
        await addCustomFood({
          name: finalName,
          protein_per_100g: 0,
          protein_per_serving: totalFuel,
          serving_description: items
            .map((i) => `${i.name} (${i.detail})`)
            .join(', ')
            .slice(0, 120),
          category: 'Samengesteld',
          emoji: '🍱',
          is_favorite: true,
        })
      }
      await addEntry({
        food_name: finalName,
        protein_grams: totalFuel,
        meal_type: mealType,
        source: 'library',
      })
      navigate('/')
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  function addItem(picked: PickedIngredient) {
    setItems((prev) => [...prev, { ...picked, id: crypto.randomUUID() }])
    setQuery('')
  }

  const plate = (
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex min-h-[52px] items-center gap-2.5 rounded-[10px] border-2 border-ink bg-white pl-2"
        >
          <FoodIcon name={item.name} category={item.category} emoji={item.emoji} size="sm" className="!border-0" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-black leading-[18px]">{item.name}</span>
            <span className="block truncate text-xs font-bold text-muted">{item.detail}</span>
          </span>
          <span className="comic-heading text-xl tabular-nums">{nl1(item.protein_grams)}</span>
          <button
            type="button"
            className="flex h-12 w-12 shrink-0 items-center justify-center text-ink"
            onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
            aria-label={`Verwijder ${item.name}`}
          >
            <ComicCross className="h-4 w-4" />
          </button>
        </li>
      ))}
    </ul>
  )

  const finish = (
    <>
      <PreviewBox preview={previewLog(day.total, totalFuel, day.limit)} />
      <MissionPicker value={mealType} stamped={day.stamped} onChange={onMealType} />
      <div className="flex flex-col gap-2">
        <input
          className="input-hero !text-base"
          value={mealName}
          onChange={(e) => setMealName(e.target.value)}
          placeholder={`Naam, bijv. ${autoName.slice(0, 32)}`}
          maxLength={80}
          aria-label="Naam van de maaltijd of het recept"
        />
        <label className="flex min-h-[48px] cursor-pointer items-center gap-3 text-sm font-extrabold">
          <input
            type="checkbox"
            className="h-6 w-6 shrink-0 accent-[#141414]"
            checked={saveAsRecipe}
            onChange={(e) => setSaveAsRecipe(e.target.checked)}
          />
          Bewaar bij mijn powerfoods
        </label>
      </div>
    </>
  )

  const submit = (
    <>
      {failed && (
        <p role="alert" className="text-center text-sm font-extrabold text-red-text">
          Loggen lukte niet. Probeer het nog eens!
        </p>
      )}
      <LogBar ready fuel={totalFuel} meal={mealType}>
        <LogButton busy={busy} onClick={() => void submitMeal()} />
      </LogBar>
      <RewardHint
        reward={logRewardPreview({ source: 'library', meal: mealType, stamped: day.stamped, tokens: day.tokens })}
      />
    </>
  )

  return (
    <Columns
      panel={
        isTablet ? (
          <SidePanel label="Jouw bord">
            {picking ? (
              <>
                <button
                  type="button"
                  onClick={() => setPicking(null)}
                  className="-mt-2 mb-1 flex min-h-[48px] items-center self-start text-sm font-black underline underline-offset-2"
                >
                  Terug naar je bord
                </button>
                <ChoiceForm
                  key={picking.name}
                  food={picking}
                  mealType={mealType}
                  onMealType={onMealType}
                  pendingFuel={totalFuel}
                  onPickIngredient={addItem}
                  onDone={() => setPicking(null)}
                />
              </>
            ) : items.length === 0 ? (
              <EmptyChoice title="Je bord is leeg" text="Kies links wat er op je bord ligt. Je telt het zo bij elkaar op." />
            ) : (
              <>
                <div className="log-scroll flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto pb-4">
                  <h2 className="comic-heading text-[26px]">Op je bord</h2>
                  {plate}
                  {finish}
                </div>
                <div className="shrink-0 space-y-2.5 pt-1">{submit}</div>
              </>
            )}
          </SidePanel>
        ) : (
          <>
            {items.length > 0 && (
              <section
                aria-label="Je maaltijd loggen"
                className="flex flex-col gap-3.5 rounded-[14px] border-[3px] border-ink bg-white p-4 shadow-[4px_4px_0_#141414]"
              >
                {finish}
                {submit}
              </section>
            )}
            <ServingsSheet
              food={picking}
              onClose={() => setPicking(null)}
              onPickIngredient={addItem}
              pendingFuel={totalFuel}
            />
          </>
        )
      }
    >
      {tabs}
      {!isTablet && (
        <section className="flex flex-col gap-2">
          <GroupLabel aside={items.length > 0 ? `Samen ${nl1(totalFuel)}` : undefined}>Op je bord</GroupLabel>
          {items.length > 0 ? (
            plate
          ) : (
            <p className="rounded-[10px] border-[2.5px] border-dashed border-locked bg-white/70 px-4 py-3.5 text-sm font-extrabold leading-5">
              Nog leeg. Kies hieronder wat er op je bord ligt.
            </p>
          )}
        </section>
      )}
      <SearchField value={query} onChange={setQuery} placeholder="Zoek iets voor op je bord…" label="Ingrediënt zoeken" />
      <ul className="flex flex-col gap-2">
        {candidates.map((f) => (
          <li key={f.name}>
            <FoodRow
              name={f.name}
              category={f.category}
              emoji={f.emoji}
              fuel={f.protein_per_serving}
              fits={fitsToday(day.total + totalFuel, f.protein_per_serving, day.limit)}
              chosen={isTablet && picking?.name === f.name}
              detail={f.serving_description || '1 portie'}
              onClick={() => setPicking(f)}
            />
          </li>
        ))}
        {candidates.length === 0 && (
          <li className="rounded-[10px] border-[2.5px] border-dashed border-locked bg-white px-4 py-5 text-center text-sm font-extrabold">
            Niks gevonden. Probeer een ander woord.
          </li>
        )}
      </ul>
    </Columns>
  )
}

// ---------------------------------------------------------- manual & scale --

function ManualTab({ tabs, mealType, onMealType }: TabProps) {
  const isTablet = useIsTablet()
  const addEntry = useAppStore((s) => s.addEntry)
  const navigate = useNavigate()
  const day = useDayFuel()
  const [calcMode, setCalcMode] = useState<'direct' | 'scale'>('scale')
  const [name, setName] = useState('')
  const [grams, setGrams] = useState('')
  const [per100, setPer100] = useState('')
  const [weight, setWeight] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const direct = parseDecimal(grams)
  const label100 = parseDecimal(per100)
  const weighed = parseDecimal(weight)

  const scaled =
    Number.isFinite(label100) && label100 >= 0 && Number.isFinite(weighed) && weighed > 0
      ? Math.round(((label100 * weighed) / 100) * 10) / 10
      : null
  const fuel = calcMode === 'scale' ? scaled : Number.isFinite(direct) ? Math.round(direct * 10) / 10 : null
  const valid = fuel !== null && fuel >= 0 && fuel <= 99

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid || fuel === null || busy) return
    setBusy(true)
    setError(null)
    try {
      await addEntry({
        food_name:
          calcMode === 'scale'
            ? `${name.trim() || 'Afgewogen portie'} (${weight.replace('.', ',')} g)`
            : name.trim(),
        protein_grams: fuel,
        meal_type: mealType,
        source: 'manual',
      })
      navigate('/')
    } catch {
      setError('Loggen lukte niet. Probeer het nog eens!')
      setBusy(false)
    }
  }

  const panelBody = (
    <>
      <MissionPicker value={mealType} stamped={day.stamped} onChange={onMealType} />
      <PreviewBox preview={previewLog(day.total, valid ? (fuel ?? 0) : 0, day.limit)} />
    </>
  )
  const panelFoot = (
    <>
      {error && (
        <p className="text-center text-sm font-extrabold text-red-text" role="alert">
          {error}
        </p>
      )}
      <LogBar ready={valid} fuel={fuel ?? 0} meal={mealType}>
        <LogButton type="submit" form="manual-log" busy={busy} disabled={!valid} />
      </LogBar>
      <RewardHint
        reward={logRewardPreview({ source: 'manual', meal: mealType, stamped: day.stamped, tokens: day.tokens })}
      />
    </>
  )

  return (
    <Columns
      panel={
        isTablet ? (
          <SidePanel label="Jouw keuze">
            <div className="log-scroll flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto pb-4">
              <div>
                <h2 className="text-lg font-black leading-[22px]">{name.trim() || 'Zelf ingevuld'}</h2>
                <p className="mt-2 flex items-baseline gap-2">
                  <span className="comic-heading text-[64px] tabular-nums">
                    {valid && fuel !== null ? nl1(fuel) : '–'}
                  </span>
                  <span className="text-sm font-extrabold text-muted">brandstof erbij</span>
                </p>
              </div>
              {panelBody}
            </div>
            <div className="shrink-0 space-y-2.5 pt-1">{panelFoot}</div>
          </SidePanel>
        ) : (
          <section
            aria-label="Jouw keuze"
            className="flex flex-col gap-3.5 rounded-[14px] border-[3px] border-ink bg-white p-4 shadow-[4px_4px_0_#141414]"
          >
            {panelBody}
            {panelFoot}
          </section>
        )
      }
    >
      {tabs}
      <form id="manual-log" onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Manier van invullen">
          {(
            [
              ['scale', 'Weegschaal'],
              ['direct', 'Direct brandstof'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={calcMode === key}
              onClick={() => setCalcMode(key)}
              className={`min-h-[48px] rounded-[8px] border-[2.5px] border-ink px-2 text-[15px] font-black transition ${
                calcMode === key ? 'bg-ink text-white' : 'bg-white text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {calcMode === 'scale' ? (
          <div className="rounded-[14px] border-[3px] border-ink bg-white p-4 shadow-[4px_4px_0_#141414]">
            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
              <NumberField
                id="m-per100"
                label="Op het etiket"
                hint="per 100 g"
                placeholder="2,4"
                value={per100}
                onChange={setPer100}
              />
              <span className="comic-heading pb-7 text-3xl text-muted" aria-hidden="true">
                ×
              </span>
              <NumberField
                id="m-weight"
                label="Weegschaal"
                hint="gram eten"
                placeholder="65"
                value={weight}
                onChange={setWeight}
              />
            </div>
            <div className="mt-3 flex items-center justify-between rounded-[10px] border-[2.5px] border-ink bg-comic-yellow px-4 py-2.5">
              <span className="text-sm font-black">Zoveel brandstof is dat</span>
              <strong className="comic-heading text-[40px] tabular-nums">{scaled !== null ? nl1(scaled) : '–'}</strong>
            </div>
          </div>
        ) : (
          <div className="rounded-[14px] border-[3px] border-ink bg-white p-4 text-center shadow-[4px_4px_0_#141414]">
            <label className="log-label block" htmlFor="m-grams">
              Hoeveel brandstof zit erin?
            </label>
            <input
              id="m-grams"
              className="comic-heading mx-auto mt-2 block h-[88px] w-[200px] rounded-[10px] border-[2.5px] border-dashed border-locked bg-white text-center text-[64px] italic tabular-nums placeholder:text-line-soft focus:border-solid focus:border-ink focus:outline-none"
              inputMode="decimal"
              placeholder="0,0"
              value={grams}
              onChange={(e) => setGrams(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5))}
            />
          </div>
        )}

        <div>
          <label className="log-label mb-1.5 block" htmlFor="m-name">
            {t('add.foodName')} <span className="text-muted">(mag leeg)</span>
          </label>
          <input
            id="m-name"
            className="input-hero"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Bijv. rijstwafel met jam"
            maxLength={80}
          />
        </div>
      </form>
    </Columns>
  )
}

function NumberField({
  id,
  label,
  hint,
  placeholder,
  value,
  onChange,
}: {
  id: string
  label: string
  hint: string
  placeholder: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="text-center">
      <label className="log-label block" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="comic-heading mt-1.5 block h-16 w-full rounded-[10px] border-[2.5px] border-ink bg-white text-center text-[36px] italic tabular-nums placeholder:text-line-soft focus:bg-paper-calm focus:outline-none"
        inputMode="decimal"
        placeholder={placeholder}
        value={value}
        aria-describedby={`${id}-hint`}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 6))}
      />
      <span id={`${id}-hint`} className="mt-1 block text-xs font-bold leading-4 text-muted">
        {hint}
      </span>
    </div>
  )
}
