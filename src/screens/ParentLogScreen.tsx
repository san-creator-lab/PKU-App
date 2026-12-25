import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ComicArrowLeft, ComicPencil, ComicScanFrame } from '@/components/ComicIcons'
import { DayBoard } from '@/components/hq/log/DayBoard'
import { PanSheet, SaveMealSheet } from '@/components/hq/log/KitchenSheets'
import { ParentPlate } from '@/components/hq/log/ParentPlate'
import { HqButton } from '@/components/hq/kit'
import { GroupLabel } from '@/components/log/GroupLabel'
import { SearchField } from '@/components/log/SearchField'
import { AmountPad } from '@/components/plate/AmountPad'
import { DoubtSheet } from '@/components/plate/DoubtSheet'
import { FoodResults, FoodRows } from '@/components/plate/FoodResults'
import { Heard } from '@/components/plate/Heard'
import { OwnFoodForm } from '@/components/plate/OwnFoodForm'
import { MealCardPick } from '@/components/plate/PickCards'
import { Sheet } from '@/components/Sheet'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { useDayEntries } from '@/hooks/useDayEntries'
import { useDayPlan } from '@/hooks/useDayPlan'
import { useFoodBook } from '@/hooks/useFoodBook'
import { useExternalFoods } from '@/hooks/useFoodSearch'
import { useHeard } from '@/hooks/useHeard'
import { useIsTablet } from '@/hooks/useIsTablet'
import { useLogPlate } from '@/hooks/useLogPlate'
import { useNow } from '@/hooks/useNow'
import { useParentPlate } from '@/hooks/usePlate'
import { usePlateDesk } from '@/hooks/usePlateDesk'
import { useTeamMeals } from '@/hooks/useTeamMeals'
import type { MealType } from '@/lib/backend'
import { addDays, formatDateNL, toISODate } from '@/lib/dates'
import { planFuel } from '@/lib/dayPlan'
import { listNL, nl2 } from '@/lib/format'
import { usualPlates } from '@/lib/habits'
import { MEAL_ORDER, MEAL_SHORT } from '@/lib/i18n'
import { defaultMealType } from '@/lib/meals'
import { hasMomentStarted, isStillAhead } from '@/lib/nextUp'
import { itemFuel, plateFuel, plateKey, toItem, type PlateItem } from '@/lib/plate'

const ISO = /^\d{4}-\d{2}-\d{2}$/
const isMeal = (value: string | null): value is MealType => MEAL_ORDER.includes(value as MealType)

function dayName(date: string, today: string): string {
  if (date === today) return 'vandaag'
  if (date === addDays(today, -1)) return 'gisteren'
  if (date === addDays(today, 1)) return 'morgen'
  return formatDateNL(date)
}

/**
 * Logging for parents: the same plate as the child, but with exact figures, for
 * any day, and with the choice to lay a meal out instead of logging it.
 */
export function ParentLogScreen() {
  const navigate = useNavigate()
  const tablet = useIsTablet()
  const [params, setParams] = useSearchParams()
  const now = useNow()
  const today = toISODate(now)

  const [asked] = useState(() => ({ date: params.get('datum'), meal: params.get('meal'), fill: params.get('zet') }))
  const [date, setDate] = useState(asked.date && ISO.test(asked.date) ? asked.date : today)
  const items = useParentPlate((s) => s.items)
  const chosen = useParentPlate((s) => s.meal)
  const meal = chosen ?? (isMeal(asked.meal) ? asked.meal : defaultMealType())
  const { addAll, setMeal, clear, add, setAmount, remove } = useParentPlate.getState()

  const profiles = useAppStore((s) => s.familyProfiles)
  const myProfile = useAppStore((s) => s.myProfile)
  const stored = useAppStore((s) => s.entries)
  const planMeal = useAppStore((s) => s.planMeal)
  const planDay = useAppStore((s) => s.planDay)
  const saveTeamMeal = useAppStore((s) => s.saveTeamMeal)
  const addCustomFood = useAppStore((s) => s.addCustomFood)
  const removeEntries = useAppStore((s) => s.removeEntries)
  const pushToast = useAppStore((s) => s.pushToast)
  const heroName = heroProfileOf({ familyProfiles: profiles, myProfile })?.display_name ?? 'je held'

  const { entries } = useDayEntries(date)
  const plan = useDayPlan(date)
  const book = useFoodBook(meal)
  const desk = usePlateDesk(meal, book, { parent: true, date })
  const named = useTeamMeals()

  const [query, setQuery] = useState('')
  const [kitchen, setKitchen] = useState<'pan' | 'save' | null>(null)
  const [tidy, setTidy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)

  const top = useRef<HTMLElement>(null)
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) return
    opened.current = true
    if (isMeal(asked.meal)) setMeal(asked.meal)
    const ready = plan.open[meal]
    if (asked.fill === 'klaar' && ready && useParentPlate.getState().items.length === 0) addAll(ready.items)
    if (params.size > 0) setParams({}, { replace: true })
  }, [asked, params, setParams, setMeal, addAll, plan, meal])

  const heard = useHeard(query, book)
  const results = useMemo(() => (query.trim() && !heard ? book.search(query, 12) : []), [query, heard, book])
  const external = useExternalFoods(heard ? '' : query)

  const name = dayName(date, today)
  const canLog = date <= today
  const canPlan = date > today || (date === today && isStillAhead(meal, now))
  const planFirst = date > today || (date === today && !hasMomentStarted(meal, now))
  const laidOut = plan.open[meal]

  /** Filling in a day goes moment by moment: on to the next one that is empty. */
  const goOn = useCallback(() => {
    setQuery('')
    const later = MEAL_ORDER.slice(MEAL_ORDER.indexOf(meal) + 1)
    const next = later.find(
      (m) => !plan.all[m] && !entries.some((e) => e.meal_type === m) && (date !== today || planFirst || hasMomentStarted(m, now)),
    )
    setMeal(next ?? meal)
    // On a phone the plate is below the moments: back up, to see what changed.
    if (!tablet) top.current?.scrollIntoView({ block: 'end' })
  }, [meal, plan, entries, date, today, planFirst, now, setMeal, tablet])

  const logging = useLogPlate(
    meal,
    (key, logged) => {
      goOn()
      pushToast({
        icon: 'bolt',
        tone: 'green',
        title: `${MEAL_SHORT[meal]} gelogd: ${nl2(plateFuel(logged))} g`,
        subtitle: `Voor ${name}.`,
        actionLabel: 'Ongedaan',
        action: () => {
          const ids = useAppStore.getState().entries.filter((e) => plateKey(e) === key).map((e) => e.id)
          setMeal(meal)
          addAll(logged)
          void removeEntries(ids).catch(() => undefined)
        },
      })
    },
    { parent: true, date },
  )

  async function run(action: () => Promise<void>) {
    if (saving) return
    setSaving(true)
    setError(false)
    try {
      await action()
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  const layOut = () =>
    run(async () => {
      const before = laidOut?.items ?? []
      const plate = useParentPlate.getState().items
      await planMeal(date, meal, plate)
      clear()
      goOn()
      pushToast({
        icon: 'bolt',
        tone: 'electric',
        title: `${MEAL_SHORT[meal]} staat klaar`,
        subtitle: date === today ? `${heroName} ziet het op de Basis.` : `Voor ${name}.`,
        actionLabel: 'Ongedaan',
        action: () => {
          void planMeal(date, meal, before)
          setMeal(meal)
          addAll(plate)
        },
      })
    })

  // Moments nobody has thought of yet, as they were the last time.
  const gaps = useMemo(() => {
    if (date < today) return []
    return MEAL_ORDER.flatMap((m) => {
      if (plan.all[m] || entries.some((e) => e.meal_type === m) || (date === today && !isStillAhead(m, now))) return []
      const [last] = usualPlates(stored, m, date, book.find, 1)
      return last ? [{ meal: m, items: last.items }] : []
    })
  }, [date, today, plan, entries, now, stored, book.find])

  const fillDay = () =>
    run(async () => {
      const meals: Partial<Record<MealType, readonly PlateItem[]>> = Object.fromEntries(gaps.map((g) => [g.meal, g.items]))
      await planDay(date, meals)
      pushToast({
        icon: 'bolt',
        tone: 'electric',
        title: `${name.charAt(0).toUpperCase()}${name.slice(1)} staat klaar`,
        subtitle: `${listNL(gaps.map((g) => MEAL_SHORT[g.meal]))}, zoals de vorige keer.`,
        actionLabel: 'Ongedaan',
        action: () => void planDay(date, Object.fromEntries(gaps.map((g) => [g.meal, []]))),
      })
    })

  /** Enter takes what is certain and leaves the rest in the field. */
  function onEnter() {
    if (heard) {
      const sure = heard.filter((h) => h.status === 'ok' && h.food)
      if (sure.length === 0) return
      desk.addItems(sure.map((h) => toItem(h.food!, h.amount)))
      setQuery(heard.filter((h) => !sure.includes(h)).map((h) => h.text).join(', '))
    } else if (results[0]) {
      desk.pickProps(results[0]).onPick()
      setQuery('')
    }
  }

  const allOn = (list: readonly PlateItem[]) => list.length > 0 && list.every((i) => Boolean(desk.onPlate(i)))
  const often = book.usual.slice(0, 8).map((h) => book.find(h.food.name) ?? h.food)

  const { popup, show } = desk
  const last = useRef(popup)
  if (popup) last.current = popup
  const shown = popup ?? last.current
  const without = desk.day.total + desk.plateTotal + desk.reserved - (shown?.kind === 'edit' ? itemFuel(shown.item) : 0)
  const room = desk.day.limit - without

  const plate = (
    <ParentPlate
      desk={desk}
      meal={meal}
      dayName={name}
      plan={plan}
      heroName={heroName}
      busy={saving || logging.phase !== 'idle'}
      error={error || logging.failed}
      canLog={canLog}
      canPlan={canPlan}
      planFirst={planFirst}
      onLog={logging.log}
      onPlan={() => void layOut()}
      onPan={() => setKitchen('pan')}
      onSave={() => setKitchen('save')}
    />
  )
  const phonePlate = !tablet && (
    <div className="flex flex-col rounded-[12px] border-2 border-ink bg-white p-4 shadow-[3px_3px_0_#141414]">{plate}</div>
  )

  return (
    <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-4 p-4 pt-5 lg:px-7 lg:pt-6">
      <header ref={top} className="flex items-center gap-3 lg:min-h-[52px]">
        <button
          type="button"
          aria-label="Terug naar Ouders HQ"
          onClick={() => navigate('/hq')}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] border-2 border-ink bg-white lg:hidden"
        >
          <ComicArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="comic-heading text-[28px] lg:text-[34px]">Log voor {heroName}</h1>
          <p className="mt-1 text-sm font-extrabold leading-[18px] text-muted">Nu loggen of klaarzetten voor straks</p>
        </div>
      </header>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(360px,410px)] lg:items-start lg:gap-5">
        <div className="flex min-w-0 flex-col gap-4">
          <DayBoard
            date={date}
            today={today}
            onDate={setDate}
            meal={meal}
            onMeal={setMeal}
            entries={entries}
            plan={plan}
          />

          <div>
            <SearchField
              value={query}
              onChange={setQuery}
              onEnter={onEnter}
              placeholder="2 boterhammen met jam, 60 g appel"
              label="Zoek of typ de hele maaltijd"
            />
            <div className="mt-2 flex flex-col gap-x-3 gap-y-1.5 min-[600px]:flex-row-reverse min-[600px]:items-center">
              <div className="grid shrink-0 grid-cols-2 gap-2">
                <HqButton onClick={() => navigate('/hq/scan')}>
                  <ComicScanFrame className="h-5 w-5" />
                  Scan
                </HqButton>
                <HqButton
                  onClick={() => show({ kind: 'own', name: heard || results.length > 0 ? '' : query.trim() })}
                  className="whitespace-nowrap !px-3"
                >
                  <ComicPencil className="h-5 w-5" />
                  Zelf invullen
                </HqButton>
              </div>
              <p className="flex-1 text-xs font-bold leading-4 text-muted">
                Zet alles in één zin, of spreek het in met de microfoon van je toetsenbord.
              </p>
            </div>
          </div>

          {heard && (
            <Heard
              parent
              text={query}
              items={heard}
              action="Zet op het bord"
              onAmount={(food, amount, done) => show({ kind: 'new', food, amount, done })}
              onUnknown={(what) => show({ kind: 'own', name: what })}
              onAdd={(found, rest) => {
                desk.addItems(found)
                setQuery(rest)
              }}
            />
          )}
          {!heard && <FoodResults parent query={query} results={results} external={external} desk={desk} />}

          {items.length > 0 && phonePlate}

          {query.trim() === '' && (
            <>
              {laidOut && (
                <section className="flex flex-col gap-2.5 rounded-[10px] border-2 border-ink bg-blue-soft p-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="text-[15px] font-black">Staat al klaar</h2>
                    <p className="font-comic text-2xl font-extrabold leading-none tabular-nums">{nl2(planFuel(laidOut))} g</p>
                  </div>
                  <p className="text-sm font-bold leading-[19px]">{laidOut.items.map((i) => i.name).join(', ')}</p>
                  <div className="grid grid-cols-2 gap-2 min-[480px]:flex">
                    <HqButton disabled={allOn(laidOut.items)} onClick={() => desk.addItems(laidOut.items)}>
                      {canLog ? 'Is gegeten' : 'Aanpassen'}
                    </HqButton>
                    <HqButton
                      onClick={() =>
                        void run(async () => {
                          const before = laidOut.items
                          await planMeal(date, meal, [])
                          pushToast({
                            icon: 'bolt',
                            tone: 'electric',
                            title: `${MEAL_SHORT[meal]} staat niet meer klaar`,
                            subtitle: `Voor ${name}.`,
                            actionLabel: 'Ongedaan',
                            action: () => void planMeal(date, meal, before),
                          })
                        })
                      }
                    >
                      Haal weg
                    </HqButton>
                  </div>
                </section>
              )}

              {gaps.length > 1 && items.length === 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void fillDay()}
                  className="flex min-h-[56px] items-center justify-between gap-3 rounded-[10px] border-2 border-dashed border-ink bg-white px-4 py-2 text-left"
                >
                  <span className="text-sm font-black leading-[18px]">
                    Zet de rest van de dag klaar
                    <span className="block text-xs font-bold text-muted">
                      {listNL(gaps.map((g) => MEAL_SHORT[g.meal]))}, zoals de vorige keer
                    </span>
                  </span>
                  <span className="shrink-0 font-comic text-2xl font-extrabold tabular-nums">
                    {nl2(gaps.reduce((sum, g) => sum + plateFuel(g.items), 0))} g
                  </span>
                </button>
              )}

              {book.plates.length > 0 && (
                <section className="flex flex-col gap-2.5">
                  <GroupLabel>Eerder gegeten</GroupLabel>
                  <div className="grid gap-2.5 min-[600px]:grid-cols-2">
                    {book.plates.slice(0, tablet ? 2 : 3).map((p) => (
                      <MealCardPick
                        key={p.id}
                        parent
                        label={p.label}
                        items={p.items}
                        fuel={p.fuel}
                        action="Neem over"
                        done={allOn(p.items)}
                        onPick={() => desk.addItems(p.items)}
                      />
                    ))}
                  </div>
                </section>
              )}

              {named.length > 0 && (
                <section className="flex flex-col gap-2.5">
                  <GroupLabel
                    aside={
                      <button type="button" aria-pressed={tidy} onClick={() => setTidy(!tidy)} className="-my-4 min-h-[48px] font-black text-ink underline underline-offset-4">
                        {tidy ? 'Klaar' : 'Opruimen'}
                      </button>
                    }
                  >
                    Eigen maaltijden
                  </GroupLabel>
                  <div className="grid gap-2.5 min-[600px]:grid-cols-2">
                    {named.map((m) => (
                      <MealCardPick
                        key={m.name}
                        parent
                        label={m.name}
                        items={m.items}
                        fuel={plateFuel(m.items)}
                        action={tidy ? 'Verwijder' : 'Neem over'}
                        done={!tidy && allOn(m.items)}
                        onPick={() => {
                          if (!tidy) return desk.addItems(m.items)
                          void run(async () => {
                            await saveTeamMeal(m.name, [])
                            pushToast({
                              icon: 'bolt',
                              tone: 'electric',
                              title: `${m.name} is verwijderd`,
                              subtitle: 'Eerdere logs blijven staan.',
                              actionLabel: 'Ongedaan',
                              action: () => void saveTeamMeal(m.name, m.items),
                            })
                          })
                        }}
                      />
                    ))}
                  </div>
                </section>
              )}

              {often.length > 0 && (
                <section className="flex flex-col gap-2.5">
                  <GroupLabel>Vaak bij {MEAL_SHORT[meal].toLowerCase()}</GroupLabel>
                  <FoodRows parent foods={often} desk={desk} className="grid gap-2 min-[1180px]:grid-cols-2" />
                </section>
              )}
            </>
          )}

          {items.length === 0 && phonePlate}
        </div>

        {tablet && (
          <aside
            aria-label="Bord"
            className="sticky top-6 flex h-[calc(100dvh-116px)] min-h-[520px] flex-col rounded-[12px] border-2 border-ink bg-white p-5 shadow-[4px_4px_0_#141414]"
          >
            {plate}
          </aside>
        )}
      </div>

      <Sheet
        open={popup !== null}
        onClose={() => show(null)}
        title={shown?.kind === 'own' ? 'Zelf invullen' : undefined}
        label={shown?.kind === 'edit' ? `Hoeveel ${shown.item.name}?` : shown?.kind === 'new' ? `Hoeveel ${shown.food.name}?` : undefined}
      >
        {shown?.kind === 'edit' && (
          <AmountPad
            key={shown.item.key}
            parent
            food={shown.item}
            initial={shown.item.amount}
            room={room}
            confirmLabel="Klaar"
            removeLabel="Weghalen"
            onConfirm={(amount) => {
              setAmount(shown.item.key, amount)
              show(null)
            }}
            onRemove={() => {
              remove(shown.item.key)
              show(null)
            }}
          />
        )}
        {shown?.kind === 'new' && (
          <AmountPad
            key={shown.food.name}
            parent
            food={shown.food}
            initial={shown.amount}
            room={room}
            confirmLabel={shown.done ? 'Klaar' : 'Op het bord'}
            onConfirm={(amount) => {
              if (shown.done) shown.done(amount)
              else {
                add(shown.food, amount)
                setQuery('')
              }
              show(null)
            }}
          />
        )}
        {shown?.kind === 'own' && (
          <OwnFoodForm
            key={shown.name}
            parent
            name={shown.name}
            action="Op het bord"
            onAdd={(item) => {
              addAll([item])
              setQuery('')
              show(null)
            }}
          />
        )}
      </Sheet>

      <Sheet open={kitchen !== null} onClose={() => setKitchen(null)} title={kitchen === 'save' ? 'Bewaar als maaltijd' : 'Eén pan voor iedereen'}>
        {kitchen === 'pan' && (
          <PanSheet
            items={items}
            heroName={heroName}
            onDone={(food, grams, keep) => {
              clear()
              setMeal(meal)
              add(food, { kind: 'weight', grams })
              setKitchen(null)
              if (keep) {
                addCustomFood({
                  name: food.name,
                  protein_per_100g: Math.round(food.per100 * 100) / 100,
                  protein_per_serving: Math.round(food.per100 * 100) / 100,
                  serving_description: food.serving,
                  category: 'Samengesteld',
                  is_favorite: false,
                }).catch(() =>
                  pushToast({ icon: 'bolt', title: 'Niet in het handboek gelukt', subtitle: 'De portie ligt wel op het bord.', tone: 'electric' }),
                )
              }
            }}
          />
        )}
        {kitchen === 'save' && (
          <SaveMealSheet
            items={items}
            taken={named.map((m) => m.name)}
            onDone={(label) => {
              setKitchen(null)
              void run(async () => {
                await saveTeamMeal(label, items)
                pushToast({ icon: 'bolt', tone: 'green', title: `${label} is bewaard`, subtitle: 'Voortaan in één tik op het bord.' })
              })
            }}
          />
        )}
      </Sheet>

      <DoubtSheet
        parent
        doubts={logging.doubts}
        meal={meal}
        onClose={logging.dismiss}
        onConfirm={logging.confirm}
        onSwap={logging.swap}
        onFix={(item) => {
          logging.dismiss()
          show({ kind: 'edit', item })
        }}
      />
    </div>
  )
}
