import type { FoodEntry, StoryProgress } from '@/lib/backend/types'
import type { LevelDef } from './content/types'

/**
 * Hero power-up loadout derived purely from today's diary completeness &
 * Superdrankjes — NEVER from protein totals or staying under budget.
 * Even with 0 logs, Flits can always play with 3 base hearts!
 */
export interface HeroPowerLoadout {
  /** Ontbijt gelogd -> Turbolaarzen (dubbelsprong). */
  boots: boolean
  /** Lunch gelogd -> Bliksemschild (1 gratis hit zonder hartverlies). */
  shield: boolean
  /** Avondeten gelogd -> Magneethandschoen (trekt vonken aan). */
  magnet: boolean
  /** Tussendoortje gelogd -> +1 extra hartje (4 i.p.v. 3). */
  extraHeart: boolean
  maxHearts: 3 | 4
  /** Aantal Superdrankjes vandaag -> ladingen voor Superkracht. */
  superCharges: number
}

export interface PowerCardDescriptor {
  id: 'boots' | 'shield' | 'magnet' | 'extraHeart' | 'super'
  name: string
  effect: string
  sourceLabel: string
  active: boolean
  count?: number
}

/**
 * Pure function mapping a day's logged entries + potions taken to Flits's
 * in-game power loadout.
 */
export function powerLoadoutForDay(
  entries: FoodEntry[],
  potionsTaken: number,
  date: string,
): HeroPowerLoadout {
  const dayEntries = entries.filter((e) => e.date === date)
  const meals = new Set(dayEntries.map((e) => e.meal_type))

  const boots = meals.has('breakfast')
  const shield = meals.has('lunch')
  const magnet = meals.has('dinner')
  const extraHeart = meals.has('snack')

  return {
    boots,
    shield,
    magnet,
    extraHeart,
    maxHearts: extraHeart ? 4 : 3,
    superCharges: Math.max(0, Math.round(potionsTaken)),
  }
}

export function powerCardsForLoadout(loadout: HeroPowerLoadout): PowerCardDescriptor[] {
  return [
    {
      id: 'boots',
      name: 'Turbolaarzen',
      effect: 'Dubbelsprong in de lucht',
      sourceLabel: 'Ontbijt',
      active: loadout.boots,
    },
    {
      id: 'shield',
      name: 'Bliksemschild',
      effect: 'Vangt 1 bot-tik op',
      sourceLabel: 'Lunch',
      active: loadout.shield,
    },
    {
      id: 'magnet',
      name: 'Magneethandschoen',
      effect: 'Trekt vonken naar je toe',
      sourceLabel: 'Avondeten',
      active: loadout.magnet,
    },
    {
      id: 'extraHeart',
      name: 'Extra Hartje',
      effect: '4 hartjes i.p.v. 3',
      sourceLabel: 'Tussendoortje',
      active: loadout.extraHeart,
    },
    {
      id: 'super',
      name: 'Superkracht',
      effect: `${loadout.superCharges}× bliksem-dash`,
      sourceLabel: 'Superdrankje',
      active: loadout.superCharges > 0,
      count: loadout.superCharges,
    },
  ]
}

/**
 * Pure level unlock rule:
 * - Level 1 (`unlockDayIndex <= 1` and no prerequisite) is ALWAYS unlocked!
 * - Later levels unlock when the previous level is completed AND the hero has
 *   logged on at least `unlockDayIndex` distinct days (missed days can always
 *   be caught up later; protein budget NEVER blocks unlocking).
 */
export function isLevelUnlocked(params: {
  level: Pick<LevelDef, 'id' | 'unlockDayIndex' | 'requiresLevelId'>
  storyProgress: StoryProgress[]
  distinctLoggedDays: number
}): boolean {
  const { level, storyProgress, distinctLoggedDays } = params
  if (level.unlockDayIndex <= 1 && !level.requiresLevelId) return true
  const prereqDone =
    !level.requiresLevelId ||
    storyProgress.some(
      (p) => p.level_id === level.requiresLevelId && Boolean(p.completed_at),
    )
  return prereqDone && distinctLoggedDays >= level.unlockDayIndex
}
