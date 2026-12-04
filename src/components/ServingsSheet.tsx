import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '@/hooks/useAppStore'
import type { EntrySource, MealType } from '@/lib/backend'
import { MEAL_EMOJI, MEAL_LABELS, t } from '@/lib/i18n'
import { defaultMealType } from '@/lib/meals'
import { Sheet } from './Sheet'

export interface SelectableFood {
  name: string
  protein_per_serving: number
  protein_per_100g: number
  serving_description: string
  emoji: string | null
  source: EntrySource
}

export interface PickedIngredient {
  name: string
  protein_grams: number
  detail: string
  emoji: string
}

const QUANTITIES = [0.5, 1, 1.5, 2, 3]
const SCALE_PRESETS = [15, 30, 50, 75, 100, 150, 200]

function qtyLabel(q: number): string {
  if (q === 0.5) return '½'
  if (q === 1.5) return '1½'
  return String(q).replace('.', ',')
}

/**
 * Confirm-portion sheet: pick portions OR exact kitchen-scale grams + mission,
 * then log (or add to the meal builder when `onPickIngredient` is provided).
 */
export function ServingsSheet({
  food,
  onClose,
  onPickIngredient,
  initialMealType,
}: {
  food: SelectableFood | null
  onClose: () => void
  onPickIngredient?: (item: PickedIngredient) => void
  initialMealType?: MealType
}) {
  const addEntry = useAppStore((s) => s.addEntry)
  const navigate = useNavigate()
  const [mode, setMode] = useState<'servings' | 'scale'>('servings')
  const [qty, setQty] = useState(1)
  const [weighed, setWeighed] = useState('100')
  const [mealType, setMealType] = useState<MealType>(initialMealType ?? defaultMealType())
  const [busy, setBusy] = useState(false)

  const canUseScale = Boolean(food && food.protein_per_100g > 0)

  useEffect(() => {
    if (food) {
      setMode('servings')
      setQty(1)
      // Pre-fill scale weight from serving_description if it mentions grams (e.g. "(75 g)")
      const m = food.serving_description?.match(/(\d+)\s*g\b/i)
      setWeighed(m ? m[1] : '100')
      setMealType(initialMealType ?? defaultMealType())
    }
  }, [food, initialMealType])

  const parsedWeighed = Number(weighed.replace(',', '.'))
  const validWeighed = Number.isFinite(parsedWeighed) && parsedWeighed > 0

  const grams = !food
    ? 0
    : mode === 'scale' && canUseScale
      ? validWeighed
        ? Math.round(((parsedWeighed * food.protein_per_100g) / 100) * 10) / 10
        : 0
      : Math.round(food.protein_per_serving * qty * 10) / 10

  function buildLabel(): { entryName: string; detail: string } {
    if (!food) return { entryName: '', detail: '' }
    if (mode === 'scale' && canUseScale) {
      const wLabel = `${weighed.replace('.', ',')} g`
      return {
        entryName: `${food.name} (${wLabel})`,
        detail: wLabel,
      }
    }
    return {
      entryName: qty === 1 ? food.name : `${food.name} ×${String(qty).replace('.', ',')}`,
      detail: qty === 1 ? food.serving_description || '1 portie' : `${qtyLabel(qty)}× portie`,
    }
  }

  async function log() {
    if (!food) return
    const { entryName, detail } = buildLabel()

    if (onPickIngredient) {
      onPickIngredient({
        name: food.name,
        protein_grams: grams,
        detail,
        emoji: food.emoji ?? '🍽️',
      })
      onClose()
      return
    }

    setBusy(true)
    try {
      await addEntry({
        food_name: entryName,
        protein_grams: grams,
        meal_type: mealType,
        source: food.source,
      })
      onClose()
      navigate('/')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={food !== null} onClose={onClose} title={food ? `${food.emoji ?? '🍽️'} ${food.name}` : ''}>
      {food && (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-400">
            {food.serving_description || t('add.perServing')} ·{' '}
            {food.protein_per_serving.toFixed(1).replace('.', ',')} g {t('add.perServing')}
            {food.protein_per_100g > 0 && (
              <>
                {' '}· {food.protein_per_100g.toFixed(1).replace('.', ',')} g {t('add.per100')}
              </>
            )}
          </p>

          {canUseScale && (
            <div className="grid grid-cols-2 gap-1.5 rounded-hero border-[3px] border-ink bg-white p-1" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'servings'}
                className={`min-h-[42px] rounded-[6px] font-display text-xs font-black transition ${
                  mode === 'servings' ? 'border-2 border-ink bg-comic-yellow text-ink' : 'text-stone-600'
                }`}
                onClick={() => setMode('servings')}
              >
                🍽️ Porties
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'scale'}
                className={`min-h-[42px] rounded-[6px] font-display text-xs font-black transition ${
                  mode === 'scale' ? 'border-2 border-ink bg-comic-yellow text-ink' : 'text-stone-600'
                }`}
                onClick={() => setMode('scale')}
              >
                ⚖️ Weegschaal (gram)
              </button>
            </div>
          )}

          {mode === 'scale' && canUseScale ? (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-bold text-ink" htmlFor="ss-scale-g">
                    Gewicht op de weegschaal (g)
                  </label>
                  <input
                    id="ss-scale-g"
                    className="input-hero text-center font-display text-2xl font-black text-ink"
                    inputMode="decimal"
                    value={weighed}
                    onChange={(e) => setWeighed(e.target.value.replace(/[^0-9.,]/g, ''))}
                    placeholder="100"
                  />
                </div>
                <div className="rounded-hero border-[3px] border-ink bg-comic-yellow px-4 py-2.5 text-center shadow-comic-sm">
                  <div className="text-[11px] font-black uppercase text-ink">Brandstof</div>
                  <div className="font-display text-2xl font-black text-ink">
                    {grams.toFixed(1).replace('.', ',')} g
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SCALE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`min-h-[38px] flex-1 rounded-[6px] border-2 border-ink px-2 font-display text-xs font-black transition ${
                      weighed === String(preset)
                        ? 'bg-comic-yellow text-ink'
                        : 'bg-white text-ink'
                    }`}
                    onClick={() => setWeighed(String(preset))}
                  >
                    {preset}g
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div role="radiogroup" aria-label={t('add.servings')} className="flex gap-2">
              {QUANTITIES.map((q) => (
                <button
                  key={q}
                  type="button"
                  role="radio"
                  aria-checked={qty === q}
                  className={`min-h-[52px] flex-1 rounded-hero border-[3px] border-ink font-display text-lg font-black shadow-comic-sm transition ${
                    qty === q
                      ? 'bg-comic-yellow text-ink'
                      : 'bg-white text-ink'
                  }`}
                  onClick={() => setQty(q)}
                >
                  {qtyLabel(q)}
                </button>
              ))}
            </div>
          )}

          {!onPickIngredient && (
            <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t('add.mealType')}>
              {(Object.keys(MEAL_LABELS) as MealType[]).map((mt) => (
                <button
                  key={mt}
                  type="button"
                  role="radio"
                  aria-checked={mealType === mt}
                  className={`flex min-h-[64px] flex-col items-center justify-center rounded-hero border-[3px] border-ink p-1 shadow-comic-sm transition ${
                    mealType === mt
                      ? 'bg-comic-yellow text-ink'
                      : 'bg-white text-ink'
                  }`}
                  onClick={() => setMealType(mt)}
                >
                  <span className="text-xl" aria-hidden="true">{MEAL_EMOJI[mt]}</span>
                  <span className="text-[10px] font-black leading-tight text-ink">
                    {t(MEAL_LABELS[mt])}
                  </span>
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            className="btn-hero"
            disabled={busy || (mode === 'scale' && !validWeighed)}
            onClick={() => void log()}
          >
            {busy
              ? t('common.loading')
              : onPickIngredient
                ? `+${grams.toFixed(1).replace('.', ',')} g toevoegen aan maaltijd 🍱`
                : `+${grams.toFixed(1).replace('.', ',')} g — ${t('add.log')}`}
          </button>
        </div>
      )}
    </Sheet>
  )
}
