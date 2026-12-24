import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { StreakCard } from '@/components/basis/StreakCard'
import {
  ComicArrowLeft,
  ComicArrowRight,
  ComicBolt,
  ComicCheck,
  ComicCross,
  ComicEye,
  ComicPencil,
  ComicScanFrame,
} from '@/components/ComicIcons'
import { FixSheet, type FixView } from '@/components/plate/FixSheet'
import { Panel } from '@/components/ui'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { backend, type FoodEntry, type MealType } from '@/lib/backend'
import { addDays, formatDateNL, logTime, todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { nl1 } from '@/lib/format'
import { gramsToPhe, isDayComplete } from '@/lib/gamification'
import { MEAL_ORDER, MEAL_SHORT } from '@/lib/i18n'
import { defaultMealType } from '@/lib/meals'
import { byTime, canFix } from '@/lib/plate'

const PEN = 'text-[#1E3A8A]'
const RED_PEN = 'text-red-text'
const DAYS_BACK = 6

const WRITE_LABEL: Record<MealType, string> = {
  breakfast: 'Schrijf je ontbijt op',
  lunch: 'Schrijf je middageten op',
  snack: 'Schrijf je tussendoortje op',
  dinner: 'Schrijf je avondeten op',
}

function weekday(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('nl-NL', { weekday: 'long' })
}

/**
 * Handwritten day page (`reference/schrift.html`) in a Dutch lined school
 * notebook. Child-safe by default: amounts only show when opened from the
 * parents' side (`?ouders=1`) or through the switch for parents.
 */
export function NotebookScreen() {
  const { date: paramDate } = useParams<{ date?: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const storeEntries = useAppStore((s) => s.entries)

  const today = todayISO()
  const date =
    paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) && paramDate <= today ? paramDate : today
  const isToday = date === today

  const openedByParent = searchParams.get('ouders') === '1' || myProfile?.role === 'sidekick'
  const [showNumbers, setShowNumbers] = useState(openedByParent)
  const [fix, setFix] = useState<FixView | null>(null)
  const [fetched, setFetched] = useState<{ date: string; rows: FoodEntry[] } | null>(null)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)

  // The store holds the last 60 days, unsent changes included; older pages come from the backend.
  const inStore = date >= addDays(today, -58)
  useEffect(() => {
    if (inStore) return
    let cancelled = false
    backend
      .listEntries(date, date)
      .then((rows) => {
        if (!cancelled) setFetched({ date, rows })
      })
      .catch(() => {
        if (!cancelled) setFetched(null)
      })
    return () => {
      cancelled = true
    }
  }, [date, inStore])

  const entries = useMemo(() => {
    const source = !inStore && fetched?.date === date ? fetched.rows : storeEntries.filter((e) => e.date === date)
    return [...source].sort(byTime)
  }, [fetched, storeEntries, date, inStore])

  function dayState(iso: string, rows: FoodEntry[]) {
    const log = gear.dailyLog?.[iso]
    const potions = iso === today ? gear.daily.potionsTaken : (log?.potions ?? 0)
    return {
      potions,
      approved: Boolean(log?.approved),
      complete: isDayComplete({
        entries: rows,
        date: iso,
        potionsTaken: potions,
        potionTarget: gear.potionTarget,
        parentApproved: Boolean(log?.approved),
      }),
      stamps: new Set(rows.filter((e) => e.date === iso).map((e) => e.meal_type)).size,
    }
  }

  const day = dayState(date, entries)
  const total = entries.reduce((sum, e) => sum + Number(e.protein_grams), 0)
  const limit = Number(hero?.daily_protein_limit ?? 8)
  const logged = new Set(entries.map((e) => e.meal_type))
  const suggested = defaultMealType()
  const nextMeal = logged.has(suggested) ? MEAL_ORDER.find((m) => !logged.has(m)) : suggested

  function goTo(next: string) {
    navigate(`/schrift/${next > today ? today : next}${showNumbers ? '?ouders=1' : ''}`, { replace: true })
  }

  const note = day.approved
    ? 'Afgetekend! Goed gedaan, team.'
    : day.complete
      ? 'Topdag! Alles staat erin.'
      : entries.length === 0
        ? null
        : isToday && day.stamps < 4
          ? `Goed bezig, held! Nog ${4 - day.stamps} ${day.stamps === 3 ? 'stempel' : 'stempels'}.`
          : 'Netjes opgeschreven!'

  return (
    <div className="flex flex-col gap-4 p-4 pt-5 lg:px-7 lg:pt-6">
      <FixSheet view={fix} onView={setFix} />
      <header className="flex min-h-[52px] items-center justify-between gap-3 lg:min-h-[60px]">
        <div className="min-w-0">
          <h1 className="comic-heading text-[27px] lg:text-[34px]">Mijn eetschrift</h1>
          <p className="mt-1.5 truncate text-sm font-extrabold leading-[18px] text-muted">
            {hero?.display_name ? `Schrift van ${hero.display_name}` : 'Alles wat je at, per dag'}
          </p>
        </div>
        <div className="flex shrink-0 gap-3">
          <button
            type="button"
            onClick={() => setShowNumbers((v) => !v)}
            aria-pressed={showNumbers}
            aria-label="Cijfers voor ouders"
            className={`flex h-12 items-center gap-2 rounded-[8px] border-[3px] border-ink px-3 text-[15px] font-black shadow-[3px_3px_0_#141414] transition active:translate-x-px active:translate-y-px ${
              showNumbers ? 'bg-ink text-white' : 'bg-white text-ink'
            }`}
          >
            <ComicEye className="h-6 w-6" />
            <span className="hidden lg:inline">Cijfers voor ouders</span>
          </button>
          <Link
            to={openedByParent ? '/hq' : '/'}
            aria-label="Sluiten"
            className="flex h-12 w-12 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white text-ink shadow-[3px_3px_0_#141414] transition active:translate-x-px active:translate-y-px"
          >
            <ComicCross className="h-6 w-6" />
          </Link>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(290px,366px)]">
        <article
          aria-label={`Bladzijde van ${formatDateNL(date)}`}
          className="relative flex min-h-[560px] flex-col overflow-hidden rounded-[14px] border-[3px] border-ink bg-[#FFFDF4] shadow-[6px_6px_0_#141414] lg:min-h-[min(710px,calc(100dvh-124px))]"
        >
          <div
            aria-hidden="true"
            className="flex h-[44px] shrink-0 items-center justify-around border-b-2 border-line-soft bg-[#F3EDDA] px-4"
          >
            {Array.from({ length: 11 }, (_, i) => (
              <span key={i} className="h-6 w-2.5 rounded-full border-2 border-ink bg-locked" />
            ))}
          </div>

          <div className="notebook-paper relative flex flex-1 flex-col pb-4">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-[54px] w-0.5 bg-[#E58A89] lg:left-[62px]"
            />
            <div className="relative flex min-h-[90px] items-start justify-between gap-3 pl-[66px] pr-4 pt-[18px] lg:pl-[80px] lg:pr-8">
              <h2 className={`font-handwriting text-[31px] font-bold leading-9 first-letter:uppercase lg:text-[36px] ${PEN}`}>
                {formatDateNL(date)}
              </h2>
              {entries.length > 0 && <Stamp count={day.stamps} complete={day.complete} />}
            </div>

            <div className="relative">
              {MEAL_ORDER.map((meal) => {
                const items = entries.filter((e) => e.meal_type === meal)
                if (items.length === 0) {
                  if (!isToday) return null
                  return (
                    <p key={meal} className="flex min-h-9 pl-[66px] pr-4 lg:pl-[80px]">
                      <span className="font-handwriting text-2xl leading-9 text-muted lg:text-[27px]">
                        <Meal meal={meal} />: nog niks opgeschreven…
                      </span>
                    </p>
                  )
                }
                return (
                  <ul key={meal} aria-label={MEAL_SHORT[meal]}>
                    {items.map((entry, i) => (
                      <li key={entry.id} className="flex min-h-9 items-start pr-4 lg:pr-8">
                        <span className="w-[54px] shrink-0 pr-1.5 pt-px text-right text-xs font-extrabold leading-9 text-muted lg:w-[62px]">
                          {logTime(entry)}
                        </span>
                        <span className={`font-handwriting ml-3 min-w-0 flex-1 text-2xl font-bold leading-9 lg:ml-[18px] lg:text-[27px] ${PEN}`}>
                          {i === 0 && (
                            <>
                              <Meal meal={meal} />:{' '}
                            </>
                          )}
                          {entry.food_name || 'iets lekkers'}
                          {entry.source === 'scan' && (
                            <ComicScanFrame className="ml-2 inline-block h-4 w-4 align-middle text-muted" />
                          )}
                        </span>
                        {showNumbers && (
                          <span className={`font-handwriting ml-2 shrink-0 text-2xl font-bold leading-9 ${RED_PEN}`}>
                            {nl1(Number(entry.protein_grams))} g
                          </span>
                        )}
                        {i === 0 && (
                          <span
                            aria-hidden="true"
                            className="ml-3 mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-comic-green"
                          >
                            <ComicCheck className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )
              })}

              {(entries.length > 0 || day.potions > 0 || isToday) && (
                <p className="flex min-h-9 items-center gap-3 pl-[66px] pr-4 lg:pl-[80px]">
                  <span className={`font-handwriting text-2xl font-bold leading-9 lg:text-[27px] ${PEN}`}>
                    <span className="underline underline-offset-4">Superdrankje</span>: {day.potions} van de{' '}
                    {gear.potionTarget} op
                  </span>
                </p>
              )}
              {!isToday && entries.length === 0 && (
                <p className="font-handwriting pl-[66px] pr-4 text-2xl leading-9 text-muted lg:pl-[80px] lg:text-[27px]">
                  Deze bladzijde is leeg gebleven.
                </p>
              )}

              {showNumbers && entries.length > 0 && (
                <p className={`font-handwriting mt-9 pl-[66px] pr-4 text-2xl font-bold leading-9 lg:pl-[80px] lg:text-[27px] ${RED_PEN}`}>
                  Totaal: {nl1(total)} van {nl1(limit)} g eiwit ({gramsToPhe(total)} mg Phe)
                </p>
              )}
              {note && (
                <p className={`font-handwriting mt-9 -rotate-1 pl-[66px] pr-4 text-[27px] font-bold leading-9 lg:pl-[80px] lg:text-[30px] ${RED_PEN}`}>
                  {note}
                </p>
              )}
              {!openedByParent && (
                <div className="ml-[66px] mr-4 mt-5 flex flex-wrap gap-3 lg:ml-[80px]">
                  {isToday && nextMeal && (
                    <Link
                      to={`/add?meal=${nextMeal}`}
                      className="comic-heading inline-flex min-h-[56px] items-center gap-2 rounded-[10px] border-[3px] border-ink bg-comic-yellow px-3.5 text-[19px] text-ink shadow-[4px_4px_0_#141414] transition active:translate-x-px active:translate-y-px lg:px-6 lg:text-[24px]"
                    >
                      <ComicBolt className="h-6 w-6 shrink-0" />
                      {WRITE_LABEL[nextMeal]}
                    </Link>
                  )}
                  {entries.length > 0 && canFix(date, today) && (
                    <button
                      type="button"
                      onClick={() => setFix({ kind: 'day', date })}
                      className="inline-flex min-h-[56px] items-center gap-2 rounded-[10px] border-[3px] border-ink bg-white px-4 text-[15px] font-black text-ink shadow-[4px_4px_0_#141414] transition active:translate-x-px active:translate-y-px"
                    >
                      <ComicPencil className="h-5 w-5 shrink-0" />
                      Iets verbeteren
                    </button>
                  )}
                </div>
              )}
            </div>

            <nav
              aria-label="Bladeren"
              className="relative mt-auto flex items-center justify-between gap-2 px-3 pt-8 lg:pl-[80px] lg:pr-8"
            >
              <TurnButton label="Vorige dag" onClick={() => goTo(addDays(date, -1))}>
                <ComicArrowLeft className="h-5 w-5" />
                <span className="hidden capitalize min-[430px]:inline">{weekday(addDays(date, -1))}</span>
              </TurnButton>
              <label className="relative flex min-h-12 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center text-[15px] font-black text-ink">
                <span className="first-letter:uppercase">{isToday ? 'Vandaag' : weekday(date)}</span>
                <span className="text-xs font-extrabold text-muted underline underline-offset-2">Kies een datum</span>
                <input
                  type="date"
                  value={date}
                  max={today}
                  onChange={(e) => {
                    if (e.target.value) goTo(e.target.value)
                  }}
                  aria-label="Kies een datum"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>
              <TurnButton label="Volgende dag" disabled={isToday} onClick={() => goTo(addDays(date, 1))}>
                <span className="hidden capitalize min-[430px]:inline">
                  {isToday ? 'Morgen' : weekday(addDays(date, 1))}
                </span>
                <ComicArrowRight className="h-5 w-5" />
              </TurnButton>
            </nav>
          </div>
        </article>

        <aside className="flex flex-col gap-5">
          <StreakCard
            streak={hero?.streak_current ?? 0}
            shields={hero?.streak_shields ?? 0}
            today={today}
            entries={storeEntries}
            gear={gear}
            className=""
          />
          <Panel aria-label="Terugbladeren" className="p-4">
            <h2 className="comic-heading text-[26px]">Terugbladeren</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {Array.from({ length: DAYS_BACK + 1 }, (_, i) => addDays(today, -i))
                .filter((iso) => iso !== date)
                .slice(0, DAYS_BACK)
                .map((iso) => {
                  const state = dayState(iso, storeEntries)
                  return (
                    <li key={iso}>
                      <button
                        type="button"
                        onClick={() => goTo(iso)}
                        className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-[8px] px-3 text-left text-sm font-black transition active:translate-y-px ${
                          state.stamps > 0
                            ? 'border-[2.5px] border-ink bg-white text-ink'
                            : 'border-[2.5px] border-dashed border-locked bg-white text-muted'
                        }`}
                      >
                        <span className="first-letter:uppercase">{iso === today ? 'Vandaag' : formatDateNL(iso)}</span>
                        {state.complete ? (
                          <span className="shrink-0 rounded-[6px] border-2 border-ink bg-comic-green px-2 text-xs leading-5 text-ink">
                            Vol
                          </span>
                        ) : (
                          <span className="shrink-0 text-xs font-extrabold text-muted">
                            {state.stamps > 0 ? `${state.stamps} van 4` : 'Lege bladzijde'}
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
            </ul>
          </Panel>
        </aside>
      </div>
    </div>
  )
}

function Meal({ meal }: { meal: MealType }) {
  return <span className="underline underline-offset-4">{MEAL_SHORT[meal]}</span>
}

/** Rubber stamp in red ink: stamps of the day, or a full page. */
function Stamp({ count, complete }: { count: number; complete: boolean }) {
  return (
    <span
      className={`comic-heading -mt-1 flex h-[84px] w-[84px] shrink-0 rotate-[9deg] flex-col items-center justify-center rounded-full border-[3px] border-double text-center lg:h-[92px] lg:w-[92px] ${
        complete ? 'border-green-text text-green-text' : 'border-red-text text-red-text'
      }`}
    >
      <span className="text-[25px]">{complete ? 'Vol!' : `${count} / 4`}</span>
      <span className="mt-0.5 text-[13px]">{complete ? 'Topdag' : 'stempels'}</span>
    </span>
  )
}

function TurnButton({
  label,
  disabled = false,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-12 min-w-[48px] items-center justify-center gap-1.5 rounded-[8px] bg-[#FFFDF4] px-3 text-[15px] font-black transition active:translate-y-px ${
        disabled ? 'border-[2.5px] border-dashed border-locked text-muted' : 'border-[2.5px] border-ink text-ink'
      }`}
    >
      {children}
    </button>
  )
}
