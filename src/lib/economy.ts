import type { Profile } from './backend/types'
import { todayISO } from './dates'
import { readPlan, type PlanBook } from './dayPlan'
import { readMeals, type TeamMeal } from './teamMeals'

/**
 * Hero economy: coins (spendable), game tokens (arcade plays, earned by
 * logging fuel), avatar gear (owned + equipped cosmetics), and the daily
 * "Superdrankje" (amino acid mixture) tracker. Persisted on the hero profile
 * — coins/game_tokens as columns, the rest in the `gear` jsonb bag — so it
 * syncs across devices through the existing profile realtime channel.
 */

// -- coin rules -------------------------------------------------------------

export const COINS = {
  LOG_BASE: 5,
  /** For every extra product on a plate, up to `PLATE_EXTRAS`. */
  PLATE_ITEM: 3,
  SOLO_HERO_BONUS: 3,
  COMBO_2: 2,
  COMBO_3: 5,
  COMBO_4: 8,
  STAMP_CARD_BONUS: 25,
  MISSION: 15,
  CHEST: 30,
  CHEST_DUPLICATE_BONUS: 20,
  GREEN_DAY: 15,
  STREAK_MILESTONE: 50,
  LEVEL_UP: 25,
  GAME_MAX: 25,
  SHIELD_PRICE: 150,
  POTION: 5,
  POTION_ALL_BONUS: 10,
} as const

/** Writing down a whole plate pays, but a longer list does not keep paying. */
export const PLATE_EXTRAS = 2
export const MAX_TOKENS = 5
export const MAX_SHIELDS = 2
export const DEFAULT_POTION_TARGET = 2
export const DEFAULT_DAILY_PLAY_LIMIT_MINUTES = 15

/** Coins for an arcade run: 1 per 10 points, capped. */
export function coinsForScore(score: number): number {
  return Math.max(1, Math.min(COINS.GAME_MAX, Math.floor(score / 10)))
}

/** XP multiplier from the streak: heroes on a roll level faster. */
export function streakMultiplier(streak: number): number {
  if (streak >= 30) return 2
  if (streak >= 7) return 1.5
  return 1
}

// -- gear bag ---------------------------------------------------------------

export type GearSlot = 'suit' | 'helmet' | 'cape' | 'pet' | 'aura'

export interface GearDaily {
  date: string
  claimed: string[]
  chestOpened: boolean
  crystalOpened: boolean
  stampBonusClaimed: boolean
  gamesPlayed: number
  potionsTaken: number
  /** Seconds spent playing the Stripgame today (checked against dailyPlayLimitMinutes). */
  playSecondsToday: number
}

export interface DayLogMeta {
  potions?: number
  approved?: boolean
}

export interface GearStats {
  coinsEarned: number
  allDailiesCount: number
  hiscore: number
  jumpHiscore: number
  potionsTotal: number
}

export interface Gear {
  owned: string[]
  equipped: Partial<Record<GearSlot, string>>
  /** Daily amino acid mixture target (0 = disabled, default 2). */
  potionTarget: number
  /** Parent-configurable daily Stripgame playtime limit in minutes (default 15). */
  dailyPlayLimitMinutes: number
  daily: GearDaily
  /** Compact per-day history (last 60 days) for fair logstreak evaluation & parent sign-off. */
  dailyLog: Record<string, DayLogMeta>
  stats: GearStats
  /** Meals laid out for later (`lib/dayPlan`), on the profile of who made them. */
  plan?: PlanBook
  /** Logs a parent has looked at and found right. */
  checked?: string[]
  /** Named meals of the family (`lib/teamMeals`), on the profile of who saved them. */
  meals?: TeamMeal[]
  /** Latest writes that are in this row (`lib/profileMerge`): a retry is not added twice. */
  writes?: string[]
  /** Device diaries that were brought along to this family (`lib/deviceDiary`). */
  moved?: string[]
}

const strings = (raw: unknown): string[] | undefined =>
  Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : undefined

/** Keep at most the most recent 60 ISO date entries in dailyLog. */
export function pruneDailyLog(
  log: Record<string, DayLogMeta>,
  maxDays = 60,
): Record<string, DayLogMeta> {
  const keys = Object.keys(log).sort()
  if (keys.length <= maxDays) return log
  const keep = keys.slice(keys.length - maxDays)
  const pruned: Record<string, DayLogMeta> = {}
  for (const k of keep) pruned[k] = log[k]
  return pruned
}

const EMPTY_DAILY = (date: string): GearDaily => ({
  date,
  claimed: [],
  chestOpened: false,
  crystalOpened: false,
  stampBonusClaimed: false,
  gamesPlayed: 0,
  potionsTaken: 0,
  playSecondsToday: 0,
})

/** Read the jsonb gear bag with defaults; daily resets on a new day. */
export function parseGear(profile: Profile | null): Gear {
  const raw = (profile?.gear ?? {}) as Partial<Gear>
  const today = todayISO()
  const daily =
    raw.daily && raw.daily.date === today ? raw.daily : EMPTY_DAILY(today)
  const rawTarget = Number(raw.potionTarget)
  const potionTarget =
    Number.isFinite(rawTarget) && rawTarget >= 0 && rawTarget <= 5
      ? Math.round(rawTarget)
      : DEFAULT_POTION_TARGET
  const rawLimit = Number(raw.dailyPlayLimitMinutes)
  const dailyPlayLimitMinutes =
    Number.isFinite(rawLimit) && rawLimit >= 5 && rawLimit <= 60
      ? Math.round(rawLimit)
      : DEFAULT_DAILY_PLAY_LIMIT_MINUTES

  const rawDailyLog =
    raw.dailyLog && typeof raw.dailyLog === 'object' ? raw.dailyLog : {}
  const dailyLog: Record<string, DayLogMeta> = {}
  for (const [dateKey, meta] of Object.entries(rawDailyLog)) {
    if (meta && typeof meta === 'object') {
      dailyLog[dateKey] = {
        potions:
          typeof meta.potions === 'number' && Number.isFinite(meta.potions)
            ? Math.max(0, Math.round(meta.potions))
            : undefined,
        approved: Boolean(meta.approved) || undefined,
      }
    }
  }
  // Preserve previous day's potionsTaken in dailyLog when rolling over to a new day
  if (raw.daily && raw.daily.date && raw.daily.date !== today && (raw.daily.potionsTaken ?? 0) > 0) {
    dailyLog[raw.daily.date] = {
      ...dailyLog[raw.daily.date],
      potions: Math.max(dailyLog[raw.daily.date]?.potions ?? 0, Number(raw.daily.potionsTaken) || 0),
    }
  }

  return {
    owned: Array.isArray(raw.owned) ? raw.owned : [],
    equipped: raw.equipped ?? {},
    potionTarget,
    dailyPlayLimitMinutes,
    daily: {
      date: daily.date,
      claimed: Array.isArray(daily.claimed) ? daily.claimed : [],
      chestOpened: Boolean(daily.chestOpened),
      crystalOpened: Boolean(daily.crystalOpened),
      stampBonusClaimed: Boolean(daily.stampBonusClaimed),
      gamesPlayed: Number(daily.gamesPlayed) || 0,
      potionsTaken: Math.max(0, Number(daily.potionsTaken) || 0),
      playSecondsToday: Math.max(0, Number(daily.playSecondsToday) || 0),
    },
    dailyLog: pruneDailyLog(dailyLog),
    stats: {
      coinsEarned: Number(raw.stats?.coinsEarned) || 0,
      allDailiesCount: Number(raw.stats?.allDailiesCount) || 0,
      hiscore: Number(raw.stats?.hiscore) || 0,
      jumpHiscore: Number(raw.stats?.jumpHiscore) || 0,
      potionsTotal: Number(raw.stats?.potionsTotal) || 0,
    },
    ...(raw.plan ? { plan: readPlan(raw.plan) } : {}),
    ...(Array.isArray(raw.checked) ? { checked: strings(raw.checked) } : {}),
    ...(Array.isArray(raw.meals) ? { meals: readMeals(raw.meals) } : {}),
    ...(Array.isArray(raw.writes) ? { writes: strings(raw.writes) } : {}),
    ...(Array.isArray(raw.moved) ? { moved: strings(raw.moved) } : {}),
  }
}

// -- shop catalog -------------------------------------------------------------

export interface ShopItem {
  id: string
  slot: GearSlot
  name: string
  description: string
  emoji: string
  price: number
  /** Free items are owned by everyone (defaults). */
  free?: boolean
}

export const SHOP_ITEMS: ShopItem[] = [
  // suits (suit color of the avatar)
  { id: 'suit_classic', slot: 'suit', name: 'Bliksempak', description: 'Het knalgele stripheldenpak met rode bliksem.', emoji: '⚡', price: 0, free: true },
  { id: 'suit_blauw', slot: 'suit', name: 'Turbo-blauw pak', description: 'Elektrisch blauw voor supersnelle missies.', emoji: '🦸', price: 100 },
  { id: 'suit_rood', slot: 'suit', name: 'Vuurpak', description: 'Roodgloeiend — voor helden met een warm hart.', emoji: '🔥', price: 120 },
  { id: 'suit_groen', slot: 'suit', name: 'Jungle-pak', description: 'Groen als de jungle, snel als een panter.', emoji: '🐊', price: 120 },
  { id: 'suit_zwart', slot: 'suit', name: 'Stealth-pak', description: 'Nachtzwart. Niemand ziet je aankomen.', emoji: '🥷', price: 150 },
  { id: 'suit_paars', slot: 'suit', name: 'Kosmos-pak', description: 'Dieppaars ruimtepak vol sterrenstof.', emoji: '🌌', price: 180 },
  { id: 'suit_goud', slot: 'suit', name: 'Cyber-goud pak', description: 'Glanzend kampioenspak van puur heldengoud.', emoji: '⚡', price: 240 },
  // helmets / masks
  { id: 'helm_klassiek', slot: 'helmet', name: 'Klassiek masker', description: 'Het vertrouwde heldenmasker.', emoji: '🎭', price: 0, free: true },
  { id: 'helm_vizier', slot: 'helmet', name: 'Cyber-vizier', description: 'Een lichtgevend vizier met ingebouwde scanner.', emoji: '🕶️', price: 100 },
  { id: 'helm_ninja', slot: 'helmet', name: 'Ninja-band', description: 'Voor stille missies in de nacht.', emoji: '🥋', price: 140 },
  { id: 'helm_ruimte', slot: 'helmet', name: 'Ruimtehelm', description: 'Klaar voor missies buiten de dampkring.', emoji: '🚀', price: 200 },
  { id: 'helm_kroon', slot: 'helmet', name: 'Heldenkroon', description: 'Gouden kroon met edelsteen voor echte legendes.', emoji: '👑', price: 220 },
  // capes
  { id: 'cape_geel', slot: 'cape', name: 'Gouden cape', description: 'Glanst als de zon.', emoji: '🌟', price: 0, free: true },
  { id: 'cape_rood', slot: 'cape', name: 'Rode cape', description: 'Wappert extra stoer in de wind.', emoji: '🎈', price: 80 },
  { id: 'cape_sterren', slot: 'cape', name: 'Sterrencape', description: 'Een stukje sterrenhemel op je rug.', emoji: '✨', price: 180 },
  { id: 'cape_plasma', slot: 'cape', name: 'Plasma-cape', description: 'Kleurrijke neon-energie die achter je aan zweeft.', emoji: '🌈', price: 200 },
  // pets
  { id: 'pet_robo', slot: 'pet', name: 'Robo-pup', description: 'Trouwe robothond die altijd meevliegt.', emoji: '🤖', price: 250 },
  { id: 'pet_draak', slot: 'pet', name: 'Mini-draak', description: 'Klein draakje, grote vlammen.', emoji: '🐉', price: 300 },
  { id: 'pet_uil', slot: 'pet', name: 'Nachtuil', description: 'Wijze uil die over je waakt.', emoji: '🦉', price: 220 },
  { id: 'pet_kat', slot: 'pet', name: 'Jetpack-kat', description: 'Stoere ruimtekat met mini-raket op haar rug.', emoji: '🐱', price: 260 },
  // auras
  { id: 'aura_geen', slot: 'aura', name: 'Geen aura', description: 'Lekker rustig.', emoji: '⚪', price: 0, free: true },
  { id: 'aura_bliksem', slot: 'aura', name: 'Bliksem-aura', description: 'Knetterende energie om je heen.', emoji: '⚡', price: 160 },
  { id: 'aura_vuur', slot: 'aura', name: 'Vuur-aura', description: 'Een gloeiende ring van heldenvuur.', emoji: '🔥', price: 200 },
  { id: 'aura_kristal', slot: 'aura', name: 'Kristal-aura', description: 'Zwevende energie-kristallen die je beschermen.', emoji: '💎', price: 210 },
]

export function shopItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((item) => item.id === id)
}

export function ownsItem(gear: Gear, id: string): boolean {
  const item = shopItem(id)
  return Boolean(item && (item.free || gear.owned.includes(id)))
}

/** Random buyable item the hero doesn't own yet (chest surprise). */
export function randomUnownedItem(gear: Gear, roll: number): ShopItem | null {
  const candidates = SHOP_ITEMS.filter((i) => !i.free && !gear.owned.includes(i.id))
  if (candidates.length === 0) return null
  return candidates[Math.floor(roll * candidates.length) % candidates.length]
}

export const SLOT_LABELS: Record<GearSlot, string> = {
  suit: 'Pakken',
  helmet: 'Helmen & maskers',
  cape: 'Capes',
  pet: 'Vrienden',
  aura: "Aura's",
}
