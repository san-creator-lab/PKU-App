import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { backend, type FoodEntry, type MealType } from '@/lib/backend'
import { addDays, formatDateNL, formatTimeNL, todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { gramsToPhe, isCompleteLogDay } from '@/lib/gamification'
import { MEAL_EMOJI, MEAL_LABELS, t } from '@/lib/i18n'

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack']

/**
 * Handwritten daily notebook page ("Mijn Eetschrift") styled like a real
 * Dutch lined school notebook with spiral rings, ruled blue lines, red margin,
 * and blue ballpoint pen ink.
 *
 * Child-safe by default: protein grams are hidden unless opened from Ouders HQ
 * (`?ouders=1`) or toggled via the subtle parent numbers switch.
 */
export function NotebookScreen() {
  const { date: paramDate } = useParams<{ date?: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const storeEntries = useAppStore((s) => s.entries)

  const today = todayISO()
  const activeDate =
    paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) && paramDate <= today
      ? paramDate
      : today

  const defaultParentMode =
    searchParams.get('ouders') === '1' || myProfile?.role === 'sidekick'
  const [showNumbers, setShowNumbers] = useState(defaultParentMode)
  const [fetchedDay, setFetchedDay] = useState<FoodEntry[] | null>(null)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)

  // Fetch directly from backend so parents can also inspect older days (>60d)
  useEffect(() => {
    let cancelled = false
    backend
      .listEntries(activeDate, activeDate)
      .then((rows) => {
        if (!cancelled) setFetchedDay(rows)
      })
      .catch(() => {
        if (!cancelled) setFetchedDay(null)
      })
    return () => {
      cancelled = true
    }
  }, [activeDate, storeEntries.length])

  const dayEntries = useMemo(() => {
    const source = fetchedDay ?? storeEntries.filter((e) => e.date === activeDate)
    return [...source].sort((a, b) => a.created_at.localeCompare(b.created_at))
  }, [fetchedDay, storeEntries, activeDate])

  const groupedByMeal = useMemo(() => {
    const map = new Map<MealType, FoodEntry[]>()
    for (const m of MEAL_ORDER) map.set(m, [])
    for (const e of dayEntries) {
      const bucket = map.get(e.meal_type) ?? []
      bucket.push(e)
      map.set(e.meal_type, bucket)
    }
    return MEAL_ORDER.map((meal) => ({
      meal,
      items: map.get(meal) ?? [],
    })).filter((g) => g.items.length > 0)
  }, [dayEntries])

  const dayLog = gear.dailyLog?.[activeDate]
  const potionsTaken =
    activeDate === today ? gear.daily.potionsTaken : (dayLog?.potions ?? 0)
  const parentApproved = Boolean(dayLog?.approved)
  const isComplete = isCompleteLogDay({
    entries: dayEntries,
    date: activeDate,
    potionsTaken,
    potionTarget: gear.potionTarget,
    parentApproved,
  })
  const totalGrams = dayEntries.reduce((sum, e) => sum + Number(e.protein_grams), 0)
  const limit = Number(hero?.daily_protein_limit ?? 8)

  function goToDate(next: string) {
    const clamped = next > today ? today : next
    const qs = showNumbers ? '?ouders=1' : ''
    navigate(`/schrift/${clamped}${qs}`)
  }

  return (
    <div className="flex flex-col gap-3.5 p-4 pt-5 pb-10">
      {/* Top header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Link
            to={defaultParentMode ? '/hq' : '/'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white font-display text-xl font-black text-ink shadow-comic-sm"
            aria-label={t('common.back')}
          >
            ←
          </Link>
          <div>
            <h1 className="comic-heading text-2xl leading-tight text-ink">
              📓 Mijn Eetschrift
            </h1>
            <p className="text-xs font-bold text-stone-600">
              {hero?.display_name ? `Schrift van ${hero.display_name}` : 'Dagoverzicht'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowNumbers((v) => !v)}
          className={`min-h-[42px] rounded-[8px] border-2 border-ink px-2.5 py-1 font-display text-xs font-black shadow-comic-sm transition ${
            showNumbers ? 'bg-comic-blue text-white' : 'bg-white text-ink'
          }`}
          aria-pressed={showNumbers}
        >
          {showNumbers ? '👁️ Cijfers aan' : '👁️ Ouders'}
        </button>
      </header>

      {/* Day navigation strip */}
      <div className="comic-panel flex items-center justify-between gap-2 bg-white px-2.5 py-2">
        <button
          type="button"
          onClick={() => goToDate(addDays(activeDate, -1))}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border-2 border-ink bg-paper font-display text-lg font-black text-ink shadow-comic-sm active:translate-y-0.5"
          aria-label="Vorige dag"
        >
          ◀
        </button>

        <div className="flex min-w-0 flex-1 flex-col items-center">
          <span className="font-display text-sm font-black capitalize text-ink">
            {activeDate === today ? 'Vandaag' : formatDateNL(activeDate)}
          </span>
          <label className="mt-0.5 flex items-center gap-1 text-[11px] font-bold text-stone-500">
            <span>📅</span>
            <input
              type="date"
              value={activeDate}
              max={today}
              onChange={(e) => {
                if (e.target.value) goToDate(e.target.value)
              }}
              aria-label="Kies een datum"
              className="cursor-pointer bg-transparent font-bold text-stone-600 underline decoration-dotted"
            />
          </label>
        </div>

        <button
          type="button"
          disabled={activeDate >= today}
          onClick={() => goToDate(addDays(activeDate, 1))}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border-2 border-ink bg-paper font-display text-lg font-black text-ink shadow-comic-sm active:translate-y-0.5 disabled:opacity-35"
          aria-label="Volgende dag"
        >
          ▶
        </button>
      </div>

      {/* Handwritten Lined School Notebook Page */}
      <motion.article
        key={activeDate}
        initial={{ opacity: 0, y: 10, rotate: -0.4 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 22 }}
        className="relative overflow-hidden rounded-[12px] border-[3px] border-ink bg-[#FFFDF4] shadow-[5px_5px_0_#141414]"
        aria-label={`Handgeschreven dagoverzicht van ${formatDateNL(activeDate)}`}
      >
        {/* Spiral binder top edge */}
        <div
          className="flex items-center justify-around border-b-2 border-stone-300/80 bg-[#F7F1DC] px-4 py-2.5"
          aria-hidden="true"
        >
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="flex flex-col items-center">
              <span className="h-3.5 w-2 rounded-full border-2 border-ink bg-stone-400" />
              <span className="-mt-1 h-2.5 w-2.5 rounded-full border-2 border-ink bg-paper" />
            </div>
          ))}
        </div>

        {/* Ruled notebook paper body */}
        <div className="notebook-paper relative min-h-[430px] pb-8 pt-4">
          {/* Vertical red margin line (Dutch school schrift) */}
          <div
            className="pointer-events-none absolute inset-y-0 left-[54px] w-[2px] bg-red-400/65"
            aria-hidden="true"
          />

          {/* Handwritten date heading */}
          <div className="relative pl-[66px] pr-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-blue-900/20 pb-1">
              <h2 className="font-handwriting text-3xl font-bold capitalize leading-none text-[#1E3A8A]">
                {formatDateNL(activeDate)}
              </h2>
              {activeDate === today && (
                <span className="font-handwriting text-lg font-bold text-[#DC2626]">
                  vandaag!
                </span>
              )}
            </div>
          </div>

          {/* Handwritten entries */}
          {groupedByMeal.length === 0 ? (
            <div className="relative flex flex-col items-start gap-3 pl-[66px] pr-5 pt-8">
              <p className="font-handwriting -rotate-1 text-2xl leading-relaxed text-[#1E3A8A]/80">
                Nog niets opgeschreven op deze dag...
              </p>
              {activeDate === today && (
                <Link
                  to="/add"
                  className="btn-hero mt-2 min-h-[48px] text-sm"
                >
                  ✏️ Iets opschrijven
                </Link>
              )}
            </div>
          ) : (
            <div className="relative mt-3 flex flex-col gap-3">
              {groupedByMeal.map(({ meal, items }) => (
                <section key={meal} aria-label={t(MEAL_LABELS[meal])}>
                  <div className="pl-[66px] pr-4">
                    <h3 className="font-handwriting inline-block -rotate-[0.6deg] text-xl font-bold text-[#0F172A] underline decoration-[#F59E0B] decoration-wavy decoration-2 underline-offset-4">
                      {MEAL_EMOJI[meal]} {t(MEAL_LABELS[meal])}
                    </h3>
                  </div>

                  <ul className="mt-1 flex flex-col">
                    {items.map((entry, idx) => {
                      const tilt = idx % 2 === 0 ? '-rotate-[0.4deg]' : 'rotate-[0.4deg]'
                      return (
                        <li
                          key={entry.id}
                          className="relative flex min-h-[36px] items-baseline py-1 pr-4"
                        >
                          {/* Time in left margin */}
                          <span className="font-handwriting w-[50px] shrink-0 pr-1.5 text-right text-base font-bold text-stone-500">
                            {formatTimeNL(entry.created_at)}
                          </span>

                          {/* Food name in blue pen ink */}
                          <span
                            className={`font-handwriting ml-4 min-w-0 flex-1 text-2xl font-bold leading-snug text-[#1E3A8A] ${tilt}`}
                          >
                            {entry.food_name || 'Maaltijd'}
                            {entry.source === 'scan' && (
                              <span
                                className="ml-1.5 align-middle font-sans text-xs font-bold text-stone-500"
                                title="Gescand"
                              >
                                📸
                              </span>
                            )}
                          </span>

                          {/* Parent-only handwritten protein amount */}
                          {showNumbers && (
                            <span className="font-handwriting ml-2 shrink-0 text-xl font-bold text-[#B91C1C]">
                              {Number(entry.protein_grams).toFixed(1).replace('.', ',')} g
                            </span>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}

          {/* Superdrankjes handwritten checklist */}
          <div className="relative mt-6 pl-[66px] pr-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-handwriting text-2xl font-bold text-[#1E3A8A]">
                Superdrankjes:
              </span>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: Math.max(gear.potionTarget, potionsTaken) }).map(
                  (_, i) => {
                    const checked = i < potionsTaken
                    return (
                      <span
                        key={i}
                        className={`font-handwriting inline-flex h-7 w-7 items-center justify-center rounded-[4px] border-2 text-xl font-bold ${
                          checked
                            ? 'border-[#15803D] bg-[#DCFCE7] text-[#15803D]'
                            : 'border-[#1E3A8A]/45 bg-white text-transparent'
                        }`}
                        aria-label={checked ? 'Gedronken' : 'Nog te drinken'}
                      >
                        ✓
                      </span>
                    )
                  },
                )}
              </div>
              <span className="font-handwriting text-xl font-bold text-stone-600">
                ({potionsTaken}/{gear.potionTarget})
              </span>
            </div>
          </div>

          {/* Parent-only handwritten day total */}
          {showNumbers && (
            <div className="relative mt-4 pl-[66px] pr-4">
              <div className="inline-flex flex-wrap items-baseline gap-2 border-t-2 border-dashed border-[#B91C1C]/45 pt-2">
                <span className="font-handwriting text-2xl font-bold text-[#B91C1C]">
                  Totaal: {totalGrams.toFixed(1).replace('.', ',')} /{' '}
                  {limit.toFixed(1).replace('.', ',')} g eiwit
                </span>
                <span className="font-handwriting text-xl font-bold text-stone-600">
                  (≈ {gramsToPhe(totalGrams)} mg Phe)
                </span>
              </div>
            </div>
          )}

          {/* Handwritten reward stamp in bottom-right corner */}
          {(isComplete || dayEntries.length > 0) && (
            <div className="relative mt-6 flex justify-end pr-5">
              <div
                className={`-rotate-6 rounded-[8px] border-[3px] px-3.5 py-1.5 font-display text-xs font-black uppercase tracking-wider shadow-comic-sm ${
                  isComplete
                    ? 'border-[#15803D] bg-[#DCFCE7] text-[#15803D]'
                    : 'border-[#1E3A8A] bg-[#DBEAFE] text-[#1E3A8A]'
                }`}
              >
                {parentApproved
                  ? '✓ Afgetekend!'
                  : isComplete
                    ? '★ Topdag! ★'
                    : '✓ Netjes opgeschreven!'}
              </div>
            </div>
          )}
        </div>
      </motion.article>
    </div>
  )
}
