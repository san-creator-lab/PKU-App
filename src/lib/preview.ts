import type { EntrySource, MealType } from './backend/types'
import { MAX_TOKENS, PLATE_EXTRAS } from './economy'
import { nl1 } from './format'
import { XP, zoneFor, type PowerZone } from './gamification'

export interface LogPreview {
  /** Fuel already in the tank today. */
  current: number
  /** Fuel this choice adds. */
  added: number
  total: number
  limit: number
  zone: PowerZone
  fits: boolean
  /** What is left afterwards (never negative). */
  remaining: number
  /** One calm sentence for the child. */
  text: string
}

/** Sums of 0,1 steps drift in floating point; two decimals keep 7,8 + 0,2 at 8. */
function clean(n: number): number {
  return Math.round(n * 100) / 100
}

/**
 * "Daarna zit je op": what the tank looks like after logging this choice.
 * Purely informative. Logging stays possible in every zone.
 */
export function previewLog(currentTotal: number, added: number, limit: number): LogPreview {
  const current = clean(currentTotal)
  const extra = clean(Math.max(0, added))
  const total = clean(current + extra)
  const fits = total <= limit
  const remaining = Math.max(0, clean(limit - total))

  let text: string
  if (!fits) {
    text = 'Dit gaat over je tank. Kijk even samen met papa of mama.'
  } else if (remaining < 0.05) {
    text = 'Past precies! Daarna is je tank vol.'
  } else if (extra === 0) {
    text = `Nog ${nl1(remaining)} over voor vandaag.`
  } else {
    text = `Past! Gestreept komt erbij. Daarna nog ${nl1(remaining)} over.`
  }

  return { current, added: extra, total, limit, zone: zoneFor(total, limit), fits, remaining, text }
}

/** Label "Past" on tiles and rows: one portion still fits in today's tank. */
export function fitsToday(currentTotal: number, perServing: number, limit: number): boolean {
  return clean(clean(currentTotal) + clean(perServing)) <= limit
}

export type MealPowerId = 'boots' | 'shield' | 'magnet' | 'extraHeart'

/** Which game power each eating moment switches on (see `src/game/loadout.ts`). */
export const MEAL_POWER: Record<MealType, { id: MealPowerId; name: string }> = {
  breakfast: { id: 'boots', name: 'Laarzen' },
  lunch: { id: 'shield', name: 'Schild' },
  dinner: { id: 'magnet', name: 'Magneet' },
  snack: { id: 'extraHeart', name: 'Extra hart' },
}

export interface LogRewardPreview {
  xp: number
  /** Stamp number this log earns, or null when the moment already has one. */
  stamp: number | null
  /** Turns in the game, as far as the wallet has room. */
  tokens: number
  power: { id: MealPowerId; name: string } | null
}

/** Guaranteed reward of one log, so the panel never promises more than is granted. */
export function logRewardPreview(input: {
  source: EntrySource
  meal: MealType
  stamped: ReadonlySet<MealType>
  tokens: number
  /** Products on the plate. */
  count?: number
}): LogRewardPreview {
  const isNew = !input.stamped.has(input.meal)
  const extras = Math.min(PLATE_EXTRAS, Math.max(0, (input.count ?? 1) - 1))
  return {
    xp: XP.LOG_MEAL + (input.source === 'scan' ? XP.SCAN_LABEL : 0) + extras * XP.PLATE_ITEM,
    stamp: isNew ? input.stamped.size + 1 : null,
    tokens: Math.min(MAX_TOKENS - input.tokens, 1 + extras),
    power: isNew ? MEAL_POWER[input.meal] : null,
  }
}
