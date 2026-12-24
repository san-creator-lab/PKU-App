import type { MealType } from './backend'

export interface NextUpInput {
  loggedMeals: Set<MealType> | MealType[]
  potionsTaken: number
  potionTarget: number
  /** Local time to evaluate against (defaults to current device time). */
  now?: Date
}

export type NextUpResult =
  | {
      kind: 'meal'
      meal: MealType
      title: string
      buttonLabel: string
    }
  | {
      kind: 'potion'
      title: string
      buttonLabel: string
    }
  | {
      kind: 'done'
      title: string
    }

const MEAL_WINDOWS: Array<{
  meal: MealType
  startMinutes: number
  title: string
  buttonLabel: string
}> = [
  { meal: 'breakfast', startMinutes: 6 * 60, title: 'Ontbijt', buttonLabel: 'Log ontbijt' },
  { meal: 'lunch', startMinutes: 11 * 60 + 30, title: 'Middageten', buttonLabel: 'Log middageten' },
  { meal: 'snack', startMinutes: 15 * 60, title: 'Tussendoor', buttonLabel: 'Log tussendoor' },
  { meal: 'dinner', startMinutes: 17 * 60, title: 'Avondeten', buttonLabel: 'Log avondeten' },
]

/**
 * Determines what is "Nu aan de beurt" on the Basis screen (ONTWERP.md Ch. 7):
 * 1. First unlogged meal whose time window has started (06:00, 11:30, 15:00, 17:00).
 * 2. If all started meals are logged and a superdrankje is still open -> potion.
 * 3. If all meals and potions are logged -> done ("Alles binnen voor vandaag!").
 */
export function determineNextUp({
  loggedMeals,
  potionsTaken,
  potionTarget,
  now = new Date(),
}: NextUpInput): NextUpResult {
  const logged = loggedMeals instanceof Set ? loggedMeals : new Set(loggedMeals)
  const mins = now.getHours() * 60 + now.getMinutes()

  for (const w of MEAL_WINDOWS) {
    if (mins >= w.startMinutes && !logged.has(w.meal)) {
      return {
        kind: 'meal',
        meal: w.meal,
        title: w.title,
        buttonLabel: w.buttonLabel,
      }
    }
  }

  // Before 06:00, if breakfast isn't logged yet, gently offer breakfast
  if (mins < MEAL_WINDOWS[0].startMinutes && !logged.has('breakfast')) {
    return {
      kind: 'meal',
      meal: 'breakfast',
      title: 'Ontbijt',
      buttonLabel: 'Log ontbijt',
    }
  }

  if (potionTarget > 0 && potionsTaken < potionTarget) {
    return {
      kind: 'potion',
      title: 'Superdrankje',
      buttonLabel: 'Superdrankje +1',
    }
  }

  // If all 4 meals are logged (or all windows up to now are done and potions are done)
  const remainingMeal = MEAL_WINDOWS.find((w) => !logged.has(w.meal))
  if (!remainingMeal) {
    return {
      kind: 'done',
      title: 'Alles binnen voor vandaag!',
    }
  }

  return {
    kind: 'meal',
    meal: remainingMeal.meal,
    title: remainingMeal.title,
    buttonLabel: remainingMeal.buttonLabel,
  }
}

export interface MotivationInput {
  stampedCount: number
  potionsTaken: number
  potionTarget: number
  /** True once the "Dagboek-kampioen" card is in the card book. */
  hasDiaryCard: boolean
}

/** One short line under "Nu aan de beurt": only promises what is really coming. */
export function motivationFor({
  stampedCount,
  potionsTaken,
  potionTarget,
  hasDiaryCard,
}: MotivationInput): string {
  const stampsLeft = Math.max(0, 4 - stampedCount)
  const potionsLeft = Math.max(0, potionTarget - potionsTaken)

  if (stampsLeft > 0) {
    const noun = stampsLeft === 1 ? 'stempel' : 'stempels'
    return hasDiaryCard
      ? `Nog ${stampsLeft} ${noun}: volle stempelkaart!`
      : `Nog ${stampsLeft} ${noun}: Dagboek-kaart!`
  }
  if (potionsLeft > 0) {
    return potionsLeft === 1
      ? 'Nog 1 superdrankje voor een topdag!'
      : `Nog ${potionsLeft} superdrankjes voor een topdag!`
  }
  return potionTarget > 0
    ? 'Alle stempels en drankjes zijn binnen!'
    : 'Alle stempels zijn binnen!'
}
