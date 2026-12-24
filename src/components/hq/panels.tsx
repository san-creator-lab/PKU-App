import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ComicBottle, ComicCheck, ComicMinus, ComicPlate } from '@/components/ComicIcons'
import { Panel } from '@/components/ui'
import { WeekChart } from '@/components/WeekChart'
import type { FoodEntry, Profile } from '@/lib/backend'
import { formatDateNL } from '@/lib/dates'
import type { Gear } from '@/lib/economy'
import { nl1 } from '@/lib/format'
import { dayTotal, gramsToPhe, zoneFor, type PowerZone } from '@/lib/gamification'
import { momentStart } from '@/lib/nextUp'
import { selfLogged, trendDays, trendStats, type AttentionItem } from '@/lib/parentInsights'
import { BudgetBar } from './BudgetBar'
import { EntryTable } from './EntryTable'
import { hqButton } from './hqButton'
import { Figure, HqButton, HqTitle, Segments } from './kit'

const ZONE: Record<PowerZone, { label: string; tone: string }> = {
  green: { label: 'Groene zone', tone: 'bg-comic-green text-ink' },
  yellow: { label: 'Let op', tone: 'bg-zone-warn text-ink' },
  red: { label: 'Bijna vol', tone: 'bg-zone-full text-ink' },
  over: { label: 'Boven budget', tone: 'bg-night text-white' },
}

const MEAL_NAME: Record<string, string> = {
  breakfast: 'Ontbijt',
  lunch: 'Middageten',
  snack: 'Tussendoor',
  dinner: 'Avondeten',
}

/** "jam en jelly", "a, b en c". */
const listNL = (names: string[]) =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} en ${names[names.length - 1]}`

const days = (n: number) => `${n} ${n === 1 ? 'dag' : 'dgn'}`

export function TodayPanel({
  entries,
  limit,
  today,
  approved,
  onApprove,
  onEdit,
  nameOf,
}: {
  entries: FoodEntry[]
  limit: number
  today: string
  approved: boolean
  onApprove: () => void
  onEdit: (entry: FoodEntry) => void
  nameOf: (id: string) => string
}) {
  const rows = useMemo(
    () => entries.filter((e) => e.date === today).sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [entries, today],
  )
  const total = dayTotal(entries, today)
  const zone = ZONE[zoneFor(total, limit)]

  return (
    <Panel mode="parent" aria-label="Vandaag" className="flex flex-col px-4 py-4 lg:px-5 lg:py-[18px]">
      <div className="flex items-end justify-between gap-3">
        <Figure value={nl1(total)} unit={`/ ${nl1(limit)} g eiwit`} className="text-[52px] lg:text-[64px]" />
        <div className="flex flex-col items-end gap-1.5 pb-1">
          <span className={`whitespace-nowrap rounded-[6px] border-2 border-ink px-2.5 py-0.5 text-[13px] font-black ${zone.tone}`}>
            {zone.label}
          </span>
          <span className="whitespace-nowrap text-[13px] font-extrabold text-muted lg:text-sm">
            ≈ {gramsToPhe(total)} / {gramsToPhe(limit)} mg Phe
          </span>
        </div>
      </div>
      <div className="mt-3.5">
        <BudgetBar total={total} limit={limit} />
      </div>
      <div className="mt-3">
        {rows.length > 0 ? (
          <EntryTable entries={rows} caption="Logs van vandaag" nameOf={nameOf} onEdit={onEdit} totalLabel="Totaal tot nu toe" />
        ) : (
          <p className="rounded-[8px] border-2 border-dashed border-locked px-4 py-7 text-center text-sm font-extrabold text-muted">
            Nog niets gelogd vandaag.
          </p>
        )}
      </div>
      <div className="mt-3 flex flex-col gap-2.5 min-[480px]:flex-row min-[480px]:items-center">
        <HqButton tone={approved ? 'green' : 'white'} aria-pressed={approved} onClick={onApprove} className="shrink-0">
          <ComicCheck className="h-[18px] w-[18px]" />
          {approved ? 'Dag afgetekend' : 'Dag aftekenen'}
        </HqButton>
        <p className="text-xs font-bold leading-4 text-muted">
          De logstreak telt bij 3 logs en alle drankjes, of als je de dag aftekent (vakantie, logeren).
        </p>
      </div>
    </Panel>
  )
}

export function DrinkPanel({
  taken,
  target,
  onAdd,
  onUndo,
}: {
  taken: number
  target: number
  onAdd: () => void
  onUndo: () => void
}) {
  const left = Math.max(0, target - taken)
  return (
    <Panel mode="parent" aria-label="Aminozuurmengsel" className="flex flex-col p-4">
      <HqTitle sub="Superdrankje · telt 0 g mee">Aminozuurmengsel</HqTitle>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <Figure value={Math.min(taken, target)} unit={`van ${target} genomen`} />
        <span aria-hidden="true" className="flex gap-1">
          {Array.from({ length: target }, (_, i) => (
            <svg
              key={i}
              viewBox="0 0 18 34"
              fill={i < taken ? '#00A8E8' : '#FFFFFF'}
              stroke="#141414"
              strokeWidth="2.4"
              strokeLinejoin="round"
              className={target > 3 ? 'h-6 w-3' : 'h-[30px] w-4'}
            >
              <path d="M6 2h6v6l4 5v17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V13l4-5z" />
            </svg>
          ))}
        </span>
      </div>
      <p className="mb-3 mt-2 text-[13px] font-bold leading-[18px]">
        {left > 0 ? `Nog ${left} te gaan. Telt mee voor de logstreak van vandaag.` : 'Alles genomen voor vandaag.'}
      </p>
      <div className="mt-auto flex gap-2">
        <HqButton aria-label="Corrigeer: 1 drankje minder" disabled={taken <= 0} onClick={onUndo} className="w-12 shrink-0 !px-0">
          <ComicMinus className="h-5 w-5" />
        </HqButton>
        <HqButton tone="blue" disabled={left === 0} onClick={onAdd} className="flex-1">
          +1 genomen
        </HqButton>
      </div>
    </Panel>
  )
}

export function SelfLoggedPanel({
  entries,
  hero,
  today,
  nameOf,
}: {
  entries: FoodEntry[]
  hero: Profile | null
  today: string
  nameOf: (id: string) => string
}) {
  const own = hero?.role === 'hero'
  const share = selfLogged(entries, own ? hero.id : '', today)
  const { week, today: day, percent, helpersToday } = share
  return (
    <Panel mode="parent" aria-label="Zelf gelogd" className="flex min-w-0 flex-1 flex-col p-4">
      <HqTitle sub={own ? `Deze week, door ${hero.display_name} zelf` : undefined}>Zelf gelogd</HqTitle>
      {!own ? (
        <p className="mt-2.5 text-[13px] font-bold leading-[18px] text-muted">
          Zodra je held meedoet met de teamcode, zie je hier wie er logt.
        </p>
      ) : (
        <>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <Figure value={week.self} unit={`van ${week.total} logs`} />
            {percent !== null && (
              <span className="font-comic text-[28px] font-extrabold leading-none text-green-text">{percent}%</span>
            )}
          </div>
          <div
            role="progressbar"
            aria-label={`${week.self} van ${week.total} logs zelf gedaan`}
            aria-valuemin={0}
            aria-valuemax={Math.max(1, week.total)}
            aria-valuenow={week.self}
            className="mt-2 h-3.5 overflow-hidden rounded-[4px] border-2 border-ink bg-white"
          >
            <div
              className={`h-full bg-comic-green ${percent && percent < 100 ? 'border-r-2 border-ink' : ''}`}
              style={{ width: `${percent ?? 0}%` }}
            />
          </div>
          <p className="mb-3 mt-2.5 text-[13px] font-bold leading-[18px]">
            {day.total === 0
              ? 'Vandaag nog geen logs.'
              : day.self === day.total
                ? `Vandaag ${day.total === 1 ? 'de eerste log' : `alle ${day.total} logs`} zelf gedaan.`
                : `Vandaag ${day.self} van ${day.total} zelf. ${listNL(helpersToday.map(nameOf))} hielp mee.`}
          </p>
          <p className="mt-auto text-xs font-extrabold leading-4 text-muted">
            Logstreak: {hero.streak_current} {hero.streak_current === 1 ? 'dag' : 'dagen'}
            {hero.streak_shields > 0 && ` · ${hero.streak_shields} ${hero.streak_shields === 1 ? 'schild' : 'schilden'} paraat`}
          </p>
        </>
      )}
    </Panel>
  )
}

export type TrendRange = 7 | 14 | 30

export function TrendPanel({
  entries,
  limit,
  today,
  range,
  onRange,
  onOpen,
}: {
  entries: FoodEntry[]
  limit: number
  today: string
  range: TrendRange
  onRange: (range: TrendRange) => void
  onOpen: (date: string) => void
}) {
  const data = useMemo(() => trendDays(entries, limit, today, range), [entries, limit, today, range])
  const stats = useMemo(() => trendStats(data), [data])
  return (
    <Panel mode="parent" aria-label="Trend" className="p-4 lg:px-[18px]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <HqTitle>Trend, eiwit per dag</HqTitle>
        <Segments
          label="Periode"
          options={[
            { value: 7, label: '7d' },
            { value: 14, label: '14d' },
            { value: 30, label: '30d' },
          ]}
          value={range}
          onChange={onRange}
        />
      </div>
      <WeekChart days={data} limit={limit} onOpen={onOpen} />
      <dl className="mt-3 grid grid-cols-4 gap-1.5 text-center min-[430px]:gap-2">
        <Stat label="gem./dag" value={stats.average === null ? '–' : `${nl1(stats.average)} g`} className="border-ink bg-paper-calm" />
        <Stat label="groene dagen" value={days(stats.within)} className="border-ink bg-[#D9F5E5]" />
        <Stat label="erboven" value={days(stats.over)} className="border-ink bg-[#DDE1EE]" />
        <Stat label="niet gelogd" value={days(stats.none)} className="border-dashed border-muted bg-white" />
      </dl>
    </Panel>
  )
}

function Stat({ label, value, className }: { label: string; value: string; className: string }) {
  return (
    <div className={`flex flex-col justify-between rounded-[8px] border-2 px-1 py-2 ${className}`}>
      <dt className="text-[11px] font-extrabold leading-[13px] text-[#3F3A2C]">{label}</dt>
      <dd className="mt-1 whitespace-nowrap font-comic text-[22px] font-extrabold leading-none lg:text-2xl">{value}</dd>
    </div>
  )
}

const SHOWN = 3

export function AttentionPanel({
  items,
  gear,
  onDrink,
  onOpen,
}: {
  items: AttentionItem[]
  gear: Pick<Gear, 'potionTarget'>
  onDrink: () => void
  onOpen: (date: string) => void
}) {
  const [all, setAll] = useState(false)
  const visible = all ? items : items.slice(0, SHOWN)
  return (
    <Panel mode="parent" aria-label="Vraagt aandacht" className="flex flex-col p-4 lg:px-[18px]">
      <div className="flex items-center justify-between gap-3">
        <HqTitle>Vraagt aandacht</HqTitle>
        <Link
          to="/settings?section=meldingen"
          className="-my-2 flex min-h-[48px] items-center text-[13px] font-black text-ink underline underline-offset-4"
        >
          Meldingen instellen
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 flex items-center gap-3 rounded-[8px] border-2 border-ink bg-[#D9F5E5] px-3 py-3.5 text-sm font-black">
          <ComicCheck className="h-5 w-5 shrink-0" />
          Alles is bij. Niets te doen.
        </p>
      ) : (
        <ul className="mt-2.5 flex flex-col gap-2">
          {visible.map((item) => (
            <li
              key={item.kind === 'day' ? item.date : item.kind}
              className="flex min-h-[64px] items-center gap-3 rounded-[8px] border-2 border-ink bg-paper-calm py-1.5 pl-3 pr-2"
            >
              <AttentionRow item={item} target={gear.potionTarget} onDrink={onDrink} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      )}
      {items.length > SHOWN && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-1 min-h-[48px] text-[13px] font-black underline underline-offset-4"
        >
          {all ? 'Toon minder' : `Toon alle ${items.length}`}
        </button>
      )}
    </Panel>
  )
}

function AttentionRow({
  item,
  target,
  onDrink,
  onOpen,
}: {
  item: AttentionItem
  target: number
  onDrink: () => void
  onOpen: (date: string) => void
}) {
  if (item.kind === 'meal') {
    return (
      <>
        <ComicPlate className="h-[22px] w-[22px] shrink-0" />
        <RowText title={`${MEAL_NAME[item.meal]} nog niet gelogd`} sub={`Aan de beurt sinds ${momentStart(item.meal)}`} />
        <Link to={`/add?meal=${item.meal}`} className={`${hqButton()} shrink-0 !px-3.5 !text-[13px]`}>
          Log nu
        </Link>
      </>
    )
  }
  if (item.kind === 'potion') {
    return (
      <>
        <ComicBottle className="h-7 w-[22px] shrink-0" />
        <RowText
          title={target === 1 ? 'Superdrankje staat nog open' : `Superdrankje ${item.number} staat nog open`}
          sub="Nodig om de dag compleet te maken"
        />
        <HqButton aria-label="Superdrankje 1 erbij" onClick={onDrink} className="shrink-0 !px-3.5 !text-[13px]">
          +1
        </HqButton>
      </>
    )
  }
  const date = formatDateNL(item.date)
  const reason = { log: 'geen log', meals: `${item.logs} van 3 logs`, potions: 'drankje mist' }[item.missing]
  return (
    <>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-[22px] w-[22px] shrink-0"
        aria-hidden="true"
      >
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <path d="M4 10h16M9 3v4M15 3v4" />
      </svg>
      <RowText title={`${date.charAt(0).toUpperCase()}${date.slice(1)}: ${reason}`} sub="Alsnog invullen of aftekenen" />
      <HqButton aria-label={`Open ${date}`} onClick={() => onOpen(item.date)} className="shrink-0 !px-3.5 !text-[13px]">
        Open
      </HqButton>
    </>
  )
}

function RowText({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="text-sm font-black leading-[18px]">{title}</p>
      <p className="text-xs font-bold leading-4 text-muted">{sub}</p>
    </div>
  )
}
