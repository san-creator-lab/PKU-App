import type { FoodEntry, MealType, Profile } from './backend/types'
import { itemFuel, parseEntryName, renewed, type Amount, type PlateItem } from './plate'

/**
 * Meals a parent has laid out for later. They live on the profile of whoever
 * laid them out, so nobody else ever writes to the same row: a child that
 * earns stars at the same moment cannot wipe tonight's dinner. The newest plan
 * for a moment wins, an empty one takes it off the table.
 */

export interface PlannedMeal {
  items: PlateItem[]
  /** ISO moment it was laid out. */
  at: string
  /** Profile id. */
  by: string
}

export type PlanBook = Record<string, Partial<Record<MealType, Omit<PlannedMeal, 'by'>>>>

const MEALS: readonly MealType[] = ['breakfast', 'lunch', 'snack', 'dinner']
const KEEP = 24

function readAmount(raw: unknown): Amount | null {
  const a = raw as Partial<{ kind: string; qty: number; grams: number }> | null
  if (a?.kind === 'weight' && Number(a.grams) >= 0) return { kind: 'weight', grams: Number(a.grams) }
  if (a?.kind === 'portion' && Number(a.qty) >= 0) return { kind: 'portion', qty: Number(a.qty) }
  return null
}

function readItem(raw: unknown, i: number): PlateItem | null {
  const r = raw as Partial<PlateItem> | null
  const amount = readAmount(r?.amount)
  const per100 = Number(r?.per100)
  const perServing = Number(r?.perServing)
  if (!r || typeof r.name !== 'string' || !amount || !(per100 >= 0) || !(perServing >= 0)) return null
  return renewed<PlateItem>({
    key: `plan-${i}`,
    name: r.name,
    per100,
    perServing,
    serving: typeof r.serving === 'string' ? r.serving : '',
    category: r.category ?? null,
    emoji: r.emoji ?? null,
    source: r.source === 'manual' || r.source === 'favorite' || r.source === 'scan' ? r.source : 'library',
    amount,
  })
}

/** Products from stored jsonb; broken ones are left out. */
export const readItems = (raw: readonly unknown[]): PlateItem[] =>
  raw.map(readItem).filter((x): x is PlateItem => x !== null)

/** Ready to store. The photo belongs to a scan, not to a plan; keys are made on reading. */
export const cleanItems = (items: readonly PlateItem[]): PlateItem[] =>
  items.slice(0, KEEP).map(({ photo: _photo, key: _key, ...rest }) => ({ ...rest, key: '' }))

/** Safe read of the stored jsonb: unknown or broken parts are left out. */
export function readPlan(raw: unknown): PlanBook {
  if (!raw || typeof raw !== 'object') return {}
  const book: PlanBook = {}
  for (const [date, meals] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !meals || typeof meals !== 'object') continue
    for (const meal of MEALS) {
      const plan = (meals as Record<string, { items?: unknown[]; at?: unknown } | undefined>)[meal]
      if (!plan || typeof plan.at !== 'string' || !Array.isArray(plan.items)) continue
      book[date] = { ...book[date], [meal]: { items: readItems(plan.items), at: plan.at } }
    }
  }
  return book
}

/** Lays out (or with no items: clears) one moment and drops days that are over. */
export function writePlan(book: PlanBook, date: string, meal: MealType, items: readonly PlateItem[], at: string, today: string): PlanBook {
  const next: PlanBook = {}
  for (const [day, meals] of Object.entries(book)) if (day >= today) next[day] = meals
  next[date] = { ...next[date], [meal]: { items: cleanItems(items), at } }
  return next
}

const planOf = (profile: Profile): PlanBook => readPlan((profile.gear as { plan?: unknown } | null)?.plan)

/** What is on the table for a day, newest plan per moment, whoever made it. */
export function plannedMeals(profiles: readonly Profile[], date: string): Partial<Record<MealType, PlannedMeal>> {
  const result: Partial<Record<MealType, PlannedMeal>> = {}
  for (const profile of profiles) {
    const day = planOf(profile)[date]
    if (!day) continue
    for (const meal of MEALS) {
      const plan = day[meal]
      const known = result[meal]
      if (plan && (!known || plan.at > known.at)) result[meal] = { ...plan, by: profile.id }
    }
  }
  for (const meal of MEALS) if (result[meal]?.items.length === 0) delete result[meal]
  return result
}

/** Eaten: something of the plan was logged at that moment after it was laid out. */
export function planEaten(plan: PlannedMeal, entries: readonly FoodEntry[], date: string, meal: MealType): boolean {
  const names = new Set(plan.items.map((i) => i.name.toLowerCase()))
  return entries.some(
    (e) => e.date === date && e.meal_type === meal && e.created_at > plan.at && names.has(parseEntryName(e.food_name).name.toLowerCase()),
  )
}

/** Plans that still wait, for the tank ("kept for dinner") and the cards. */
export function openPlans(
  profiles: readonly Profile[],
  entries: readonly FoodEntry[],
  date: string,
): Partial<Record<MealType, PlannedMeal>> {
  const plans = plannedMeals(profiles, date)
  for (const meal of MEALS) {
    const plan = plans[meal]
    if (plan && planEaten(plan, entries, date, meal)) delete plans[meal]
  }
  return plans
}

export const planFuel = (plan: PlannedMeal | undefined): number =>
  plan ? Math.round(plan.items.reduce((sum, i) => sum + itemFuel(i), 0) * 100) / 100 : 0

export const reservedFuel = (plans: Partial<Record<MealType, PlannedMeal>>, except?: MealType): number =>
  Math.round(MEALS.reduce((sum, meal) => sum + (meal === except ? 0 : planFuel(plans[meal])), 0) * 100) / 100
