import type { FoodEntry, StoryProgress } from '@/lib/backend/types'
import { addDays, weekStartISO } from '@/lib/dates'
import type { DayLogMeta } from '@/lib/economy'
import type { LevelDef } from './content/types'

/**
 * Hero power-up loadout derived purely from diary completeness & Superdrankjes
 * — NEVER from protein totals or staying under budget.
 *
 * Critical-path rule:
 * - Every level is winnable with Jump + Glide alone (no power cards required).
 * - Every boss has a Phase 2 shield broken by Superkracht; `superCharges` is
 *   the sum of the week's Superdrankjes with a hard minimum of 1 free charge,
 *   so missing health data NEVER blocks beating any level or boss.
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
  /** Sum of Superdrankjes logged this week (minimum 1 free charge always). */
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

/** Count Superdrankjes logged from Monday of `date`'s week through `date`. */
export function weeklyPotionsCount(
  dailyLog: Record<string, DayLogMeta> | undefined,
  todayPotionsTaken: number,
  date: string,
): number {
  const monday = weekStartISO(date)
  let total = 0
  let cursor = monday
  for (let i = 0; i < 7 && cursor <= date; i++) {
    if (cursor === date) {
      total += Math.max(todayPotionsTaken, dailyLog?.[cursor]?.potions ?? 0)
    } else {
      total += dailyLog?.[cursor]?.potions ?? 0
    }
    cursor = addDays(cursor, 1)
  }
  return total
}

/**
 * Pure function mapping today's logged entries + weekly Superdrankjes to
 * Flits's in-game power loadout.
 */
export function powerLoadoutForDay(
  entries: FoodEntry[],
  potionsTakenToday: number,
  date: string,
  dailyLog?: Record<string, DayLogMeta>,
): HeroPowerLoadout {
  const dayEntries = entries.filter((e) => e.date === date)
  const meals = new Set(dayEntries.map((e) => e.meal_type))

  const boots = meals.has('breakfast')
  const shield = meals.has('lunch')
  const magnet = meals.has('dinner')
  const extraHeart = meals.has('snack')
  const weekPotions = weeklyPotionsCount(dailyLog, potionsTakenToday, date)

  return {
    boots,
    shield,
    magnet,
    extraHeart,
    maxHearts: extraHeart ? 4 : 3,
    // Always at least 1 free Superkracht charge so every boss shield is breakable
    superCharges: Math.max(1, Math.round(weekPotions)),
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
      effect: `${loadout.superCharges}× bliksem-dash (week)`,
      sourceLabel: 'Gratis + Drankjes',
      active: loadout.superCharges > 0,
      count: loadout.superCharges,
    },
  ]
}

/** ISO weekday 1 (Mon) .. 7 (Sun) for a YYYY-MM-DD string. */
export function isoWeekday(dateIso: string): number {
  const [y, m, d] = dateIso.split('-').map(Number)
  const day = new Date(y, (m ?? 1) - 1, d ?? 1).getDay()
  return day === 0 ? 7 : day
}

/**
 * Pure level unlock rule:
 * - Level 1 (`unlockDayIndex <= 1` and no prerequisite) is ALWAYS unlocked.
 * - Each logged day opens the next level once the previous level is cleared.
 * - Chapter bosses (`isBossLevel`) open after Level 4 AND at earliest on
 *   Friday (weekday >= 5) of the chapter week, OR immediately if the hero
 *   caught up on a later week (`distinctLoggedDays >= unlockDayIndex + 2`).
 * - Protein budget NEVER blocks unlocking; missed days never lose levels.
 */
export function isLevelUnlocked(params: {
  level: Pick<LevelDef, 'id' | 'unlockDayIndex' | 'requiresLevelId' | 'isBossLevel'>
  storyProgress: StoryProgress[]
  distinctLoggedDays: number
  todayIso?: string
}): boolean {
  const { level, storyProgress, distinctLoggedDays, todayIso } = params
  if (level.unlockDayIndex <= 1 && !level.requiresLevelId) return true
  const prereqDone =
    !level.requiresLevelId ||
    storyProgress.some(
      (p) => p.level_id === level.requiresLevelId && Boolean(p.completed_at),
    )
  if (!prereqDone || distinctLoggedDays < level.unlockDayIndex) return false

  if (level.isBossLevel && todayIso) {
    const weekday = isoWeekday(todayIso)
    const caughtUpLater = distinctLoggedDays >= level.unlockDayIndex + 2
    if (weekday < 5 && !caughtUpLater) return false
  }
  return true
}

/**
 * Anti-farming reward rule:
 * - First clear of a level awards base completion stars + sparks + all bolts found + 25 XP.
 * - Replaying an already completed level awards ONLY stars for newly discovered
 *   Bliksemmunten (+10 stars each, +5 XP per new bolt), never repeatable base stars.
 */
export function computeStripRewards(
  existing: Pick<StoryProgress, 'completed_at' | 'bolts_found'> | undefined,
  run: { sparks: number; boltsFound: number[] },
): { starsToAward: number; xpToAward: number; newBolts: number[]; isFirstClear: boolean } {
  const prevBolts = new Set(existing?.bolts_found ?? [])
  const newBolts = run.boltsFound.filter((b) => !prevBolts.has(b))
  const isFirstClear = !existing?.completed_at

  if (isFirstClear) {
    return {
      starsToAward: 20 + run.sparks + newBolts.length * 10,
      xpToAward: 25,
      newBolts,
      isFirstClear: true,
    }
  }

  return {
    starsToAward: newBolts.length * 10,
    xpToAward: newBolts.length * 5,
    newBolts,
    isFirstClear: false,
  }
}
