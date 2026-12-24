import { useMemo, useRef, useState } from 'react'
import { ComicArrowLeft, ComicArrowRight, ComicCheck } from '@/components/ComicIcons'
import { FoodIcon } from '@/components/FoodIcon'
import { Sheet } from '@/components/Sheet'
import { useAppStore } from '@/hooks/useAppStore'
import { useDayFuel } from '@/hooks/useDayFuel'
import { useFoodBook } from '@/hooks/useFoodBook'
import type { FoodEntry, MealType } from '@/lib/backend'
import { formatDateNL, logTime, todayISO } from '@/lib/dates'
import { nl1 } from '@/lib/format'
import { buzz } from '@/lib/haptics'
import { MEAL_ORDER, MEAL_SHORT } from '@/lib/i18n'
import {
  amountText,
  byTime,
  entryName,
  entryToItem,
  itemFuel,
  parseEntryName,
  scaleAmount,
  type Amount,
} from '@/lib/plate'
import { AmountPad } from './AmountPad'
import { MomentPicker } from './MomentPicker'

export type FixView = { kind: 'day'; date: string } | { kind: 'entry'; entry: FoodEntry; fromDay?: boolean }

const LEFTOVERS: Array<{ factor: number; label: string }> = [
  { factor: 1, label: 'Alles op' },
  { factor: 0.75, label: '¾ op' },
  { factor: 0.5, label: '½ op' },
  { factor: 0.25, label: '¼ op' },
]

/** "Klopt er iets niet?": half a plate left, wrong moment, or logged by mistake. */
export function FixSheet({ view, onView }: { view: FixView | null; onView: (view: FixView | null) => void }) {
  const last = useRef(view)
  if (view) last.current = view
  const shown = view ?? last.current
  return (
    <Sheet
      open={view !== null}
      onClose={() => onView(null)}
      title={shown?.kind === 'day' ? 'Iets verbeteren' : undefined}
      label={shown?.kind === 'entry' ? `${shown.entry.food_name || 'Log'} verbeteren` : undefined}
    >
      {shown?.kind === 'day' && <DayList date={shown.date} onPick={(entry) => onView({ kind: 'entry', entry, fromDay: true })} />}
      {shown?.kind === 'entry' && (
        <FixEntry
          key={shown.entry.id}
          entry={shown.entry}
          onBack={shown.fromDay ? () => onView({ kind: 'day', date: shown.entry.date }) : undefined}
          onDone={() => onView(null)}
        />
      )}
    </Sheet>
  )
}

function DayList({ date, onPick }: { date: string; onPick: (entry: FoodEntry) => void }) {
  const entries = useAppStore((s) => s.entries)
  const rows = useMemo(() => entries.filter((e) => e.date === date).sort(byTime), [entries, date])
  return (
    <div className="flex flex-col gap-3 pb-4 lg:pb-0">
      <p className="-mt-2 text-sm font-extrabold text-muted">
        {date === todayISO() ? 'Vandaag' : formatDateNL(date)}. Tik op wat niet klopt.
      </p>
      {MEAL_ORDER.filter((m) => rows.some((e) => e.meal_type === m)).map((meal) => (
        <section key={meal} aria-label={MEAL_SHORT[meal]}>
          <h3 className="log-label mb-1.5">{MEAL_SHORT[meal]}</h3>
          <ul className="flex flex-col gap-1.5">
            {rows.filter((e) => e.meal_type === meal).map((entry) => (
              <li key={entry.id}>
                <LogRow entry={entry} onPick={() => onPick(entry)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** One log as a wide button: picture, name, amount and fuel. */
export function LogRow({ entry, onPick, note }: { entry: FoodEntry; onPick: () => void; note?: string }) {
  const { name, amount } = parseEntryName(entry.food_name)
  const plain = amount.kind === 'portion' && amount.qty === 1
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={`${entry.food_name || 'Log'} verbeteren`}
      className="flex min-h-[56px] w-full items-center gap-3 rounded-[10px] border-[2.5px] border-ink bg-white py-1 pl-2.5 pr-3 text-left text-ink active:bg-paper-warm"
    >
      <FoodIcon name={name} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[15px] font-black leading-[19px] [overflow-wrap:anywhere]">{name || MEAL_SHORT[entry.meal_type]}</span>
        {note && <span className="block text-xs font-bold leading-4 text-muted">{note}</span>}
      </span>
      {!plain && <span className="shrink-0 rounded-[6px] bg-paper-warm px-1.5 text-sm font-black leading-6">{amountText(amount)}</span>}
      <span className="min-w-[36px] shrink-0 text-right font-comic text-2xl font-extrabold leading-none tabular-nums">
        {nl1(Number(entry.protein_grams))}
      </span>
      <ComicArrowRight className="h-4 w-4 shrink-0" />
    </button>
  )
}

function FixEntry({ entry, onBack, onDone }: { entry: FoodEntry; onBack?: () => void; onDone: () => void }) {
  const updateEntry = useAppStore((s) => s.updateEntry)
  const removeEntries = useAppStore((s) => s.removeEntries)
  const restoreEntries = useAppStore((s) => s.restoreEntries)
  const pushToast = useAppStore((s) => s.pushToast)
  const day = useDayFuel()
  const { find } = useFoodBook(entry.meal_type)
  const item = useMemo(() => entryToItem(entry, find), [entry, find])

  const [amount, setAmount] = useState<Amount>(item.amount)
  const [factor, setFactor] = useState<number | null>(1)
  const [meal, setMeal] = useState<MealType>(entry.meal_type)
  const [pad, setPad] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const fuel = itemFuel({ ...item, amount })
  const today = entry.date === todayISO()

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setFailed(false)
    try {
      await action()
      onDone()
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  if (pad) {
    const without = day.total - Number(entry.protein_grams)
    return (
      <AmountPad
        food={item}
        initial={amount}
        room={day.limit - without}
        tank={today ? { total: without, limit: day.limit } : undefined}
        confirmLabel="Klaar"
        onConfirm={(next) => {
          setAmount(next)
          setFactor(null)
          setPad(false)
        }}
      />
    )
  }

  return (
    <div className="flex flex-col gap-4 pb-4 pt-1 lg:pb-0 lg:pt-4">
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Terug naar de lijst"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white"
          >
            <ComicArrowLeft className="h-5 w-5" />
          </button>
        )}
        <FoodIcon name={item.name} category={item.category} emoji={item.emoji} size="lg" tone="yellow" className="-rotate-[4deg]" />
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 text-lg font-black leading-[22px] [overflow-wrap:anywhere]">{item.name}</h2>
          <p className="text-[13px] font-bold leading-[18px] text-muted">
            {[MEAL_SHORT[entry.meal_type], logTime(entry), amountText(amount)].filter(Boolean).join(' · ')}
          </p>
        </div>
        <p className="shrink-0 text-right" aria-live="polite">
          <span className="block font-comic text-[40px] font-extrabold leading-[34px] tabular-nums">{nl1(fuel)}</span>
          <span className="text-xs font-black text-muted">brandstof</span>
        </p>
      </div>

      <div>
        <p className="log-label mb-1.5">Hoeveel is op?</p>
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Hoeveel is op?">
          {LEFTOVERS.map((l) => (
            <button
              key={l.factor}
              type="button"
              aria-pressed={factor === l.factor}
              onClick={() => {
                buzz(8)
                setFactor(l.factor)
                setAmount(scaleAmount(item.amount, l.factor))
              }}
              className={`flex min-h-[56px] items-center justify-center rounded-[8px] border-[2.5px] border-ink px-1 text-[15px] font-black ${
                factor === l.factor ? 'bg-comic-yellow shadow-[2px_2px_0_#141414]' : 'bg-white'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setPad(true)}
          className="mt-1 min-h-[48px] text-sm font-black underline underline-offset-4"
        >
          Andere hoeveelheid
        </button>
      </div>

      <div className="-mt-2">
        <p className="log-label mb-1.5">Welk moment?</p>
        <MomentPicker value={meal} stamped={EMPTY} onChange={setMeal} />
      </div>

      {failed && (
        <p role="alert" className="text-center text-sm font-extrabold text-red-text">
          Dat lukte niet. Probeer het nog eens!
        </p>
      )}
      <div className="flex gap-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await removeEntries([entry.id])
              pushToast({
                icon: 'bolt',
                title: `${item.name} is weg`,
                subtitle: 'Toch wel gegeten?',
                tone: 'electric',
                actionLabel: 'Zet terug',
                action: () => void restoreEntries([entry]).catch(() => undefined),
              })
            })
          }
          className="min-h-[60px] rounded-[12px] border-[3px] border-ink bg-white px-4 text-[15px] font-black"
        >
          Haal weg
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            const same = meal === entry.meal_type && JSON.stringify(amount) === JSON.stringify(item.amount)
            if (same) onDone()
            else
              void run(() =>
                updateEntry(entry.id, {
                  food_name: entryName(item.name, amount),
                  protein_grams: fuel,
                  meal_type: meal,
                }),
              )
          }}
          className="comic-heading flex min-h-[60px] flex-1 items-center justify-center gap-2 rounded-[12px] border-[3px] border-ink bg-comic-yellow text-[26px] shadow-[4px_4px_0_#141414] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#141414] disabled:shadow-none"
        >
          <ComicCheck className="h-6 w-6" />
          Klopt zo
        </button>
      </div>
    </div>
  )
}

const EMPTY: ReadonlySet<MealType> = new Set()
