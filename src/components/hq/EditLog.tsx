import { useMemo, useState, type FormEvent } from 'react'
import { FoodIcon } from '@/components/FoodIcon'
import { AmountPad } from '@/components/plate/AmountPad'
import { Leftovers } from '@/components/plate/Leftovers'
import { useAppStore } from '@/hooks/useAppStore'
import { useDayFuel } from '@/hooks/useDayFuel'
import { useFoodBook } from '@/hooks/useFoodBook'
import type { FoodEntry, MealType } from '@/lib/backend'
import { logTime, todayISO } from '@/lib/dates'
import { nl2, parseDecimal } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import { MEAL_ORDER, MEAL_SHORT } from '@/lib/i18n'
import { amountText, entryName, entryToItem, itemFuel, scaleAmount, type Amount } from '@/lib/plate'
import { HqButton, Segments } from './kit'

const INPUT = 'mt-1.5 h-12 w-full rounded-[8px] border-2 border-ink bg-white px-3.5 text-base font-extrabold'
const typed = (grams: number) => nl2(grams).replace(/,0$/, '')

/**
 * One log, with everything a parent may want to put right: how much was eaten,
 * the exact protein, the name, the moment and the day. Saving and removing can
 * both be undone, so nothing here has to ask "are you sure?".
 */
export function EditLog({ entry, nameOf, onDone }: { entry: FoodEntry; nameOf: (id: string | null) => string; onDone: () => void }) {
  const updateEntry = useAppStore((s) => s.updateEntry)
  const removeEntries = useAppStore((s) => s.removeEntries)
  const restoreEntries = useAppStore((s) => s.restoreEntries)
  const markChecked = useAppStore((s) => s.markChecked)
  const pushToast = useAppStore((s) => s.pushToast)
  const { find } = useFoodBook(entry.meal_type)
  const item = useMemo(() => entryToItem(entry, find), [entry, find])

  const [name, setName] = useState(item.name)
  const [amount, setAmount] = useState<Amount>(item.amount)
  const [factor, setFactor] = useState<number | null>(1)
  const [grams, setGrams] = useState(typed(Number(entry.protein_grams)))
  const [meal, setMeal] = useState<MealType>(entry.meal_type)
  const [date, setDate] = useState(entry.date)
  const [pad, setPad] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const day = useDayFuel(date)

  const parsed = parseDecimal(grams)
  const valid = Number.isFinite(parsed) && parsed >= 0 && parsed <= 99
  const fuel = Math.round(parsed * 100) / 100

  function eaten(next: Amount, part: number | null) {
    setAmount(next)
    setFactor(part)
    // All of it is what was written down, also when that was a figure of its own.
    setGrams(typed(part === 1 ? Number(entry.protein_grams) : itemFuel({ ...item, amount: next })))
    setError(null)
  }

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await action()
      onDone()
    } catch {
      setError('Opslaan is niet gelukt. Probeer het nog een keer.')
      setBusy(false)
    }
  }

  function save(e: FormEvent) {
    e.preventDefault()
    if (!valid) {
      setError('Vul bij eiwit een getal in tussen 0 en 99.')
      return
    }
    const next = { food_name: entryName(name.trim() || item.name, amount), protein_grams: fuel, meal_type: meal, date }
    const before = {
      food_name: entry.food_name,
      protein_grams: Number(entry.protein_grams),
      meal_type: entry.meal_type,
      date: entry.date,
    }
    if (JSON.stringify(next) === JSON.stringify(before)) {
      onDone()
      return
    }
    void run(async () => {
      await updateEntry(entry.id, next)
      // A parent has looked at it now, so it needs no second look.
      void markChecked([entry.id])
      pushToast({
        icon: 'bolt',
        tone: 'green',
        title: `${name.trim() || 'Log'} aangepast`,
        subtitle: before.protein_grams === fuel ? `Blijft ${nl2(fuel)} g.` : `Van ${nl2(before.protein_grams)} g naar ${nl2(fuel)} g.`,
        actionLabel: 'Ongedaan',
        action: () => void updateEntry(entry.id, before).then(onDone, () => undefined),
      })
    })
  }

  if (pad) {
    const others = day.total - (date === entry.date ? Number(entry.protein_grams) : 0)
    return (
      <AmountPad
        parent
        food={item}
        initial={amount}
        room={day.limit - others}
        confirmLabel="Klaar"
        onConfirm={(next) => {
          eaten(next, null)
          setPad(false)
        }}
      />
    )
  }

  const time = logTime(entry)
  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-4 pb-4 lg:pb-0">
      <div className="flex items-center gap-3">
        <FoodIcon name={item.name} category={item.category} emoji={item.emoji} size="md" />
        <p className="min-w-0 flex-1 text-[13px] font-bold leading-[18px] text-muted">
          <span className="block text-base font-black leading-5 text-ink [overflow-wrap:anywhere]">{item.name || 'Zonder naam'}</span>
          {nameOf(entry.logged_by)}
          {time ? `, ${time}` : ', later ingevuld'}
        </p>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-3">
          <p className="log-label">Hoeveel is op?</p>
          <button type="button" onClick={() => setPad(true)} className="-my-3 min-h-[48px] text-[13px] font-black underline underline-offset-4">
            {amountText(amount)} aanpassen
          </button>
        </div>
        <Leftovers factor={factor} onFactor={(part) => eaten(scaleAmount(item.amount, part), part)} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_116px] gap-3">
        <div>
          <label className="log-label block" htmlFor="ed-name">
            Omschrijving
          </label>
          <input id="ed-name" className={INPUT} value={name} maxLength={120} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="log-label block" htmlFor="ed-grams">
            Eiwit (g)
          </label>
          <input
            id="ed-grams"
            className={`${INPUT} text-center font-comic !text-[28px] tabular-nums`}
            inputMode="decimal"
            autoComplete="off"
            value={grams}
            onChange={(e) => {
              setError(null)
              setGrams(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 6))
            }}
          />
        </div>
        <p className="col-span-2 -mt-1.5 text-right text-xs font-extrabold text-muted" aria-live="polite">
          {valid ? `≈ ${gramsToPhe(fuel)} mg Phe` : 'Bijvoorbeeld 1,25'}
        </p>
      </div>

      <div className="-mt-2">
        <p className="log-label mb-1.5">Moment</p>
        <Segments
          label="Eetmoment"
          options={MEAL_ORDER.map((m) => ({ value: m, label: MEAL_SHORT[m] }))}
          value={meal}
          onChange={setMeal}
          className="[&>button]:px-0.5 [&>button]:text-xs"
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <label className="log-label" htmlFor="ed-date">
          Dag
        </label>
        <input
          id="ed-date"
          type="date"
          className="h-12 rounded-[8px] border-2 border-ink bg-white px-3 text-sm font-extrabold tabular-nums"
          value={date}
          max={todayISO()}
          onChange={(e) => e.target.value && e.target.value <= todayISO() && setDate(e.target.value)}
        />
      </div>

      {error && (
        <p role="alert" className="rounded-[8px] border-2 border-ink bg-zone-warn px-3 py-2 text-sm font-extrabold">
          {error}
        </p>
      )}
      <div className="flex gap-2.5">
        <HqButton
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await removeEntries([entry.id])
              pushToast({
                icon: 'bolt',
                tone: 'electric',
                title: `${item.name || 'Log'} verwijderd`,
                subtitle: `${nl2(Number(entry.protein_grams))} g minder op deze dag.`,
                actionLabel: 'Ongedaan',
                action: () => void restoreEntries([entry]).then(onDone, () => undefined),
              })
            })
          }
        >
          Verwijderen
        </HqButton>
        <HqButton type="submit" tone="yellow" disabled={busy} className="flex-1">
          {busy ? 'Bezig…' : 'Opslaan'}
        </HqButton>
      </div>
    </form>
  )
}
