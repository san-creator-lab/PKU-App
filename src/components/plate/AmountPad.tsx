import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ComicArrowLeft, ComicCheck, ComicMinus, ComicPlus } from '@/components/ComicIcons'
import { FoodIcon } from '@/components/FoodIcon'
import { FuelCells } from '@/components/FuelTank'
import { StepButton } from '@/components/log/StepButton'
import { nl1, nl2 } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import { buzz } from '@/lib/haptics'
import {
  canWeigh,
  fuelOf,
  GRAMS_LIMIT,
  mostThatFits,
  onlyByWeight,
  qtyText,
  servingGrams,
  servingText,
  stepAmount,
  type Amount,
  type PlateFood,
} from '@/lib/plate'

const PORTIONS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4] as const
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'terug'] as const

/** One tap on a big key instead of the keyboard of the tablet over half the screen. */
export function AmountPad({
  food,
  initial,
  room,
  tank,
  onConfirm,
  onRemove,
  confirmLabel,
  removeLabel = 'Van bord',
  parent = false,
  disabled = false,
  children,
}: {
  food: PlateFood
  initial: Amount
  /** Fuel that is still free today without this product. */
  room: number
  /** Shows the tank live: what is in it without this product, and its size. */
  tank?: { total: number; limit: number }
  onConfirm: (amount: Amount) => void
  onRemove?: () => void
  confirmLabel: string
  removeLabel?: string
  /** Figures in grams of protein and mg Phe instead of fuel. */
  parent?: boolean
  /** Holds back the button while something else on the form is not right yet. */
  disabled?: boolean
  /** Between the product and its amount, e.g. the value on a scanned label. */
  children?: ReactNode
}) {
  const weighable = canWeigh(food)
  const portionable = !onlyByWeight(food)
  const [kind, setKind] = useState<Amount['kind']>(
    initial.kind === 'weight' && weighable ? 'weight' : portionable ? 'portion' : 'weight',
  )
  const [qty, setQty] = useState(initial.kind === 'portion' ? initial.qty : 1)
  const [typed, setTyped] = useState(() =>
    String(initial.kind === 'weight' ? initial.grams : (servingGrams(food.serving) ?? 100)).replace('.', ','),
  )
  /** The first key replaces what was there, like a scale that is reset. */
  const [fresh, setFresh] = useState(true)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => root.current?.focus({ preventScroll: true }), [])

  // A corrected label can turn a portion into something that has to be weighed.
  useEffect(() => {
    if (kind === 'portion' && !portionable) setKind('weight')
    if (kind === 'weight' && !weighable) setKind('portion')
  }, [kind, portionable, weighable])

  const grams = Math.min(GRAMS_LIMIT, Number(typed.replace(',', '.')) || 0)
  const amount: Amount = kind === 'weight' ? { kind, grams } : { kind, qty }
  const fuel = fuelOf(food, amount)
  const valid = !disabled && (kind === 'weight' ? grams > 0 : qty > 0)

  function press(key: string) {
    buzz(8)
    if (key === 'terug') {
      setTyped((t) => (fresh ? '' : t.slice(0, -1)))
    } else {
      setTyped((t) => {
        const from = fresh ? '' : t
        if (key === ',') return from.includes(',') ? from : `${from || '0'},`
        const next = from === '0' ? key : from + key
        const [whole, part = ''] = next.split(',')
        return whole.length > 4 || part.length > 1 ? from : next
      })
    }
    setFresh(false)
  }

  function onKey(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement) return
    if (e.key === 'Enter' && valid && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault()
      onConfirm(amount)
      return
    }
    if (kind !== 'weight') return
    if (/^[0-9]$/.test(e.key)) press(e.key)
    else if (e.key === ',' || e.key === '.') press(',')
    else if (e.key === 'Backspace') press('terug')
    else return
    e.preventDefault()
  }

  function step(dir: 1 | -1) {
    buzz(8)
    const next = stepAmount(amount, dir)
    if (next.kind === 'weight') {
      setTyped(String(next.grams).replace('.', ','))
      setFresh(true)
    } else setQty(next.qty)
  }

  const most = mostThatFits(food, kind, room)
  const fitting =
    most === null || (most.kind === 'weight' ? most.grams >= GRAMS_LIMIT || most.grams < 1 : most.qty >= 20 || most.qty < 0.5)
      ? null
      : most

  const per = kind === 'weight' ? `${parent ? nl2(food.per100) : nl1(food.per100)} per 100 g` : servingText(food)

  return (
    <div ref={root} tabIndex={-1} onKeyDown={onKey} className="flex flex-col gap-3 pb-4 outline-none lg:pb-0">
      <div className="flex items-center gap-3">
        <FoodIcon name={food.name} category={food.category} emoji={food.emoji} size="lg" tone="yellow" className="-rotate-[4deg]" />
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 text-lg font-black leading-[22px] [overflow-wrap:anywhere]">{food.name}</h2>
          <p className="text-[13px] font-bold leading-[18px] text-muted">{per}</p>
        </div>
        <p className="shrink-0 text-right" aria-live="polite">
          <span className="block font-comic text-[40px] font-extrabold leading-[34px] tabular-nums">
            {parent ? nl2(fuel) : nl1(fuel)}
          </span>
          <span className="text-xs font-black text-muted">{parent ? `g · ${gramsToPhe(fuel)} mg Phe` : 'brandstof'}</span>
        </p>
      </div>

      {children}

      {weighable && portionable && (
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Manier van meten">
          {(
            [
              ['portion', 'Porties'],
              ['weight', 'Weegschaal'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k)
                setFresh(true)
              }}
              className={`min-h-[48px] rounded-[8px] border-[2.5px] border-ink text-[15px] font-black ${
                kind === k ? 'bg-ink text-white' : 'bg-white text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2.5">
        <StepButton label="Minder" onClick={() => step(-1)} disabled={kind === 'weight' ? grams <= 5 : qty <= 0.5}>
          <ComicMinus className="h-6 w-6" />
        </StepButton>
        <p
          className="flex h-[68px] min-w-0 flex-1 items-center justify-center rounded-[10px] border-[3px] border-ink bg-night font-comic text-[46px] font-extrabold leading-none tabular-nums text-comic-yellow"
          aria-live="polite"
        >
          <span className="sr-only">{kind === 'weight' ? 'Op de weegschaal: ' : 'Aantal porties: '}</span>
          {kind === 'weight' ? (
            <span className={fresh ? '' : 'after:ml-0.5 after:font-light after:content-["|"] motion-safe:after:animate-pulse'}>
              {typed || '0'}
            </span>
          ) : (
            `${qtyText(qty)}×`
          )}
          {kind === 'weight' && <span className="ml-2 text-2xl text-white">g</span>}
        </p>
        <StepButton label="Meer" onClick={() => step(1)}>
          <ComicPlus className="h-6 w-6" />
        </StepButton>
      </div>

      {kind === 'portion' ? (
        <div className="grid grid-cols-4 gap-2">
          {PORTIONS.map((q) => (
            <button
              key={q}
              type="button"
              aria-pressed={qty === q}
              aria-label={`${qtyText(q)} ${q <= 1 ? 'portie' : 'porties'}`}
              onClick={() => {
                buzz(8)
                setQty(q)
              }}
              className={`flex min-h-[54px] items-center justify-center rounded-[8px] border-[2.5px] border-ink font-comic text-[26px] font-extrabold leading-none ${
                qty === q ? 'bg-comic-yellow shadow-[2px_2px_0_#141414]' : 'bg-white'
              }`}
            >
              {qtyText(q)}
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {KEYS.map((k) => (
            <button
              key={k}
              type="button"
              aria-label={k === 'terug' ? 'Wis laatste cijfer' : k === ',' ? 'Komma' : k}
              onClick={() => press(k)}
              className="flex min-h-[52px] items-center justify-center rounded-[8px] border-[2.5px] border-ink bg-white font-comic text-[30px] font-extrabold leading-none active:translate-y-[1px] active:bg-comic-yellow"
            >
              {k === 'terug' ? <ComicArrowLeft className="h-6 w-6" /> : k}
            </button>
          ))}
        </div>
      )}

      {tank && (
        <FuelCells total={tank.total} previewDelta={fuel} limit={tank.limit} size="sm" framed={false} />
      )}
      {fitting && (
        <button
          type="button"
          onClick={() => {
            buzz(8)
            if (fitting.kind === 'weight') {
              setTyped(String(fitting.grams))
              setFresh(true)
            } else setQty(fitting.qty)
          }}
          className="-my-1.5 min-h-[48px] text-center text-sm font-extrabold text-muted"
        >
          Er past nog{' '}
          <span className="font-black text-ink underline underline-offset-2">
            {fitting.kind === 'weight' ? `${fitting.grams} g` : `${qtyText(fitting.qty)}×`}
          </span>{' '}
          {parent ? 'binnen het budget' : 'in je tank'}
        </button>
      )}

      <div className="sticky bottom-0 z-10 -mx-1 -mb-1 flex gap-2.5 bg-white px-1 pb-1 pt-1.5">
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="min-h-[60px] rounded-[12px] border-[3px] border-ink bg-white px-4 text-[15px] font-black text-ink"
          >
            {removeLabel}
          </button>
        )}
        <button
          type="button"
          disabled={!valid}
          onClick={() => onConfirm(amount)}
          className="comic-heading flex min-h-[60px] flex-1 items-center justify-center gap-2 rounded-[12px] border-[3px] border-ink bg-comic-yellow text-[26px] text-ink shadow-[4px_4px_0_#141414] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#141414] disabled:bg-paper-warm disabled:text-muted disabled:shadow-none"
        >
          <ComicCheck className="h-6 w-6" />
          {confirmLabel}
        </button>
      </div>
    </div>
  )
}
