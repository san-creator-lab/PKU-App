import { motion } from 'framer-motion'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ServingsSheet,
  type PickedIngredient,
  type SelectableFood,
} from '@/components/ServingsSheet'
import { defaultMealType } from '@/lib/meals'
import { useAppStore } from '@/hooks/useAppStore'
import type { MealType } from '@/lib/backend'
import { MEAL_EMOJI, MEAL_LABELS, t } from '@/lib/i18n'
import { searchNevoFoods, type NevoFood } from '@/lib/nevo'
import { searchOpenFoodFacts, type OffProduct } from '@/lib/openfoodfacts'

type Tab = 'scan' | 'search' | 'builder' | 'manual'

const VALID_MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']

export function AddFoodScreen() {
  const [params, setParams] = useSearchParams()
  const rawTab = params.get('tab') as Tab | null
  const rawMeal = params.get('meal') as MealType | null
  const presetMeal = rawMeal && VALID_MEALS.includes(rawMeal) ? rawMeal : undefined
  const tab: Tab =
    rawTab === 'manual' || rawTab === 'builder' || rawTab === 'search' ? rawTab : 'search'
  const navigate = useNavigate()

  return (
    <div className="flex flex-col gap-4 p-4 pt-5">
      <div className="flex items-center justify-between gap-2">
        <h1 className="comic-heading text-3xl text-ink">{t('add.title')}</h1>
        <div className="flex items-center gap-1.5">
          {presetMeal && (
            <span className="rounded-[6px] border-2 border-ink bg-comic-yellow px-2.5 py-1 font-display text-xs font-black text-ink shadow-comic-sm">
              {MEAL_EMOJI[presetMeal]} {t(MEAL_LABELS[presetMeal])}
            </span>
          )}
          <button
            type="button"
            onClick={() => navigate('/library')}
            className="rounded-[6px] border-2 border-ink bg-white px-2.5 py-1 font-display text-xs font-black text-ink shadow-comic-sm"
          >
            📖 Handboek
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1 rounded-hero border-[3px] border-ink bg-white p-1 shadow-comic-sm" role="tablist">
        {(
          [
            ['scan', '📊 Scan'],
            ['search', '🔎 Zoek'],
            ['builder', '🍱 Maaltijd'],
            ['manual', '⚖️ Zelf'],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            className={`min-h-[44px] rounded-[6px] px-1 font-display text-xs font-black transition ${
              tab === key ? 'border-2 border-ink bg-comic-yellow text-ink' : 'text-stone-600'
            }`}
            onClick={() =>
              key === 'scan'
                ? navigate('/scan')
                : setParams(presetMeal ? { tab: key, meal: presetMeal } : { tab: key })
            }
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'search' && <SearchTab presetMeal={presetMeal} />}
      {tab === 'builder' && <MealBuilderTab presetMeal={presetMeal} />}
      {tab === 'manual' && <ManualTab presetMeal={presetMeal} />}
    </div>
  )
}

// ---------------------------------------------------------------- search --

function SearchTab({ presetMeal }: { presetMeal?: MealType }) {
  const foods = useAppStore((s) => s.foods)
  const customFoods = useAppStore((s) => s.customFoods)
  const entries = useAppStore((s) => s.entries)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<SelectableFood | null>(null)
  const [nevoResults, setNevoResults] = useState<NevoFood[]>([])
  const [onlineResults, setOnlineResults] = useState<OffProduct[]>([])
  const [searchingOnline, setSearchingOnline] = useState(false)

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setNevoResults([])
      setOnlineResults([])
      setSearchingOnline(false)
      return
    }
    let cancelled = false
    void searchNevoFoods(q, 20).then((items) => {
      if (!cancelled) setNevoResults(items)
    })
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      setSearchingOnline(true)
      void searchOpenFoodFacts(q, ctrl.signal).then((items) => {
        if (!ctrl.signal.aborted) {
          setOnlineResults(items)
          setSearchingOnline(false)
        }
      })
    }, 350)
    return () => {
      cancelled = true
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [query])

  const favorites = useMemo(
    () => customFoods.filter((f) => f.is_favorite),
    [customFoods],
  )

  const recents = useMemo(() => {
    const seen = new Set<string>()
    const result: SelectableFood[] = []
    for (const e of [...entries].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
      const key = e.food_name.toLowerCase()
      if (!e.food_name || seen.has(key)) continue
      seen.add(key)
      result.push({
        name: e.food_name,
        protein_per_serving: Number(e.protein_grams),
        protein_per_100g: 0,
        serving_description: 'zoals vorige keer',
        emoji: '🕐',
        source: 'library',
      })
      if (result.length >= 6) break
    }
    return result
  }, [entries])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const all: SelectableFood[] = [
      ...customFoods.map((f) => ({
        name: f.name,
        protein_per_serving: Number(f.protein_per_serving),
        protein_per_100g: Number(f.protein_per_100g),
        serving_description: f.serving_description,
        emoji: f.emoji ?? '⭐',
        source: 'library' as const,
      })),
      ...foods.map((f) => ({
        name: f.name,
        protein_per_serving: Number(f.protein_per_serving),
        protein_per_100g: Number(f.protein_per_100g),
        serving_description: f.serving_description,
        emoji: f.emoji,
        source: 'library' as const,
      })),
    ]
    if (!q) return all.slice(0, 30)
    return all.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 30)
  }, [foods, customFoods, query])

  return (
    <div className="flex flex-col gap-3">
      <input
        className="input-hero"
        type="search"
        placeholder="Zoek eten of merkproduct…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label={t('lib.search')}
        autoFocus
      />

      {!query && (favorites.length > 0 || recents.length > 0) && (
        <div className="flex flex-col gap-2">
          {favorites.length > 0 && (
            <div>
              <h3 className="mb-1 text-sm font-semibold text-gold-400">
                ⭐ {t('lib.favorites')}
              </h3>
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
                {favorites.map((f) => (
                  <button
                    key={f.id}
                    className="glass-card min-h-[48px] shrink-0 px-3 py-2 text-left"
                    onClick={() =>
                      setSelected({
                        name: f.name,
                        protein_per_serving: Number(f.protein_per_serving),
                        protein_per_100g: Number(f.protein_per_100g),
                        serving_description: f.serving_description,
                        emoji: f.emoji ?? '⭐',
                        source: 'favorite',
                      })
                    }
                  >
                    <span aria-hidden="true">{f.emoji ?? '⭐'}</span>{' '}
                    <span className="font-display text-sm">{f.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {recents.length > 0 && (
            <div>
              <h3 className="mb-1 text-sm font-semibold text-electric-400">
                🕐 {t('lib.recent')}
              </h3>
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
                {recents.map((f) => (
                  <button
                    key={f.name}
                    className="glass-card min-h-[48px] shrink-0 px-3 py-2 text-left"
                    onClick={() => setSelected(f)}
                  >
                    <span className="font-display text-sm">{f.name}</span>{' '}
                    <span className="text-xs text-slate-400">
                      {f.protein_per_serving.toFixed(1).replace('.', ',')} g
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <ul className="flex flex-col gap-2">
        {results.map((f, i) => (
          <motion.li
            key={`${f.name}-${i}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i * 0.02, 0.3) }}
          >
            <button
              className="glass-card flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-left"
              onClick={() => setSelected(f)}
            >
              <span className="text-2xl" aria-hidden="true">{f.emoji ?? '🍽️'}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display font-medium">{f.name}</span>
                <span className="block truncate text-xs text-slate-400">
                  {f.serving_description}
                  {f.protein_per_100g > 0
                    ? ` · ${f.protein_per_100g.toFixed(1).replace('.', ',')} g /100g`
                    : ''}
                </span>
              </span>
              <span className="font-display font-semibold text-electric-400">
                {f.protein_per_serving.toFixed(1).replace('.', ',')} g
              </span>
            </button>
          </motion.li>
        ))}
        {results.length === 0 && nevoResults.length === 0 && !searchingOnline && onlineResults.length === 0 && (
          <li className="glass-card p-4 text-center text-slate-400">
            Niks gevonden. Probeer de weegschaal onder &ldquo;⚖️ Zelf&rdquo;!
          </li>
        )}
      </ul>

      {query.trim().length >= 2 && nevoResults.length > 0 && (
        <div className="mt-1 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xs font-black text-comic-blue">
              🇳🇱 RIVM NEVO 2025 (officieel · offline)
            </h3>
            <span className="text-[11px] font-bold text-stone-500">
              per 100 g
            </span>
          </div>
          <ul className="flex flex-col gap-2">
            {nevoResults.map((item) => (
              <li key={item.nevoCode}>
                <button
                  className="glass-card flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-left"
                  onClick={() =>
                    setSelected({
                      name: item.name,
                      protein_per_serving: item.protein_per_serving,
                      protein_per_100g: item.protein_per_100g,
                      serving_description: item.serving_description,
                      emoji: item.emoji,
                      source: 'library',
                    })
                  }
                >
                  <span className="text-2xl" aria-hidden="true">{item.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display font-medium">{item.name}</span>
                    <span className="block truncate text-xs text-slate-400">
                      {item.group} · NEVO #{item.nevoCode}
                    </span>
                  </span>
                  <span className="font-display font-semibold text-electric-400">
                    {item.protein_per_100g.toFixed(1).replace('.', ',')} g
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="text-right text-[10px] font-bold text-stone-500">
            Bron: RIVM, NEVO-online versie 2025/9.0
          </p>
        </div>
      )}

      {query.trim().length >= 2 && (searchingOnline || onlineResults.length > 0) && (
        <div className="mt-1 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xs font-semibold text-electric-400">
              🌍 Supermarktproducten (Open Food Facts)
            </h3>
            {searchingOnline && <span className="text-xs text-slate-400">{t('common.loading')}</span>}
          </div>
          <ul className="flex flex-col gap-2">
            {onlineResults.map((item) => (
              <li key={`${item.code}-${item.name}`}>
                <button
                  className="glass-card flex min-h-[56px] w-full items-center gap-3 border-electric-500/20 px-4 py-2 text-left"
                  onClick={() =>
                    setSelected({
                      name: item.name,
                      protein_per_serving: item.protein_per_serving,
                      protein_per_100g: item.protein_per_100g,
                      serving_description: item.serving_description,
                      emoji: item.emoji,
                      source: 'library',
                    })
                  }
                >
                  <span className="text-2xl" aria-hidden="true">{item.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display font-medium">{item.name}</span>
                    <span className="block truncate text-xs text-slate-400">
                      {item.serving_description} · {item.protein_per_100g.toFixed(1).replace('.', ',')} g /100g
                    </span>
                  </span>
                  <span className="font-display font-semibold text-electric-400">
                    {item.protein_per_serving.toFixed(1).replace('.', ',')} g
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ServingsSheet
        food={selected}
        onClose={() => setSelected(null)}
        initialMealType={presetMeal}
      />
    </div>
  )
}

// --------------------------------------------------------- meal builder --

function MealBuilderTab({ presetMeal }: { presetMeal?: MealType }) {
  const foods = useAppStore((s) => s.foods)
  const customFoods = useAppStore((s) => s.customFoods)
  const addEntry = useAppStore((s) => s.addEntry)
  const addCustomFood = useAppStore((s) => s.addCustomFood)
  const navigate = useNavigate()

  const [items, setItems] = useState<Array<PickedIngredient & { id: string }>>([])
  const [query, setQuery] = useState('')
  const [picking, setPicking] = useState<SelectableFood | null>(null)
  const [mealName, setMealName] = useState('')
  const [saveAsRecipe, setSaveAsRecipe] = useState(false)
  const [mealType, setMealType] = useState<MealType>(presetMeal ?? defaultMealType())
  const [busy, setBusy] = useState(false)

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase()
    const all: SelectableFood[] = [
      ...customFoods.map((f) => ({
        name: f.name,
        protein_per_serving: Number(f.protein_per_serving),
        protein_per_100g: Number(f.protein_per_100g),
        serving_description: f.serving_description,
        emoji: f.emoji ?? '⭐',
        source: 'library' as const,
      })),
      ...foods.map((f) => ({
        name: f.name,
        protein_per_serving: Number(f.protein_per_serving),
        protein_per_100g: Number(f.protein_per_100g),
        serving_description: f.serving_description,
        emoji: f.emoji,
        source: 'library' as const,
      })),
    ]
    if (!q) return all.slice(0, 8)
    return all.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 12)
  }, [foods, customFoods, query])

  const totalFuel = useMemo(
    () => Math.round(items.reduce((sum, it) => sum + it.protein_grams, 0) * 10) / 10,
    [items],
  )

  const autoSummary = useMemo(
    () => items.map((i) => i.name).join(' + '),
    [items],
  )

  async function submitMeal() {
    if (items.length === 0) return
    setBusy(true)
    try {
      const finalName = mealName.trim() || autoSummary || 'Samengestelde maaltijd'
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
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="glass-card flex flex-col gap-2.5 p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg">🍱 Jouw maaltijd / recept</h2>
          <span className="rounded-full bg-electric-500/20 px-3 py-1 font-display text-sm font-bold text-electric-300">
            Totaal: {totalFuel.toFixed(1).replace('.', ',')} g
          </span>
        </div>

        {items.length === 0 ? (
          <p className="text-sm text-slate-400">
            Zoek hieronder ingrediënten (met porties óf op de weegschaal) om een bord of recept samen te stellen!
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-2 rounded-hero bg-white/5 px-3 py-2 text-sm"
              >
                <span aria-hidden="true">{item.emoji}</span>
                <span className="min-w-0 flex-1 truncate">
                  <strong className="font-display font-medium">{item.name}</strong>{' '}
                  <span className="text-xs text-slate-400">({item.detail})</span>
                </span>
                <span className="font-display font-semibold text-electric-400">
                  {item.protein_grams.toFixed(1).replace('.', ',')} g
                </span>
                <button
                  type="button"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:text-hero-400"
                  onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                  aria-label={`Verwijder ${item.name}`}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Add ingredients */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-slate-300" htmlFor="mb-search">
          ➕ Ingrediënt zoeken &amp; afwegen
        </label>
        <input
          id="mb-search"
          className="input-hero"
          type="search"
          placeholder="Typ bijv. friet, appelmoes, broccoli…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="flex max-h-56 flex-col gap-1.5 overflow-y-auto pr-1">
          {candidates.map((f, idx) => (
            <button
              key={`${f.name}-${idx}`}
              type="button"
              className="glass-card flex min-h-[48px] items-center gap-2.5 px-3 py-1.5 text-left text-sm"
              onClick={() => setPicking(f)}
            >
              <span className="text-xl" aria-hidden="true">{f.emoji ?? '🍽️'}</span>
              <span className="min-w-0 flex-1 truncate font-display">{f.name}</span>
              <span className="text-xs text-slate-400">
                {f.protein_per_serving.toFixed(1).replace('.', ',')} g
              </span>
              <span className="rounded-full bg-electric-500/20 px-2 py-0.5 text-xs font-bold text-electric-300">
                + Kies
              </span>
            </button>
          ))}
        </div>
      </div>

      {items.length > 0 && (
        <div className="flex flex-col gap-3">
          <input
            className="input-hero"
            value={mealName}
            onChange={(e) => setMealName(e.target.value)}
            placeholder={`Naam (bijv. ${autoSummary.slice(0, 32)})`}
            maxLength={80}
            aria-label="Naam van de maaltijd of het recept"
          />

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-hero bg-white/5 px-3 py-2 text-sm text-slate-200">
            <input
              type="checkbox"
              className="h-5 w-5 accent-cyan-400"
              checked={saveAsRecipe}
              onChange={(e) => setSaveAsRecipe(e.target.checked)}
            />
            <span>⭐ Bewaar ook als vast gerecht / recept in het handboek</span>
          </label>

          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t('add.mealType')}>
            {(Object.keys(MEAL_LABELS) as MealType[]).map((mt) => (
              <button
                key={mt}
                type="button"
                role="radio"
                aria-checked={mealType === mt}
                className={`flex min-h-[64px] flex-col items-center justify-center rounded-hero border-2 p-1 transition ${
                  mealType === mt ? 'border-gold-500 bg-gold-500/15' : 'border-white/15 bg-white/5'
                }`}
                onClick={() => setMealType(mt)}
              >
                <span className="text-xl" aria-hidden="true">{MEAL_EMOJI[mt]}</span>
                <span className="text-[10px] font-semibold leading-tight text-slate-300">
                  {t(MEAL_LABELS[mt])}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn-hero text-lg"
            disabled={busy}
            onClick={() => void submitMeal()}
          >
            {busy
              ? t('common.loading')
              : `+${totalFuel.toFixed(1).replace('.', ',')} brandstof — Loggen!`}
          </button>
        </div>
      )}

      <ServingsSheet
        food={picking}
        onClose={() => setPicking(null)}
        onPickIngredient={(picked) => {
          setItems((prev) => [...prev, { ...picked, id: crypto.randomUUID() }])
          setQuery('')
        }}
      />
    </div>
  )
}

// ---------------------------------------------------------------- manual & scale --

function ManualTab({ presetMeal }: { presetMeal?: MealType }) {
  const addEntry = useAppStore((s) => s.addEntry)
  const navigate = useNavigate()
  const [calcMode, setCalcMode] = useState<'direct' | 'scale'>('scale')
  const [name, setName] = useState('')
  const [grams, setGrams] = useState('')
  const [per100, setPer100] = useState('')
  const [weight, setWeight] = useState('')
  const [mealType, setMealType] = useState<MealType>(presetMeal ?? defaultMealType())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parsedDirect = Number(grams.replace(',', '.'))
  const parsedPer100 = Number(per100.replace(',', '.'))
  const parsedWeight = Number(weight.replace(',', '.'))

  const scaleResult =
    per100 !== '' &&
    weight !== '' &&
    Number.isFinite(parsedPer100) &&
    parsedPer100 >= 0 &&
    Number.isFinite(parsedWeight) &&
    parsedWeight > 0
      ? Math.round(((parsedPer100 * parsedWeight) / 100) * 10) / 10
      : null

  const finalGrams = calcMode === 'scale' ? scaleResult : parsedDirect
  const valid =
    finalGrams !== null &&
    (calcMode === 'scale' || grams !== '') &&
    !Number.isNaN(finalGrams) &&
    finalGrams >= 0 &&
    finalGrams <= 99

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid || finalGrams === null) return
    setBusy(true)
    setError(null)
    try {
      const label =
        calcMode === 'scale' && weight.trim()
          ? `${name.trim() || 'Afgewogen portie'} (${weight.replace('.', ',')} g)`
          : name.trim()
      await addEntry({
        food_name: label,
        protein_grams: Math.round(finalGrams * 10) / 10,
        meal_type: mealType,
        source: 'manual',
      })
      navigate('/')
    } catch {
      setError('Loggen lukte niet. Probeer het nog eens!')
      setBusy(false)
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <div className="grid grid-cols-2 gap-1 rounded-hero border-[3px] border-ink bg-white p-1 shadow-comic-sm" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={calcMode === 'scale'}
          className={`min-h-[42px] rounded-[6px] font-display text-xs font-black transition ${
            calcMode === 'scale' ? 'border-2 border-ink bg-comic-yellow text-ink' : 'text-stone-600'
          }`}
          onClick={() => setCalcMode('scale')}
        >
          ⚖️ Weegschaal-rekentool
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={calcMode === 'direct'}
          className={`min-h-[42px] rounded-[6px] font-display text-xs font-black transition ${
            calcMode === 'direct' ? 'border-2 border-ink bg-comic-yellow text-ink' : 'text-stone-600'
          }`}
          onClick={() => setCalcMode('direct')}
        >
          ⌨️ Direct brandstof
        </button>
      </div>

      {calcMode === 'scale' ? (
        <div className="comic-panel flex flex-col gap-3 p-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-ink" htmlFor="m-per100">
                Op verpakking (per 100 g)
              </label>
              <input
                id="m-per100"
                className="input-hero text-center font-display text-2xl font-black text-ink"
                inputMode="decimal"
                placeholder="bijv. 2,4"
                value={per100}
                onChange={(e) => setPer100(e.target.value.replace(/[^0-9.,]/g, ''))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-ink" htmlFor="m-weight">
                Weegschaal (gram)
              </label>
              <input
                id="m-weight"
                className="input-hero text-center font-display text-2xl font-black text-ink"
                inputMode="decimal"
                placeholder="bijv. 65"
                value={weight}
                onChange={(e) => setWeight(e.target.value.replace(/[^0-9.,]/g, ''))}
              />
            </div>
          </div>
          <div className="rounded-hero border-2 border-ink bg-comic-yellow p-3 text-center">
            <span className="text-xs font-bold text-ink">Berekende brandstof: </span>
            <strong className="font-display text-3xl font-black text-ink">
              {scaleResult !== null ? `${scaleResult.toFixed(1).replace('.', ',')} g` : '— g'}
            </strong>
          </div>
        </div>
      ) : (
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-300" htmlFor="m-grams">
            {t('add.grams')}
          </label>
          <div className="glass-card flex items-center justify-center gap-2 p-4 shadow-glow-soft">
            <input
              id="m-grams"
              className="w-40 bg-transparent text-center font-display text-6xl font-bold text-electric-400 placeholder:text-navy-600 focus:outline-none"
              inputMode="decimal"
              placeholder="0,0"
              value={grams}
              onChange={(e) => setGrams(e.target.value.replace(/[^0-9.,]/g, ''))}
              aria-describedby="m-grams-hint"
            />
            <span className="font-display text-2xl text-slate-400">g</span>
          </div>
          <p id="m-grams-hint" className="mt-1 text-center text-xs text-slate-400">
            Power-level: hoeveel brandstof zit erin?
          </p>
        </div>
      )}

      <div>
        <label className="mb-1 block text-sm font-semibold text-slate-300" htmlFor="m-name">
          {t('add.foodName')} <span className="text-slate-500">(mag leeg)</span>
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

      <div>
        <span className="mb-1 block text-sm font-semibold text-slate-300">
          {t('add.mealType')}
        </span>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t('add.mealType')}>
          {(Object.keys(MEAL_LABELS) as MealType[]).map((mt) => (
            <button
              key={mt}
              type="button"
              role="radio"
              aria-checked={mealType === mt}
              className={`flex min-h-[72px] flex-col items-center justify-center rounded-hero border-2 p-1 transition ${
                mealType === mt
                  ? 'border-gold-500 bg-gold-500/15'
                  : 'border-white/15 bg-white/5'
              }`}
              onClick={() => setMealType(mt)}
            >
              <span className="text-2xl" aria-hidden="true">{MEAL_EMOJI[mt]}</span>
              <span className="text-[10px] font-semibold leading-tight text-slate-300">
                {t(MEAL_LABELS[mt])}
              </span>
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-hero-400" role="alert">{error}</p>}

      <button className="btn-hero text-xl" disabled={!valid || busy}>
        {busy
          ? t('common.loading')
          : finalGrams !== null
            ? `+${finalGrams.toFixed(1).replace('.', ',')} g — ${t('add.log')}`
            : t('add.log')}
      </button>
    </form>
  )
}
