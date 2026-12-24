import { useMemo, useRef, useState } from 'react'
import { ComicMinus, ComicPlus } from '@/components/ComicIcons'
import { FoodIcon } from '@/components/FoodIcon'
import { useAppStore } from '@/hooks/useAppStore'
import { useDayFuel } from '@/hooks/useDayFuel'
import type { MealType } from '@/lib/backend'
import { nl1, parseDecimal } from '@/lib/format'
import { buzz } from '@/lib/haptics'
import { logRewardPreview, previewLog } from '@/lib/preview'
import { LogButton } from './LogButton'
import { MissionPicker } from './MissionPicker'
import { PreviewBox } from './PreviewBox'
import { RewardHint } from './RewardHint'
import type { PickedIngredient, SelectableFood } from './types'

const QTY_CHIPS = [0.5, 1, 1.5, 2]
const SCALE_CHIPS = [30, 50, 100, 150]
const QTY_MAX = 10

function qtyLabel(q: number): string {
  const whole = Math.floor(q)
  if (q === whole) return String(whole)
  return whole === 0 ? '½' : `${whole}½`
}

function portionLabel(q: number): string {
  return `${qtyLabel(q)} ${q > 1 ? 'porties' : 'portie'}`
}

/** Grams mentioned in a serving text, e.g. "1 appel (150 g)" → "150". */
function servingGrams(description: string): string {
  const m = description.match(/(\d+)\s*g\b/i)
  return m ? m[1] : '100'
}

export interface ChoiceFormProps {
  food: SelectableFood
  mealType: MealType
  onMealType: (meal: MealType) => void
  /** Called after a successful log or pick. */
  onDone: () => void
  /** Meal builder: hand the portion back instead of logging it. */
  onPickIngredient?: (item: PickedIngredient) => void
  /** Fuel already chosen but not logged yet (rest of the meal being built). */
  pendingFuel?: number
}

/**
 * "Jouw keuze": product, how much, which mission, the preview and the log
 * button. The same component fills the phone sheet and the tablet panel.
 * Mount it with a `key` per product so amounts start fresh.
 */
export function ChoiceForm({
  food,
  mealType,
  onMealType,
  onDone,
  onPickIngredient,
  pendingFuel = 0,
}: ChoiceFormProps) {
  const addEntry = useAppStore((s) => s.addEntry)
  const day = useDayFuel()
  const canUseScale = food.protein_per_100g > 0
  const [mode, setMode] = useState<'servings' | 'scale'>(
    canUseScale && /^(per )?100 g\b/i.test(food.serving_description) ? 'scale' : 'servings',
  )
  const [qty, setQty] = useState(1)
  const [weighed, setWeighed] = useState(() => servingGrams(food.serving_description))
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const saving = useRef(false)

  const weight = parseDecimal(weighed)
  const validWeight = Number.isFinite(weight) && weight > 0
  const scale = mode === 'scale' && canUseScale

  const fuel = scale
    ? validWeight
      ? Math.round(((weight * food.protein_per_100g) / 100) * 10) / 10
      : 0
    : Math.round(food.protein_per_serving * qty * 10) / 10

  const preview = previewLog(day.total + pendingFuel, fuel, day.limit)
  const reward = useMemo(
    () => logRewardPreview({ source: food.source, meal: mealType, stamped: day.stamped, tokens: day.tokens }),
    [food.source, mealType, day.stamped, day.tokens],
  )

  function step(dir: 1 | -1) {
    buzz(8)
    if (scale) {
      const base = validWeight ? weight : 0
      const next = dir > 0 ? Math.floor(base / 5) * 5 + 5 : Math.ceil(base / 5) * 5 - 5
      setWeighed(String(Math.min(2000, Math.max(5, next))))
    } else {
      setQty((q) => Math.min(QTY_MAX, Math.max(0.5, q + dir * 0.5)))
    }
  }

  async function confirm() {
    if (saving.current) return
    const grams = `${weighed.replace('.', ',')} g`
    if (onPickIngredient) {
      onPickIngredient({
        name: food.name,
        protein_grams: fuel,
        detail: scale ? grams : qty === 1 ? food.serving_description || '1 portie' : portionLabel(qty),
        emoji: food.emoji ?? '',
        category: food.category,
      })
      onDone()
      return
    }
    saving.current = true
    setBusy(true)
    setFailed(false)
    try {
      await addEntry({
        food_name: scale
          ? `${food.name} (${grams})`
          : qty === 1
            ? food.name
            : `${food.name} ×${String(qty).replace('.', ',')}`,
        protein_grams: fuel,
        meal_type: mealType,
        source: food.source,
      })
      onDone()
    } catch {
      setFailed(true)
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  const chips = scale ? SCALE_CHIPS : QTY_CHIPS

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="log-scroll flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto pb-4">
        <div className="flex min-h-[60px] items-center gap-3">
          <FoodIcon
            name={food.name}
            category={food.category}
            emoji={food.emoji}
            size="lg"
            tone="yellow"
            className="-rotate-[4deg]"
          />
          <div className="min-w-0">
            <h2 className="break-words text-lg font-black leading-[22px]">{food.name}</h2>
            <p className="text-[13px] font-bold leading-[18px] text-muted">
              {nl1(food.protein_per_serving)} per portie
              {food.serving_description && ` · ${food.serving_description}`}
            </p>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="log-label">Hoeveel?</p>
            {canUseScale && (
              <div className="flex gap-1" role="group" aria-label="Manier van meten">
                {(
                  [
                    ['servings', 'Porties'],
                    ['scale', 'Weegschaal'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={mode === key}
                    onClick={() => setMode(key)}
                    className="group -my-2 flex min-h-[48px] items-center"
                  >
                    <span
                      className={`rounded-[7px] border-2 px-2.5 py-1 text-[13px] font-black leading-[18px] ${
                        mode === key ? 'border-ink bg-ink text-white' : 'border-transparent text-ink underline underline-offset-2'
                      }`}
                    >
                      {label}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="mt-1.5 flex h-14 items-center gap-2.5">
            <StepButton label="Minder" onClick={() => step(-1)} disabled={scale ? !validWeight || weight <= 5 : qty <= 0.5}>
              <ComicMinus className="h-6 w-6" />
            </StepButton>
            {scale ? (
              <label className="comic-heading flex min-w-0 flex-1 items-center justify-center gap-1.5 text-[34px]">
                <span className="sr-only">Gewicht op de weegschaal in gram</span>
                <input
                  className="h-14 w-[104px] rounded-[8px] border-[2.5px] border-dashed border-locked bg-white text-center italic tabular-nums focus:border-solid focus:border-ink focus:outline-none"
                  inputMode="decimal"
                  value={weighed}
                  onChange={(e) => setWeighed(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 6))}
                  onFocus={(e) => e.target.select()}
                />
                <span className="text-xl text-muted" aria-hidden="true">
                  g
                </span>
              </label>
            ) : (
              <p className="comic-heading flex-1 text-center text-[34px]" aria-live="polite">
                {portionLabel(qty)}
              </p>
            )}
            <StepButton label="Meer" onClick={() => step(1)} disabled={!scale && qty >= QTY_MAX}>
              <ComicPlus className="h-6 w-6" />
            </StepButton>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {chips.map((c) => {
              const active = scale ? weight === c : qty === c
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={active}
                  aria-label={scale ? `${c} gram op de weegschaal` : portionLabel(c)}
                  onClick={() => (scale ? setWeighed(String(c)) : setQty(c))}
                  className={`min-h-[48px] rounded-[8px] border-[2.5px] border-ink text-[15px] font-black transition active:translate-y-[1px] ${
                    active ? 'bg-ink text-white' : 'bg-white text-ink'
                  }`}
                >
                  {scale ? `${c} g` : qtyLabel(c)}
                </button>
              )
            })}
          </div>
        </div>

        {!onPickIngredient && (
          <MissionPicker
            value={mealType}
            stamped={day.stamped}
            onChange={onMealType}
            // Short tablets: keep the preview in view, the moment is usually right already.
            className="[@media(max-height:800px)]:order-last"
          />
        )}

        <PreviewBox preview={preview} />
      </div>

      <div className="shrink-0 space-y-2.5 bg-inherit pt-1">
        {failed && (
          <p role="alert" className="text-center text-sm font-extrabold text-red-text">
            Loggen lukte niet. Probeer het nog eens!
          </p>
        )}
        <LogButton
          busy={busy}
          disabled={scale && !validWeight}
          label={onPickIngredient ? 'Op je bord!' : 'Loggen!'}
          onClick={() => void confirm()}
        />
        {!onPickIngredient && <RewardHint reward={reward} />}
      </div>
    </div>
  )
}

function StepButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[10px] border-[3px] border-ink bg-white text-ink shadow-[3px_3px_0_#141414] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#141414] disabled:opacity-40"
    >
      {children}
    </button>
  )
}
