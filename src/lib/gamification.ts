import type { FoodEntry, Profile } from './backend/types'
import { addDays, weekStartISO } from './dates'
import { COINS, streakMultiplier, type Gear } from './economy'
import { isFruit } from './foodKind'
import { parseEntryName, perPlate } from './plate'

// -- XP -----------------------------------------------------------------

export const XP = {
  LOG_MEAL: 10,
  SCAN_LABEL: 15,
  /** For every extra product on a plate, up to `PLATE_EXTRAS`. */
  PLATE_ITEM: 4,
  COMPLETE_LOG_DAY: 50,
  /** @deprecated Use COMPLETE_LOG_DAY — streaks reward complete logging, never eating less. */
  UNDER_LIMIT_DAY: 50,
  STREAK_MILESTONE: 100,
} as const

/** 100 XP per level; level 1 at 0 XP. */
export function levelForXp(xp: number): number {
  return Math.floor(xp / 100) + 1
}

export function xpForLevel(level: number): number {
  return (level - 1) * 100
}

export function xpProgressInLevel(xp: number): { current: number; needed: number } {
  return { current: xp % 100, needed: 100 }
}

/** Avatar gear unlocked at each level tier (visual evolution). */
export const AVATAR_STAGES = [
  { level: 1, key: 'basis', label: 'Basis-held' },
  { level: 5, key: 'cape', label: 'Lange cape' },
  { level: 10, key: 'masker', label: 'Masker-upgrade' },
  { level: 15, key: 'schild', label: 'Schild' },
  { level: 20, key: 'pantser', label: 'Power-pantser' },
  { level: 25, key: 'goud', label: 'Gouden glans' },
  { level: 30, key: 'kosmisch', label: 'Kosmische aura' },
] as const

export type AvatarStageKey = (typeof AVATAR_STAGES)[number]['key']

export function avatarStageForLevel(level: number) {
  return [...AVATAR_STAGES].reverse().find((s) => level >= s.level) ?? AVATAR_STAGES[0]
}

// -- Power zones ----------------------------------------------------------

export type PowerZone = 'green' | 'yellow' | 'red' | 'over'

/** Zones scale with the configured limit (8g default: green <6, yellow 6-7, red 7-8). */
export function zoneFor(total: number, limit: number): PowerZone {
  if (total > limit) return 'over'
  if (total >= limit * 0.875) return 'red'
  if (total >= limit * 0.75) return 'yellow'
  return 'green'
}

export const ZONE_COLORS: Record<PowerZone, string> = {
  green: '#2ECC71',
  yellow: '#FF9F1C',
  red: '#E62E2D',
  over: '#64748B',
}

// -- Streaks (Logstreak: complete logging, NEVER protein budget) ------------

export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100] as const
export const MIN_MEALS_FOR_COMPLETE_DAY = 3

/**
 * A day counts as complete for the child's Logstreak when EITHER:
 * - A parent signed off the day in HQ (e.g. vacation / sleepover), OR
 * - At least 3 eating moments were logged AND the daily Superdrankje target
 *   was reached (or potionTarget === 0).
 *
 * Protein total vs. daily budget NEVER affects the Logstreak — going over
 * budget costs nothing in the game.
 */
export function isCompleteLogDay(params: {
  entries: FoodEntry[]
  date: string
  potionsTaken: number
  potionTarget: number
  parentApproved?: boolean
}): boolean {
  if (params.parentApproved) return true
  const mealCount = params.entries.filter((e) => e.date === params.date).length
  const mealsOk = mealCount >= MIN_MEALS_FOR_COMPLETE_DAY
  const potionsOk =
    params.potionTarget <= 0 || params.potionsTaken >= params.potionTarget
  return mealsOk && potionsOk
}

/**
 * The same rule for the diary as it is stored: products that were logged
 * together on one plate are one log. Use this one in the app.
 */
export function isDayComplete(params: Parameters<typeof isCompleteLogDay>[0]): boolean {
  return isCompleteLogDay({ ...params, entries: perPlate(params.entries.filter((e) => e.date === params.date)) })
}

export interface StreakEvaluationResult {
  streak: number
  best: number
  shields: number
  lastEvaluated: string | null
  shieldsRefilledOn: string | null
  xpEarned: number
  coinsEarned: number
  milestonesHit: string[]
  changed: boolean
}

/**
 * Pure Logstreak evaluator: closes out completed days up to yesterday.
 * Shields protect a missed day and refill to 1 every Monday.
 */
export function computeStreakEvaluation(params: {
  entries: FoodEntry[]
  hero: Pick<
    Profile,
    | 'streak_current'
    | 'streak_best'
    | 'streak_shields'
    | 'streak_last_date'
    | 'shields_refilled_on'
  >
  gear: Pick<Gear, 'potionTarget' | 'daily' | 'dailyLog'>
  today: string
  maxCatchupDays?: number
}): StreakEvaluationResult {
  const { entries, hero, gear, today, maxCatchupDays = 30 } = params
  const yesterday = addDays(today, -1)

  const firstEntryDate = entries.length
    ? entries.reduce((min, e) => (e.date < min ? e.date : min), entries[0].date)
    : null
  const logDates = Object.keys(gear.dailyLog).sort()
  const firstApprovedDate = logDates.find((d) => gear.dailyLog[d]?.approved) ?? null
  const earliestActivity =
    firstEntryDate && firstApprovedDate
      ? firstEntryDate < firstApprovedDate
        ? firstEntryDate
        : firstApprovedDate
      : (firstEntryDate ?? firstApprovedDate)

  let streak = hero.streak_current
  let best = hero.streak_best
  let shields = hero.streak_shields
  let lastEvaluated = hero.streak_last_date
  let xpEarned = 0
  let coinsEarned = 0
  const milestonesHit: string[] = []

  let cursor = lastEvaluated
    ? addDays(lastEvaluated, 1)
    : (earliestActivity ?? today)
  if (cursor < addDays(today, -maxCatchupDays)) {
    streak = 0
    cursor = addDays(today, -maxCatchupDays)
  }

  while (cursor <= yesterday) {
    const meta = gear.dailyLog[cursor]
    const potionsTaken =
      meta?.potions ?? (gear.daily.date === cursor ? gear.daily.potionsTaken : 0)
    const complete = isDayComplete({
      entries,
      date: cursor,
      potionsTaken,
      potionTarget: gear.potionTarget,
      parentApproved: Boolean(meta?.approved),
    })

    if (complete) {
      streak += 1
      best = Math.max(best, streak)
      xpEarned += Math.round(XP.COMPLETE_LOG_DAY * streakMultiplier(streak))
      coinsEarned += COINS.GREEN_DAY
      const badge = streakBadgeType(streak)
      if (badge) {
        milestonesHit.push(badge)
        xpEarned += XP.STREAK_MILESTONE
        coinsEarned += COINS.STREAK_MILESTONE
      }
    } else if (shields > 0) {
      shields -= 1
    } else {
      streak = 0
    }
    lastEvaluated = cursor
    cursor = addDays(cursor, 1)
  }

  const thisWeek = weekStartISO(today)
  let shieldsRefilledOn = hero.shields_refilled_on
  if (shields < 1 && (shieldsRefilledOn === null || shieldsRefilledOn < thisWeek)) {
    shields = 1
    shieldsRefilledOn = thisWeek
  }

  const changed =
    streak !== hero.streak_current ||
    best !== hero.streak_best ||
    shields !== hero.streak_shields ||
    lastEvaluated !== hero.streak_last_date ||
    shieldsRefilledOn !== hero.shields_refilled_on

  return {
    streak,
    best,
    shields,
    lastEvaluated,
    shieldsRefilledOn,
    xpEarned,
    coinsEarned,
    milestonesHit,
    changed,
  }
}

/**
 * The Logstreak after a past day was filled in or signed off late, or null when
 * nothing changes. The days of the current streak stay counted, including the
 * gaps a shield covered; from there it runs on while days are complete. It
 * never lowers the streak.
 */
export function repairedStreak(params: {
  entries: FoodEntry[]
  streak: number
  gear: Pick<Gear, 'potionTarget' | 'dailyLog'>
  today: string
  maxDays?: number
}): number | null {
  const { entries, streak, gear, today, maxDays = 90 } = params
  let count = 0
  for (let back = 1; back <= maxDays; back++) {
    const date = addDays(today, -back)
    const complete = isDayComplete({
      entries,
      date,
      potionsTaken: gear.dailyLog[date]?.potions ?? 0,
      potionTarget: gear.potionTarget,
      parentApproved: Boolean(gear.dailyLog[date]?.approved),
    })
    if (complete) count += 1
    else if (count >= streak) break
  }
  return count > streak ? count : null
}

// -- Badges -------------------------------------------------------------------

export interface BadgeDef {
  type: string
  emoji: string
  name: string
  description: string
}

export const BADGES: BadgeDef[] = [
  {
    type: 'first_mission',
    emoji: '🥇',
    name: 'Eerste missie',
    description: 'Log je allereerste maaltijd',
  },
  {
    type: 'streak_3',
    emoji: '✨',
    name: 'Goede start',
    description: '3 dagen op rij compleet gelogd',
  },
  {
    type: 'on_fire',
    emoji: '🔥',
    name: 'On fire',
    description: '7 dagen streak — niet te stoppen!',
  },
  {
    type: 'streak_14',
    emoji: '⚡',
    name: 'Supergeleider',
    description: '14 dagen streak',
  },
  {
    type: 'streak_30',
    emoji: '🌙',
    name: 'Maanmissie',
    description: '30 dagen streak',
  },
  {
    type: 'streak_60',
    emoji: '🚀',
    name: 'Raketheld',
    description: '60 dagen streak',
  },
  {
    type: 'century_hero',
    emoji: '💪',
    name: 'Eeuwheld',
    description: '100 dagen streak — legendarisch!',
  },
  {
    type: 'scanner_pro',
    emoji: '📸',
    name: 'Scanner-pro',
    description: 'Scan 10 etiketten met je heldenscanner',
  },
  {
    type: 'perfect_week',
    emoji: '🌟',
    name: 'Perfecte week',
    description: 'Een hele week (ma t/m zo) compleet gelogd',
  },
  {
    type: 'sidekick_helper',
    emoji: '🦸',
    name: 'Sidekick-hulp',
    description: 'Een sidekick logde een maaltijd voor jou',
  },
  {
    type: 'fruit_hero',
    emoji: '🍎',
    name: 'Fruitheld',
    description: 'Log 5 dagen op rij fruit',
  },
  {
    type: 'challenge_champion',
    emoji: '🏆',
    name: 'Uitdagingskampioen',
    description: 'Voltooi je eerste weekuitdaging',
  },
  {
    type: 'level_5',
    emoji: '🦸‍♂️',
    name: 'Cape verdiend',
    description: 'Bereik level 5: je cape wordt lang',
  },
  {
    type: 'level_10',
    emoji: '🎭',
    name: 'Meester-masker',
    description: 'Bereik level 10 voor je masker-upgrade',
  },
  {
    type: 'level_20',
    emoji: '🛡️',
    name: 'Volledig pantser',
    description: 'Bereik level 20: power-pantser compleet',
  },
  {
    type: 'gamer_first',
    emoji: '🎮',
    name: 'Eerste vlucht',
    description: 'Speel je eerste potje Fuel Rush',
  },
  {
    type: 'gamer_100',
    emoji: '🕹️',
    name: 'Sky-held',
    description: 'Haal 100 punten in Fuel Rush',
  },
  {
    type: 'gamer_250',
    emoji: '👾',
    name: 'Arcade-legende',
    description: 'Haal 250 punten in Fuel Rush',
  },
  {
    type: 'shopper',
    emoji: '🛍️',
    name: 'Eerste upgrade',
    description: 'Koop je eerste item in de heldenwinkel',
  },
  {
    type: 'missions_5',
    emoji: '🎯',
    name: 'Missie-machine',
    description: 'Voltooi 5 keer alle dagmissies',
  },
  {
    type: 'rich_500',
    emoji: '⭐',
    name: 'Spaarheld',
    description: 'Verdien in totaal 500 sterren',
  },
  {
    type: 'potion_first',
    emoji: '🧪',
    name: 'Eerste superdrankje',
    description: 'Neem je eerste superdrankje voor extra heldenkracht',
  },
  {
    type: 'potion_master',
    emoji: '⚗️',
    name: 'Alchemist',
    description: 'Neem in totaal 15 superdrankjes',
  },
  {
    type: 'jumper_100',
    emoji: '🚀',
    name: 'Ruimtespringer',
    description: 'Haal 100 punten in Astro Sprong',
  },
  {
    type: 'jumper_300',
    emoji: '🌌',
    name: 'Baan om de aarde',
    description: 'Haal 300 punten in Astro Sprong',
  },
  {
    type: 'diary_day_4',
    emoji: '📓',
    name: 'Dagboek-kampioen',
    description: 'Stempel alle 4 de missie-momenten op één dag af!',
  },
  {
    type: 'lucky_crit',
    emoji: '💥',
    name: 'Dubbele Buit!',
    description: 'Scoor een Gouden Kritische Treffer bij het bijhouden van je dagboek',
  },
  {
    type: 'crystal_opener',
    emoji: '🔮',
    name: 'Kristalkraker',
    description: 'Breek je eerste dagelijkse Energie-kristal open',
  },
  {
    type: 'district_stroomhuis',
    emoji: '💡',
    name: 'Licht in het Stroomhuis',
    description: 'Zet de wijklamp van Hoofdstuk 1 weer aan!',
  },
  {
    type: 'district_havenbrug',
    emoji: '🌉',
    name: 'Held van de Havenbrug',
    description: 'Zet de wijklamp van Hoofdstuk 2 weer aan!',
  },
  {
    type: 'district_parkweide',
    emoji: '🌳',
    name: 'Beschermer van de Parkweide',
    description: 'Zet de wijklamp van Hoofdstuk 3 weer aan!',
  },
  {
    type: 'district_kometenplein',
    emoji: '☄️',
    name: 'Kometen-kampioen',
    description: 'Zet de wijklamp van Hoofdstuk 4 weer aan!',
  },
  {
    type: 'district_wolkenpiek',
    emoji: '⛅',
    name: 'Vlieger van Wolkenpiek',
    description: 'Zet de wijklamp van Hoofdstuk 5 weer aan!',
  },
  {
    type: 'season1_hero',
    emoji: '🏆',
    name: 'Redder van Bliksemstad',
    description: 'Versla Dr. Duister en voltooi heel Seizoen 1!',
  },
  {
    type: 'flight_first',
    emoji: '🦸',
    name: 'Boven de stad',
    description: 'Vlieg je eerste missie boven Bliksemstad',
  },
  {
    type: 'flight_boss',
    emoji: '🤖',
    name: 'Robottemmer',
    description: 'Versla een reuzenrobot in de lucht',
  },
  {
    type: 'flight_stunt',
    emoji: '🌀',
    name: 'Stuntvlieger',
    description: 'Doe vijf trucs in één missie',
  },
  {
    type: 'flight_pages',
    emoji: '📖',
    name: 'Stripspeurder',
    description: 'Vind alle 24 verstopte stripplaatjes',
  },
  {
    type: 'flight_bolts_45',
    emoji: '⚡',
    name: 'Halve bliksem',
    description: 'Verdien 45 bliksems in Bliksemvlucht',
  },
  {
    type: 'flight_city',
    emoji: '🌃',
    name: 'Het licht is terug',
    description: 'Versla Dr. Duister hoog boven de zee',
  },
  {
    type: 'flight_bolts_90',
    emoji: '👑',
    name: 'Legende van Bliksemstad',
    description: 'Verdien alle 90 bliksems',
  },
]

export function badgeDef(type: string): BadgeDef {
  return (
    BADGES.find((b) => b.type === type) ?? {
      type,
      emoji: '🎖️',
      name: type,
      description: '',
    }
  )
}

export function streakBadgeType(streak: number): string | null {
  switch (streak) {
    case 3:
      return 'streak_3'
    case 7:
      return 'on_fire'
    case 14:
      return 'streak_14'
    case 30:
      return 'streak_30'
    case 60:
      return 'streak_60'
    case 100:
      return 'century_hero'
    default:
      return null
  }
}

// -- Weekly challenges -----------------------------------------------------

export interface ChallengeDef {
  type: string
  emoji: string
  name: string
  description: string
  target: number
  /** Progress from this week's entries (heroId = the hero profile id). */
  progress: (entries: FoodEntry[], heroId: string | null) => number
}

export const CHALLENGES: ChallengeDef[] = [
  {
    type: 'self_logger',
    emoji: '🦸',
    name: 'Zelf loggen',
    description: 'Log deze week 10 maaltijden helemaal zelf (zonder sidekick-hulp)',
    target: 10,
    progress: (entries, heroId) =>
      perPlate(entries.filter((e) => heroId !== null && e.logged_by === heroId)).length,
  },
  {
    type: 'new_foods',
    emoji: '🥗',
    name: 'Nieuwe smaken',
    description: 'Log deze week 10 verschillende soorten eten',
    // A plate can hold several products, so three would be done in one go.
    target: 10,
    progress: (entries) =>
      new Set(entries.map((e) => parseEntryName(e.food_name).name.toLowerCase()).filter(Boolean)).size,
  },
  {
    type: 'fruit_week',
    emoji: '🍎',
    name: 'Fruitweek',
    description: 'Log op 4 verschillende dagen fruit',
    target: 4,
    progress: (entries) =>
      new Set(
        entries
          .filter((e) => isFruit(e.food_name))
          .map((e) => e.date),
      ).size,
  },
  {
    type: 'scanner_week',
    emoji: '📸',
    name: 'Scanner-week',
    description: 'Gebruik je heldenscanner 5 keer deze week',
    target: 5,
    progress: (entries) => entries.filter((e) => e.source === 'scan').length,
  },
]

/** Deterministic challenge for a week — every device picks the same one. */
export function challengeForWeek(weekStartIso: string): ChallengeDef {
  let hash = 0
  for (const ch of weekStartIso) hash = (hash * 31 + ch.charCodeAt(0)) | 0
  return CHALLENGES[Math.abs(hash) % CHALLENGES.length]
}

export function challengeDef(type: string): ChallengeDef {
  return CHALLENGES.find((c) => c.type === type) ?? CHALLENGES[0]
}

// -- Daily totals -------------------------------------------------------------

export function dayTotal(entries: FoodEntry[], date: string): number {
  const sum = entries
    .filter((e) => e.date === date)
    .reduce((acc, e) => acc + Number(e.protein_grams), 0)
  // 0.1 steps drift in floating point; without this 7,8 + 0,2 reads as "over 8".
  return Math.round(sum * 100) / 100
}

/** Standard PKU dietitian approximation: 1 g natural protein ≈ 50 mg Phe. */
export function gramsToPhe(grams: number): number {
  return Math.round(grams * 50)
}

export function isHero(profile: Profile | null): boolean {
  return profile?.role === 'hero'
}
