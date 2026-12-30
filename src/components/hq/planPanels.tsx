import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ComicCheck } from '@/components/ComicIcons'
import { FoodIcon } from '@/components/FoodIcon'
import { Panel } from '@/components/ui'
import { useAppStore } from '@/hooks/useAppStore'
import { useDayPlan } from '@/hooks/useDayPlan'
import type { FoodEntry } from '@/lib/backend'
import { addDays, formatDateNL, logTime } from '@/lib/dates'
import { planFuel } from '@/lib/dayPlan'
import { nl1, nl2 } from '@/lib/format'
import { dayTotal } from '@/lib/gamification'
import { MEAL_ORDER, MEAL_SHORT } from '@/lib/i18n'
import type { ReviewItem } from '@/lib/logCheck'
import { hasMomentStarted, isStillAhead } from '@/lib/nextUp'
import { parseEntryName } from '@/lib/plate'
import { hqButton } from './hqButton'
import { HqButton, HqTitle, Segments } from './kit'

const names = (list: readonly string[]) => list.map((n) => parseEntryName(n).name || 'Zonder naam').join(', ')

/** The day per moment: what is eaten, what is laid out and where there is still a gap. */
export function DayPlanPanel({
  entries,
  limit,
  today,
  now,
  heroName,
}: {
  entries: readonly FoodEntry[]
  limit: number
  today: string
  now: Date
  heroName: string
}) {
  const tomorrow = addDays(today, 1)
  const [picked, setPicked] = useState<'today' | 'tomorrow'>('today')
  const date = picked === 'today' ? today : tomorrow
  const plan = useDayPlan(date)
  const reserved = plan.reserved()
  const left = limit - dayTotal(entries as FoodEntry[], date) - reserved

  return (
    <Panel mode="parent" aria-label="Dagplanning" className="p-4 lg:px-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <HqTitle sub={left >= 0 ? `Nog ${nl1(left)} g vrij${reserved > 0 ? `, na ${nl1(reserved)} g klaargezet` : ''}` : `${nl1(-left)} g te veel met wat klaarstaat`}>
          Klaarzetten
        </HqTitle>
        <Segments
          label="Dag om klaar te zetten"
          options={[
            { value: 'today' as const, label: 'Vandaag' },
            { value: 'tomorrow' as const, label: 'Morgen' },
          ]}
          value={picked}
          onChange={setPicked}
        />
      </div>
      <ul className="flex flex-col">
        {MEAL_ORDER.map((meal) => {
          const rows = entries.filter((e) => e.date === date && e.meal_type === meal)
          const waiting = plan.open[meal]
          const ahead = date !== today || isStillAhead(meal, now)
          const fuel = rows.length > 0 ? rows.reduce((sum, e) => sum + Number(e.protein_grams), 0) : planFuel(waiting)
          const to = `/hq/log?datum=${date}&meal=${meal}`
          return (
            <li key={meal} className="flex min-h-[60px] items-center gap-3 border-t-[1.5px] border-line-soft py-1 first:border-t-0">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-sm font-black leading-[18px]">
                  {MEAL_SHORT[meal]}
                  {rows.length > 0 && <ComicCheck className="h-3 w-3" />}
                  {rows.length === 0 && waiting && (
                    <span className="rounded-[5px] border-2 border-ink bg-blue-soft px-1 text-[11px] font-black leading-4">Klaar</span>
                  )}
                </p>
                <p className="line-clamp-2 text-xs font-bold leading-4 text-muted">
                  {rows.length > 0
                    ? names(rows.map((e) => e.food_name))
                    : waiting
                      ? waiting.items.map((i) => i.name).join(', ')
                      : ahead
                        ? 'Nog niets bedacht'
                        : 'Niet gelogd'}
                </p>
              </div>
              {(rows.length > 0 || waiting) && (
                <p className="shrink-0 whitespace-nowrap font-comic text-[22px] font-extrabold leading-none tabular-nums">{nl2(fuel)} g</p>
              )}
              {rows.length === 0 && (
                <Link to={waiting ? `${to}&zet=klaar` : to} aria-label={`${MEAL_SHORT[meal]} ${waiting ? 'aanpassen' : ahead ? 'klaarzetten' : 'loggen'}`} className={`${hqButton()} shrink-0 !px-3 !text-[13px]`}>
                  {waiting ? 'Aanpassen' : ahead && !(date === today && hasMomentStarted(meal, now)) ? 'Klaarzetten' : 'Loggen'}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
      <p className="mt-1.5 text-xs font-bold leading-4 text-muted">
        Wat klaarstaat ziet {heroName} op de Basis. Eén tik en het is gelogd.
      </p>
    </Panel>
  )
}

const SHOWN = 2

/** Logs that deserve a second look. The child never notices any of this. */
export function ReviewPanel({
  items,
  limit,
  today,
  nameOf,
  onEdit,
}: {
  items: readonly ReviewItem[]
  limit: number
  today: string
  nameOf: (id: string | null) => string
  onEdit: (entry: FoodEntry) => void
}) {
  const markChecked = useAppStore((s) => s.markChecked)
  const removeEntries = useAppStore((s) => s.removeEntries)
  const restoreEntries = useAppStore((s) => s.restoreEntries)
  const pushToast = useAppStore((s) => s.pushToast)
  const [all, setAll] = useState(false)
  const visible = useMemo(() => (all ? items : items.slice(0, SHOWN)), [all, items])
  if (items.length === 0) return null

  function removeTwin(entry: FoodEntry) {
    removeEntries([entry.id]).then(
      () =>
        pushToast({
          icon: 'bolt',
          tone: 'electric',
          title: 'Dubbele log weggehaald',
          subtitle: 'Hij staat er nu één keer in.',
          actionLabel: 'Ongedaan',
          action: () => void restoreEntries([entry]).catch(() => undefined),
        }),
      () => undefined,
    )
  }

  return (
    <Panel mode="parent" aria-label="Even nakijken" className="p-4 lg:px-5">
      <HqTitle sub="Je held merkt hier niets van">Even nakijken</HqTitle>
      <ul className="mt-2.5 flex flex-col gap-2">
        {visible.map((item) => {
          const { entry, reason } = item
          const { name } = parseEntryName(entry.food_name)
          return (
            <li key={entry.id} className="rounded-[8px] border-2 border-ink bg-zone-warn p-2.5">
              <div className="flex items-start gap-2.5">
                <FoodIcon name={name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-black leading-[18px] [overflow-wrap:anywhere]">{entry.food_name || 'Log zonder naam'}</p>
                  <p className="text-xs font-bold leading-4">{explain(item, limit)}</p>
                  <p className="text-xs font-bold leading-4 text-muted">
                    {[
                      nameOf(entry.logged_by),
                      entry.date === today ? 'vandaag' : entry.date === addDays(today, -1) ? 'gisteren' : formatDateNL(entry.date),
                      logTime(entry),
                      MEAL_SHORT[entry.meal_type].toLowerCase(),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <p className="shrink-0 whitespace-nowrap font-comic text-[22px] font-extrabold leading-none tabular-nums">
                  {nl2(Number(entry.protein_grams))} g
                </p>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Small label={`${entry.food_name || 'Log'} klopt`} onClick={() => void markChecked([entry.id])}>
                  <ComicCheck className="h-4 w-4" />
                  Klopt
                </Small>
                {reason === 'double' ? (
                  <Small label={`Tweede ${name} weghalen`} onClick={() => removeTwin(entry)}>
                    Eén weghalen
                  </Small>
                ) : (
                  <Small label={`${entry.food_name || 'Log'} aanpassen`} onClick={() => onEdit(entry)}>
                    Aanpassen
                  </Small>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {items.length > SHOWN && (
        <button type="button" onClick={() => setAll(!all)} className="mt-1 min-h-[48px] text-[13px] font-black underline underline-offset-4">
          {all ? 'Toon minder' : `Toon alle ${items.length}`}
        </button>
      )}
    </Panel>
  )
}

function Small({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <HqButton aria-label={label} onClick={onClick} className="!text-[13px]">
      {children}
    </HqButton>
  )
}

function explain({ entry, reason, usual }: ReviewItem, limit: number): string {
  switch (reason) {
    case 'double':
      return `Staat twee keer bij ${MEAL_SHORT[entry.meal_type].toLowerCase()}.`
    case 'amount':
      return `Dat is veel meer dan anders. Meestal ${nl2(Number(usual))} g.`
    case 'other':
      return `Jullie eten meestal ${usual}. Klopt de soort?`
    case 'big':
      return `Dat is ${Math.round((Number(entry.protein_grams) / limit) * 100)}% van het dagbudget in één keer.`
    case 'nameless':
      return 'Er staat niet bij wat het was.'
  }
}
