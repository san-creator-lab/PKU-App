import type { FoodEntry, Profile } from '@/lib/backend'
import { parseGear } from '@/lib/economy'
import { levelForXp } from '@/lib/gamification'

/** Collectible cards: how rare a card is and how close the hero is to it. */

export type Rarity = 'gewoon' | 'zeldzaam' | 'legendarisch'

const LEGENDARY = new Set([
  'streak_60',
  'century_hero',
  'level_20',
  'gamer_250',
  'potion_master',
  'jumper_300',
  'lucky_crit',
  'season1_hero',
  'flight_pages',
  'flight_city',
  'flight_bolts_90',
])
const RARE = new Set([
  'streak_14',
  'streak_30',
  'perfect_week',
  'challenge_champion',
  'level_5',
  'level_10',
  'rich_500',
  'missions_5',
  'gamer_100',
  'diary_day_4',
  'crystal_opener',
  'flight_boss',
  'flight_stunt',
  'flight_bolts_45',
])

export function rarityOf(type: string): Rarity {
  if (LEGENDARY.has(type)) return 'legendarisch'
  if (RARE.has(type)) return 'zeldzaam'
  return 'gewoon'
}

export const RARITY: Record<Rarity, { label: string; bg: string }> = {
  gewoon: { label: 'Gewoon', bg: 'bg-comic-blue-soft' },
  zeldzaam: { label: 'Zeldzaam', bg: 'bg-comic-purple' },
  legendarisch: { label: 'Legendarisch', bg: 'bg-comic-yellow' },
}

export interface CardProgress {
  current: number
  target: number
  /** "Nog 2 dagen", ready to show under a locked card. */
  hint: string
}

export interface CardStats {
  streak: number
  level: number
  scans: number
  coinsEarned: number
  allDailies: number
  potions: number
  hiscore: number
  jumpHiscore: number
  stampsToday: number
}

export function cardStats(hero: Profile, entries: readonly FoodEntry[], today: string): CardStats {
  const gear = parseGear(hero)
  return {
    streak: hero.streak_current,
    level: levelForXp(hero.xp),
    scans: entries.filter((e) => e.source === 'scan').length,
    coinsEarned: gear.stats.coinsEarned,
    allDailies: gear.stats.allDailiesCount,
    potions: gear.stats.potionsTotal,
    hiscore: gear.stats.hiscore,
    jumpHiscore: gear.stats.jumpHiscore,
    stampsToday: new Set(entries.filter((e) => e.date === today).map((e) => e.meal_type)).size,
  }
}

const DAYS: [string, string] = ['dag', 'dagen']

/** Progress towards a card, or null when there is nothing to count. */
export function cardProgress(type: string, s: CardStats): CardProgress | null {
  const count = (value: number, target: number, [one, many]: [string, string]): CardProgress => {
    const current = Math.max(0, Math.min(target, value))
    const left = target - current
    return { current, target, hint: left > 0 ? `Nog ${left} ${left === 1 ? one : many}` : 'Nog één keer!' }
  }
  switch (type) {
    case 'streak_3':
      return count(s.streak, 3, DAYS)
    case 'on_fire':
      return count(s.streak, 7, DAYS)
    case 'streak_14':
      return count(s.streak, 14, DAYS)
    case 'streak_30':
      return count(s.streak, 30, DAYS)
    case 'streak_60':
      return count(s.streak, 60, DAYS)
    case 'century_hero':
      return count(s.streak, 100, DAYS)
    case 'level_5':
      return count(s.level, 5, ['level', 'levels'])
    case 'level_10':
      return count(s.level, 10, ['level', 'levels'])
    case 'level_20':
      return count(s.level, 20, ['level', 'levels'])
    case 'scanner_pro':
      return count(s.scans, 10, ['scan', 'scans'])
    case 'rich_500':
      return count(s.coinsEarned, 500, ['ster', 'sterren'])
    case 'missions_5':
      return count(s.allDailies, 5, ['missiedag', 'missiedagen'])
    case 'potion_first':
      return count(s.potions, 1, ['drankje', 'drankjes'])
    case 'potion_master':
      return count(s.potions, 15, ['drankje', 'drankjes'])
    case 'gamer_100':
      return count(s.hiscore, 100, ['punt', 'punten'])
    case 'gamer_250':
      return count(s.hiscore, 250, ['punt', 'punten'])
    case 'jumper_100':
      return count(s.jumpHiscore, 100, ['punt', 'punten'])
    case 'jumper_300':
      return count(s.jumpHiscore, 300, ['punt', 'punten'])
    case 'diary_day_4':
      return count(s.stampsToday, 4, ['stempel', 'stempels'])
    default:
      return null
  }
}

/** Unlock conditions in at most four words, for cards without a counter. */
export const CARD_GOAL: Record<string, string> = {
  first_mission: 'Log één keer',
  perfect_week: 'Ma t/m zo compleet',
  sidekick_helper: 'Sidekick logt mee',
  fruit_hero: '5 dagen fruit',
  challenge_champion: 'Haal een weekuitdaging',
  gamer_first: 'Speel Fuel Rush',
  shopper: 'Koop iets stoers',
  lucky_crit: 'Geluk bij loggen',
  crystal_opener: 'Breek een kristal',
  district_stroomhuis: 'Strip hoofdstuk 1',
  district_havenbrug: 'Strip hoofdstuk 2',
  district_parkweide: 'Strip hoofdstuk 3',
  district_kometenplein: 'Strip hoofdstuk 4',
  district_wolkenpiek: 'Strip hoofdstuk 5',
  season1_hero: 'Hele strip uit',
  flight_first: 'Vlieg één missie',
  flight_boss: 'Versla een reuzenrobot',
  flight_stunt: '5 trucs, 1 vlucht',
  flight_pages: 'Vind 24 plaatjes',
  flight_bolts_45: 'Verdien 45 bliksems',
  flight_city: 'Versla Dr. Duister',
  flight_bolts_90: 'Verdien 90 bliksems',
}

/** Where a missing card can be earned. */
export function cardRoute(type: string): string {
  if (type.startsWith('flight_')) return '/vlucht'
  if (type.startsWith('district_') || type === 'season1_hero') return '/strip'
  if (type.startsWith('scanner_')) return '/scan'
  if (type.startsWith('gamer_')) return '/game'
  if (type.startsWith('jumper_')) return '/game/jump'
  if (type === 'shopper') return '/shop'
  if (/^(potion|missions|crystal|rich|challenge)_/.test(type)) return '/'
  return '/add'
}
