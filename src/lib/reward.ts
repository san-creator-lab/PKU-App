import type { RewardBurst } from '@/hooks/useAppStore'
import { levelForXp, MIN_MEALS_FOR_COMPLETE_DAY, xpProgressInLevel } from '@/lib/gamification'
import { MEAL_SHORT } from '@/lib/i18n'

export interface RewardCopy {
  /** Small tilted label: what was done. */
  label: string
  /** Big comic sound. */
  title: string
  /** What it means today. */
  subtitle: string
}

/** Words of the celebration, chosen by what really happened. */
export function rewardCopy(
  burst: Pick<RewardBurst, 'kind' | 'meal' | 'potions' | 'isCrit' | 'newStamp'>,
  stampCount: number,
): RewardCopy {
  if (burst.kind === 'potion') {
    const { taken, target } = burst.potions ?? { taken: 1, target: 1 }
    return {
      label: `Superdrankje ${taken} van ${target}`,
      title: 'Slurp!',
      subtitle: taken >= target ? 'Volle superkracht vandaag' : 'Je superkracht laadt op',
    }
  }
  if (burst.kind === 'diary') {
    return { label: 'Stempelkaart vol', title: 'Bonusbuit!', subtitle: 'Alle 4 momenten in je dagboek' }
  }
  const label = `${burst.meal ? MEAL_SHORT[burst.meal] : 'Brandstof'} gelogd`
  const cardFull = Boolean(burst.newStamp) && stampCount >= 4
  return {
    label,
    title: burst.isCrit ? 'Voltreffer!' : 'Ka-boem!',
    subtitle: cardFull
      ? 'Alle 4 stempels vol'
      : burst.isCrit
        ? 'Dubbele buit!'
        : 'Brandstof gelogd',
  }
}

export interface StreakStep {
  done: boolean
  text: string
}

/**
 * What is still needed before today counts for the Logstreak. Same rule as
 * `isCompleteLogDay`: moments and superdrankjes, never how much was eaten.
 */
export function streakStep(input: {
  meals: number
  potions: number
  potionTarget: number
  /** Streak up to and including yesterday. */
  streak: number
  approved?: boolean
}): StreakStep {
  const day = input.streak + 1
  const mealsLeft = Math.max(0, MIN_MEALS_FOR_COMPLETE_DAY - input.meals)
  const potionsLeft = Math.max(0, input.potionTarget - input.potions)
  if (input.approved || (mealsLeft === 0 && potionsLeft === 0)) {
    return { done: true, text: `Vandaag telt mee: dag ${day} van je streak!` }
  }
  const parts = [
    mealsLeft > 0 ? `${mealsLeft} keer loggen` : null,
    potionsLeft > 0 ? `${potionsLeft} ${potionsLeft === 1 ? 'superdrankje' : 'superdrankjes'}` : null,
  ].filter(Boolean)
  return { done: false, text: `Nog ${parts.join(' en ')}, dan is dit dag ${day} van je streak` }
}

export interface XpGain {
  level: number
  current: number
  needed: number
  /** Percent of the level bar that was already filled. */
  from: number
  /** Percent after this reward. */
  to: number
  leveledUp: boolean
}

/** Splits the level bar in what the hero had and what this reward added. */
export function xpGain(xpAfter: number, gained: number): XpGain {
  const xpBefore = Math.max(0, xpAfter - gained)
  const { current, needed } = xpProgressInLevel(xpAfter)
  const leveledUp = levelForXp(xpBefore) < levelForXp(xpAfter)
  return {
    level: levelForXp(xpAfter),
    current,
    needed,
    from: leveledUp ? 0 : (xpProgressInLevel(xpBefore).current / needed) * 100,
    to: (current / needed) * 100,
    leveledUp,
  }
}
