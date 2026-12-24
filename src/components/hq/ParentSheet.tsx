import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ComicCheck, ComicPlus } from '@/components/ComicIcons'
import { Sheet } from '@/components/Sheet'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import type { FoodEntry, MealType } from '@/lib/backend'
import { addDays, formatDateNL, todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { nl1, parseDecimal } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import { MEAL_ORDER, MEAL_SHORT } from '@/lib/i18n'
import { byTime } from '@/lib/plate'
import { EntryTable } from './EntryTable'
import { HqButton, Segments } from './kit'

export type SheetView =
  | { kind: 'day'; date: string }
  | { kind: 'edit'; entry: FoodEntry; fromDay?: boolean }
  | { kind: 'new'; date: string }

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

function dayTitle(date: string): string {
  const today = todayISO()
  if (date === today) return 'Vandaag'
  if (date === addDays(today, -1)) return 'Gisteren'
  return capital(formatDateNL(date))
}

/**
 * The one dialog of the parent screens: a day, a log to edit or a log to add.
 * Its content swaps, so there is never a dialog on top of a dialog.
 */
export function ParentSheet({
  view,
  onView,
  onChanged,
}: {
  view: SheetView | null
  onView: (view: SheetView | null) => void
  /** After a saved change, for screens that hold their own copy of the logs. */
  onChanged?: () => void
}) {
  // Keep the last content while the sheet slides away.
  const last = useRef(view)
  if (view) last.current = view
  const shown = view ?? last.current
  const title = !shown
    ? ''
    : shown.kind === 'day'
      ? dayTitle(shown.date)
      : shown.kind === 'edit'
        ? 'Log aanpassen'
        : `Log voor ${dayTitle(shown.date).toLowerCase()}`

  return (
    <Sheet open={view !== null} onClose={() => onView(null)} title={title}>
      {shown?.kind === 'day' && <DayView date={shown.date} onView={onView} />}
      {shown?.kind === 'edit' && (
        <EntryForm
          key={shown.entry.id}
          entry={shown.entry}
          date={shown.entry.date}
          onDone={() => {
            onChanged?.()
            onView(shown.fromDay ? { kind: 'day', date: shown.entry.date } : null)
          }}
        />
      )}
      {shown?.kind === 'new' && (
        <EntryForm
          key={`new-${shown.date}`}
          date={shown.date}
          onDone={() => {
            // Close: a new log can bring up the celebration, and one dialog is enough.
            onChanged?.()
            onView(null)
          }}
        />
      )}
    </Sheet>
  )
}

function DayView({ date, onView }: { date: string; onView: (view: SheetView) => void }) {
  const entries = useAppStore((s) => s.entries)
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const toggleApproval = useAppStore((s) => s.toggleParentDayApproval)
  const gear = parseGear(heroProfileOf({ familyProfiles, myProfile }))

  const rows = entries.filter((e) => e.date === date).sort(byTime)
  const approved = Boolean(gear.dailyLog[date]?.approved)
  const past = date < todayISO()

  return (
    <div className="flex flex-col gap-4 pb-4 lg:pb-0">
      {rows.length > 0 ? (
        <EntryTable
          narrow
          entries={rows}
          caption={`Logs van ${formatDateNL(date)}`}
          nameOf={(id) => familyProfiles.find((p) => p.id === id)?.display_name ?? 'Onbekend'}
          onEdit={(entry) => onView({ kind: 'edit', entry, fromDay: true })}
        />
      ) : (
        <p className="rounded-[8px] border-2 border-dashed border-locked px-4 py-5 text-center text-sm font-extrabold text-muted">
          Er is nog niets gelogd op deze dag.
        </p>
      )}
      {past && gear.potionTarget > 0 && (
        <p className="text-sm font-bold text-muted">
          Superdrankje: {gear.dailyLog[date]?.potions ?? 0} van {gear.potionTarget} genomen.
        </p>
      )}
      <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2">
        <HqButton onClick={() => onView({ kind: 'new', date })}>
          <ComicPlus className="h-[18px] w-[18px]" />
          Log toevoegen
        </HqButton>
        <HqButton tone={approved ? 'green' : 'white'} aria-pressed={approved} onClick={() => void toggleApproval(date)}>
          <ComicCheck className="h-[18px] w-[18px]" />
          {approved ? 'Dag afgetekend' : 'Dag aftekenen'}
        </HqButton>
      </div>
      <p className="text-xs font-bold leading-4 text-muted">
        {past
          ? 'Aftekenen zet de dag op compleet in jullie overzicht. De logstreak van die dag is al geteld.'
          : 'Aftekenen telt vandaag mee voor de logstreak, ook zonder alle logs.'}
      </p>
    </div>
  )
}

function EntryForm({ entry, date, onDone }: { entry?: FoodEntry; date: string; onDone: () => void }) {
  const addEntry = useAppStore((s) => s.addEntry)
  const updateEntry = useAppStore((s) => s.updateEntry)
  const removeEntries = useAppStore((s) => s.removeEntries)

  const [name, setName] = useState(entry?.food_name ?? '')
  const [grams, setGrams] = useState(entry ? String(Number(entry.protein_grams)).replace('.', ',') : '')
  const [meal, setMeal] = useState<MealType>(entry?.meal_type ?? 'breakfast')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sure, setSure] = useState(false)

  useEffect(() => {
    if (!sure) return
    const id = setTimeout(() => setSure(false), 5000)
    return () => clearTimeout(id)
  }, [sure])

  const parsed = parseDecimal(grams)
  const valid = Number.isFinite(parsed) && parsed >= 0 && parsed <= 99
  const rounded = Math.round(parsed * 10) / 10

  async function run(action: () => Promise<void>) {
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

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) {
      setError('Vul een getal in tussen 0 en 99.')
      return
    }
    const values = { food_name: name.trim(), protein_grams: rounded, meal_type: meal }
    void run(() => (entry ? updateEntry(entry.id, values) : addEntry({ ...values, source: 'manual', date })))
  }

  return (
    <form className="flex flex-col gap-4 pb-4 lg:pb-0" onSubmit={submit} noValidate>
      <div>
        <label className="log-label block" htmlFor="ed-name">
          Omschrijving
        </label>
        <input
          id="ed-name"
          className="mt-1.5 h-12 w-full rounded-[8px] border-2 border-ink bg-white px-3.5 text-base font-extrabold"
          value={name}
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div>
        <label className="log-label block" htmlFor="ed-grams">
          Eiwit (gram)
        </label>
        <div className="mt-1.5 flex items-center gap-3">
          <input
            id="ed-grams"
            className="h-14 w-[130px] rounded-[8px] border-2 border-ink bg-white px-3 text-center font-comic text-[32px] font-extrabold tabular-nums"
            inputMode="decimal"
            autoComplete="off"
            value={grams}
            onChange={(e) => {
              setError(null)
              setGrams(e.target.value.replace(/[^0-9.,]/g, ''))
            }}
          />
          <p className="text-sm font-extrabold text-muted" aria-live="polite">
            {valid ? `${nl1(rounded)} g ≈ ${gramsToPhe(rounded)} mg Phe` : 'Bijvoorbeeld 1,5'}
          </p>
        </div>
      </div>
      <div>
        <p className="log-label mb-1.5">Eetmoment</p>
        <Segments
          label="Eetmoment"
          options={MEAL_ORDER.map((m) => ({ value: m, label: MEAL_SHORT[m] }))}
          value={meal}
          onChange={setMeal}
          className="[&>button]:px-0.5 [&>button]:text-xs"
        />
      </div>
      {error && (
        <p role="alert" className="rounded-[8px] border-2 border-ink bg-zone-warn px-3 py-2 text-sm font-extrabold">
          {error}
        </p>
      )}
      <div className="flex gap-2.5">
        {entry && (
          <HqButton
            disabled={busy}
            className={sure ? '!bg-comic-red !text-white' : ''}
            onClick={() => (sure ? void run(() => removeEntries([entry.id])) : setSure(true))}
          >
            {sure ? 'Zeker weten?' : 'Verwijderen'}
          </HqButton>
        )}
        <HqButton type="submit" tone="yellow" disabled={busy} className="flex-1">
          {busy ? 'Bezig…' : 'Opslaan'}
        </HqButton>
      </div>
    </form>
  )
}
