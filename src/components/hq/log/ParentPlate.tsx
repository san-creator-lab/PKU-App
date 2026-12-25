import type { ReactNode } from 'react'
import { ComicCheck, ComicCross, ComicPlate } from '@/components/ComicIcons'
import { FoodIcon } from '@/components/FoodIcon'
import { BudgetBar } from '@/components/hq/BudgetBar'
import { HqButton } from '@/components/hq/kit'
import type { DayPlan } from '@/hooks/useDayPlan'
import { useParentPlate } from '@/hooks/usePlate'
import type { PlateDeskState } from '@/hooks/usePlateDesk'
import type { MealType } from '@/lib/backend'
import { nl2 } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import { MEAL_SHORT } from '@/lib/i18n'
import { amountDetail, amountText, itemFuel } from '@/lib/plate'

/** The plate as a parent wants it: a list with exact figures and what it does to the day. */
export function ParentPlate({
  desk,
  meal,
  dayName,
  plan,
  heroName,
  busy,
  error,
  canLog,
  canPlan,
  planFirst,
  onLog,
  onPlan,
  onPan,
  onSave,
}: {
  desk: PlateDeskState
  meal: MealType
  /** "vandaag", "gisteren" or a full date. */
  dayName: string
  plan: DayPlan
  heroName: string
  busy: boolean
  error: boolean
  canLog: boolean
  canPlan: boolean
  planFirst: boolean
  onLog: () => void
  onPlan: () => void
  onPan: () => void
  onSave: () => void
}) {
  const items = useParentPlate((s) => s.items)
  const { remove, clear } = useParentPlate.getState()
  const { total, limit } = desk.day
  const added = desk.plateTotal
  const sum = total + added + desk.reserved

  const log = canLog && (
    <HqButton key="log" tone={planFirst ? 'white' : 'yellow'} disabled={busy} onClick={onLog} className="min-h-[56px] flex-1 !text-base">
      <ComicCheck className="h-5 w-5" />
      {busy ? 'Bezig…' : 'Nu loggen'}
    </HqButton>
  )
  const later = canPlan && (
    <HqButton key="plan" tone={planFirst ? 'yellow' : 'blue'} disabled={busy} onClick={onPlan} className="min-h-[56px] flex-1 !text-base">
      <ComicPlate className="h-5 w-5" />
      Klaarzetten
    </HqButton>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black leading-6">{MEAL_SHORT[meal]}</h2>
          <p className="text-[13px] font-bold leading-[18px] text-muted">{dayName}</p>
        </div>
        <p className="text-right" aria-live="polite">
          <span className="block font-comic text-[34px] font-extrabold leading-8 tabular-nums">{nl2(added)} g</span>
          <span className="text-[13px] font-extrabold text-muted">{gramsToPhe(added)} mg Phe</span>
        </p>
      </div>

      {items.length === 0 ? (
        <div className="my-3 flex flex-1 flex-col items-center justify-center gap-2 rounded-[10px] border-2 border-dashed border-locked px-4 py-6 text-center">
          <ComicPlate className="h-9 w-9 text-muted" />
          <p className="text-sm font-black">Nog niets op het bord</p>
          <p className="max-w-[260px] text-[13px] font-bold leading-[18px] text-muted">
            Typ wat {heroName} eet, of kies iets van eerder. Je kunt ook alles in één zin zetten.
          </p>
        </div>
      ) : (
        <>
          <ul aria-label="Op het bord" className="log-scroll -mx-1 mt-2 flex min-h-[64px] flex-1 flex-col overflow-y-auto px-1">
            {items.map((item) => (
              <li key={item.key} className="flex min-h-[56px] items-center gap-2 border-b-[1.5px] border-line-soft last:border-b-0">
                <FoodIcon name={item.name} category={item.category} emoji={item.emoji} size="sm" />
                <div className="min-w-0 flex-1 py-1">
                  <p className="line-clamp-2 text-sm font-black leading-[17px] [overflow-wrap:anywhere]">{item.name}</p>
                  <p className="truncate text-xs font-bold leading-4 text-muted">{amountDetail(item)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => desk.show({ kind: 'edit', item })}
                  aria-label={`Hoeveel ${item.name}? Nu ${amountText(item.amount)}`}
                  className="min-h-[44px] min-w-[58px] shrink-0 rounded-[8px] border-2 border-ink bg-comic-yellow px-1.5 text-sm font-black tabular-nums"
                >
                  {amountText(item.amount)}
                </button>
                <p className="w-[52px] shrink-0 text-right leading-4 tabular-nums">
                  <span className="block text-sm font-black">{nl2(itemFuel(item))} g</span>
                  <span className="block text-xs font-bold text-muted">{gramsToPhe(itemFuel(item))} mg</span>
                </p>
                <button
                  type="button"
                  aria-label={`${item.name} weghalen`}
                  onClick={() => remove(item.key)}
                  className="-mr-2 flex h-12 w-10 shrink-0 items-center justify-center text-muted"
                >
                  <ComicCross className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-x-4 border-t-2 border-ink">
            {items.length > 1 && <TextButton onClick={onPan}>Eén pan: verdeel</TextButton>}
            <TextButton onClick={onSave}>Bewaar als maaltijd</TextButton>
            <TextButton onClick={clear}>Leeg</TextButton>
          </div>
        </>
      )}

      <div className="shrink-0 pt-1">
        <BudgetBar total={total} added={added} reserved={desk.reserved} limit={limit} />
        <p className="mt-2 text-xs font-bold leading-4 text-muted">
          Gelogd {nl2(total)} g
          {added > 0 && ` · dit bord ${nl2(added)} g`}
          {desk.reserved > 0 && ` · klaargezet voor ${plan.reservedFor(meal)} ${nl2(desk.reserved)} g`}
        </p>
        {items.length > 0 && (
          <>
            {sum > limit + 0.004 && (
              <p role="status" className="mt-2 rounded-[8px] border-2 border-ink bg-zone-warn px-3 py-2 text-[13px] font-extrabold leading-[18px]">
                Hiermee komt de dag op {nl2(sum)} g. Dat is {nl2(sum - limit)} g boven het budget.
              </p>
            )}
            {error && (
              <p role="alert" className="mt-2 text-sm font-extrabold text-red-text">
                Opslaan is niet gelukt. Het bord staat er nog.
              </p>
            )}
            <div className="mt-3 flex gap-2.5">{planFirst ? [later, log] : [log, later]}</div>
          </>
        )}
      </div>
    </div>
  )
}

function TextButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="min-h-[48px] text-[13px] font-black underline underline-offset-4">
      {children}
    </button>
  )
}
