import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ComicCheck, ComicPlus } from '@/components/ComicIcons'
import { Sheet } from '@/components/Sheet'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import type { FoodEntry } from '@/lib/backend'
import { addDays, formatDateNL, todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { byTime } from '@/lib/plate'
import { EditLog } from './EditLog'
import { EntryTable } from './EntryTable'
import { hqButton } from './hqButton'
import { HqButton } from './kit'

export type SheetView = { kind: 'day'; date: string } | { kind: 'edit'; entry: FoodEntry }

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

function dayTitle(date: string): string {
  const today = todayISO()
  if (date === today) return 'Vandaag'
  if (date === addDays(today, -1)) return 'Gisteren'
  return capital(formatDateNL(date))
}

/**
 * The one dialog of the parent screens: a day, or a log to put right.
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
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const nameOf = (id: string | null) => familyProfiles.find((p) => p.id === id)?.display_name ?? 'Onbekend'

  // Keep the last content while the sheet slides away.
  const last = useRef(view)
  if (view) last.current = view
  const shown = view ?? last.current
  const title = !shown
    ? ''
    : shown.kind === 'day'
      ? dayTitle(shown.date)
      : 'Log aanpassen'

  return (
    <Sheet open={view !== null} onClose={() => onView(null)} title={title}>
      {shown?.kind === 'day' && <DayView date={shown.date} nameOf={nameOf} onView={onView} />}
      {shown?.kind === 'edit' && (
        <EditLog
          key={shown.entry.id}
          entry={shown.entry}
          nameOf={nameOf}
          onDone={() => {
            onChanged?.()
            onView(null)
          }}
        />
      )}
    </Sheet>
  )
}

function DayView({ date, nameOf, onView }: { date: string; nameOf: (id: string | null) => string; onView: (view: SheetView) => void }) {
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
          nameOf={nameOf}
          onEdit={(entry) => onView({ kind: 'edit', entry })}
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
        <Link to={`/hq/log?datum=${date}`} className={`${hqButton()} whitespace-nowrap !px-2`}>
          <ComicPlus className="h-[18px] w-[18px]" />
          Log toevoegen
        </Link>
        <HqButton tone={approved ? 'green' : 'white'} aria-pressed={approved} onClick={() => void toggleApproval(date)} className="whitespace-nowrap !px-2">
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
