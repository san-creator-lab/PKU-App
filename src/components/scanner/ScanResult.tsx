import { useMemo, useRef, useState } from 'react'
import { ComicMinus, ComicPlus } from '@/components/ComicIcons'
import { AmountChips, StepButton } from '@/components/log/Amount'
import { portionLabel, QTY_CHIPS, QTY_MAX, qtyLabel, SCALE_CHIPS, stepWeight } from '@/components/log/amounts'
import { LogButton } from '@/components/log/LogButton'
import { MissionPicker } from '@/components/log/MissionPicker'
import { PreviewBox } from '@/components/log/PreviewBox'
import { RewardHint } from '@/components/log/RewardHint'
import { useAppStore } from '@/hooks/useAppStore'
import { useDayFuel } from '@/hooks/useDayFuel'
import type { ScanFind, Scanner } from '@/hooks/useScanner'
import type { MealType } from '@/lib/backend'
import { nlShort, parseDecimal } from '@/lib/format'
import { buzz } from '@/lib/haptics'
import { uploadLabelPhoto } from '@/lib/labelPhoto'
import { defaultMealType } from '@/lib/meals'
import { logRewardPreview, previewLog } from '@/lib/preview'

/**
 * Check, correct and log a scan. Every number can be changed by hand, so a
 * misread label never ends up in the diary unseen.
 */
export function ScanResult({ scanner: s, find, onDone }: { scanner: Scanner; find: ScanFind; onDone: () => void }) {
  const addEntry = useAppStore((st) => st.addEntry)
  const addCustomFood = useAppStore((st) => st.addCustomFood)
  const customFoods = useAppStore((st) => st.customFoods)
  const familyId = useAppStore((st) => st.myProfile?.family_id)
  const day = useDayFuel()

  const found = s.phase === 'confirm'
  const { product, per100 } = find
  const startValue = found ? (find.perServing ?? per100) : null

  const [name, setName] = useState(product?.name ?? '')
  const [grams, setGrams] = useState(startValue === null ? '' : String(startValue).replace('.', ','))
  const [mode, setMode] = useState<'servings' | 'scale'>(
    // Only a per-100 g value on the label: weighing is the only honest amount.
    found && find.perServing === null && per100 !== null ? 'scale' : 'servings',
  )
  const [qty, setQty] = useState(1)
  const [weighed, setWeighed] = useState('100')
  const [meal, setMeal] = useState<MealType>(defaultMealType())
  const [keep, setKeep] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const saving = useRef(false)

  const canUseScale = found && per100 !== null
  const scale = mode === 'scale' && canUseScale
  const weight = parseDecimal(weighed)
  const validWeight = Number.isFinite(weight) && weight > 0
  const base = parseDecimal(grams)
  const validBase = grams.trim() !== '' && Number.isFinite(base) && base >= 0

  const fuel = scale
    ? validWeight
      ? Math.round(((weight * (per100 ?? 0)) / 100) * 10) / 10
      : 0
    : validBase
      ? Math.round(base * qty * 10) / 10
      : 0

  const unit = !found
    ? 'portie'
    : find.perServing === null
      ? '100 g'
      : find.servingText
        ? shortServing(find.servingText)
        : 'portie'
  const source = found ? 'scan' : 'manual'
  const reward = useMemo(
    () => logRewardPreview({ source, meal, stamped: day.stamped, tokens: day.tokens }),
    [source, meal, day.stamped, day.tokens],
  )

  async function log() {
    if (saving.current) return
    saving.current = true
    setBusy(true)
    setFailed(false)
    try {
      const typed = name.trim()
      if (keep && product) {
        const libraryName = typed || product.name
        if (!customFoods.some((f) => f.name.toLowerCase() === libraryName.toLowerCase())) {
          await addCustomFood({
            name: libraryName,
            protein_per_100g: product.protein_per_100g,
            protein_per_serving: product.protein_per_serving,
            serving_description: product.serving_description,
            category: 'Snacks',
            emoji: product.emoji,
            is_favorite: true,
          })
        }
      }
      const photo = find.photo && familyId && found ? await uploadLabelPhoto(find.photo, familyId) : null
      const label = scale
        ? `${typed || 'Gescand product'} (${weighed.replace('.', ',')} g)`
        : typed
          ? qty === 1
            ? typed
            : `${typed} ×${String(qty).replace('.', ',')}`
          : find.servingText
            ? `Gescand (${find.servingText})`
            : 'Gescand etiket'
      await addEntry({ food_name: label, protein_grams: fuel, meal_type: meal, source, photo_url: photo })
      onDone()
    } catch {
      setFailed(true)
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="log-scroll flex min-h-0 flex-1 flex-col gap-3.5 pb-4 lg:overflow-y-auto">
        {found ? (
          <p className="log-label flex min-h-[28px] items-center justify-between text-green-text">
            Scan gelukt! Klopt dit?
            <Again scanner={s} />
          </p>
        ) : (
          <div className="rounded-[10px] border-[2.5px] border-ink bg-comic-blue-soft p-3">
            <h2 className="comic-heading text-[24px]">
              {s.mode === 'barcode' && find.photo === null ? 'Dit product ken ik nog niet' : 'Mijn scanner heeft hulp nodig'}
            </h2>
            <p className="mt-1 text-sm font-bold leading-[19px] text-ink">
              {s.mode === 'barcode' && find.photo === null
                ? 'Scan het etiket, of vul hieronder in wat erop staat.'
                : 'Ik kon het niet goed lezen. Vul het samen in!'}
            </p>
            <button
              type="button"
              onClick={() => s.reset('ocr')}
              className="mt-2 min-h-[48px] rounded-[8px] border-[2.5px] border-ink bg-white px-3 text-sm font-black text-ink active:translate-y-px"
            >
              {s.mode === 'barcode' ? 'Scan het etiket' : 'Nog een keer scannen'}
            </button>
          </div>
        )}

        <label className="block">
          <span className="log-label">Wat heb je gescand?</span>
          <input
            className="mt-1 h-[52px] w-full rounded-[8px] border-[3px] border-ink bg-white px-3 text-lg font-extrabold text-ink placeholder:font-bold placeholder:text-muted"
            placeholder="Naam (mag leeg)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <div>
          <div className="flex min-h-[32px] items-center justify-between gap-2">
            <p className="log-label">Hoeveel eet jij?</p>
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
                    className="-my-2 flex min-h-[48px] items-center"
                  >
                    <span
                      className={`rounded-[7px] border-2 px-2.5 py-1 text-[13px] font-black leading-[18px] ${
                        mode === key
                          ? 'border-ink bg-ink text-white'
                          : 'border-transparent text-ink underline underline-offset-2'
                      }`}
                    >
                      {label}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-1.5 flex items-center gap-2.5">
            <StepButton
              label={scale ? 'Minder gram' : 'Minder porties'}
              disabled={scale ? !validWeight || weight <= 5 : qty <= 0.5}
              onClick={() => {
                buzz(8)
                if (scale) setWeighed(String(stepWeight(validWeight ? weight : 0, -1)))
                else setQty((q) => Math.max(0.5, q - 0.5))
              }}
            >
              <ComicMinus className="h-6 w-6" />
            </StepButton>
            {scale ? (
              <label className="comic-heading flex min-w-0 flex-1 items-center justify-center gap-1.5 text-[34px]">
                <span className="sr-only">Gewicht op de weegschaal in gram</span>
                <input
                  id="sc-weighed"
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
              <p className="comic-heading flex-1 text-center text-[30px]" aria-live="polite">
                {portionLabel(qty)}
              </p>
            )}
            <StepButton
              label={scale ? 'Meer gram' : 'Meer porties'}
              disabled={!scale && qty >= QTY_MAX}
              onClick={() => {
                buzz(8)
                if (scale) setWeighed(String(stepWeight(validWeight ? weight : 0, 1)))
                else setQty((q) => Math.min(QTY_MAX, q + 0.5))
              }}
            >
              <ComicPlus className="h-6 w-6" />
            </StepButton>
          </div>
          {scale && (
            <AmountChips
              options={SCALE_CHIPS}
              value={weight}
              onChange={(v) => setWeighed(String(v))}
              text={(v) => `${v} g`}
              label={(v) => `${v} gram op de weegschaal`}
            />
          )}
          {!scale && !found && (
            <AmountChips options={QTY_CHIPS} value={qty} onChange={setQty} text={qtyLabel} label={portionLabel} />
          )}
        </div>

        {!scale && (
          <label className="flex items-center justify-between gap-3 rounded-[10px] border-[2.5px] border-ink bg-paper-warm px-3 py-2">
            <span className="text-sm font-black leading-[18px]">
              Brandstof per {unit}
              <span className="block text-xs font-bold text-muted">
                {found && per100 !== null && find.perServing !== null
                  ? `Per 100 g: ${nlShort(per100)}. Tik en verbeter.`
                  : 'Kijk op het etiket en tik.'}
              </span>
            </span>
            <input
              id="sc-grams"
              className="comic-heading h-14 w-[104px] shrink-0 rounded-[8px] border-[3px] border-ink bg-white text-center text-[34px] italic tabular-nums"
              inputMode="decimal"
              value={grams}
              onChange={(e) => setGrams(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 6))}
              onFocus={(e) => e.target.select()}
              placeholder="0,0"
            />
          </label>
        )}

        <PreviewBox preview={previewLog(day.total, fuel, day.limit)} />
        <MissionPicker value={meal} stamped={day.stamped} onChange={setMeal} />

        {product && (
          <label className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-[8px] border-[2.5px] border-ink bg-white px-3 text-sm font-black text-ink">
            <input
              type="checkbox"
              className="h-6 w-6 shrink-0 accent-[#141414]"
              checked={keep}
              onChange={(e) => setKeep(e.target.checked)}
            />
            Bewaar in mijn handboek
          </label>
        )}
      </div>

      <div className="shrink-0 space-y-2 pt-1">
        {failed && (
          <p role="alert" className="text-center text-sm font-extrabold text-red-text">
            Loggen lukte niet. Probeer het nog eens!
          </p>
        )}
        <LogButton busy={busy} disabled={scale ? !validWeight : !validBase} onClick={() => void log()} />
        <RewardHint reward={reward} />
      </div>
    </div>
  )
}

function Again({ scanner }: { scanner: Scanner }) {
  return (
    <button
      type="button"
      onClick={() => scanner.reset()}
      className="relative text-[13px] font-black normal-case tracking-normal text-ink underline underline-offset-4 after:absolute after:-inset-x-3 after:-inset-y-4"
    >
      Opnieuw scannen
    </button>
  )
}

/** "portie (30 g)" and "30 g" both fit the small box. */
function shortServing(text: string): string {
  return text.match(/\(([^)]+)\)/)?.[1] ?? text
}
