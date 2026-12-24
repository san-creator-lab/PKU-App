import type { StoryProgress, StoryProgressUpsert } from '@/lib/backend/types'
import type { HeroAbilities } from './sim/hero'
import { DISTRICTS, type DistrictId } from './sim/layout'
import { hashString } from './sim/math'
import { MISSIONS, PAGES, type MissionDef, type Weather } from './sim/missions'

/**
 * The flight campaign ("Bliksemvlucht", season 2). Progress lives in the
 * existing `story_progress` table: one row per mission, `bolts_found` holds
 * the achieved goals (1..3). Playing never depends on diary data.
 */
export const FLIGHT_SEASON = 's2'
export const PAGES_LEVEL = 's2-pages'
export const DAILY_FLIGHT_CLAIM = 'flight_daily'

/** Total bolts needed to open each district, in campaign order. */
export const DISTRICT_NEEDS: readonly number[] = [0, 4, 9, 15, 22, 30]
export const MAX_BOLTS = MISSIONS.length * 3

export interface Career {
  /** Goals achieved per mission. */
  bolts: Record<string, [boolean, boolean, boolean]>
  best: Record<string, number>
  done: Set<string>
  attempts: Record<string, number>
  total: number
  /** Bolts per district in campaign order (0..15). */
  districts: number[]
  pages: number[]
}

export function careerFrom(rows: readonly StoryProgress[]): Career {
  const career: Career = { bolts: {}, best: {}, done: new Set(), attempts: {}, total: 0, districts: DISTRICTS.map(() => 0), pages: [] }
  for (const row of rows) {
    if (row.season_id !== FLIGHT_SEASON) continue
    if (row.level_id === PAGES_LEVEL) {
      career.pages = row.bolts_found.filter((id) => PAGES.some((p) => p.id === id))
      continue
    }
    const mission = MISSIONS.find((m) => m.id === row.level_id)
    if (!mission) continue
    const got: [boolean, boolean, boolean] = [1, 2, 3].map((n) => row.bolts_found.includes(n)) as [boolean, boolean, boolean]
    const count = got.filter(Boolean).length
    career.bolts[mission.id] = got
    career.attempts[mission.id] = row.attempts
    if (row.completed_at) career.done.add(mission.id)
    if (row.best_time_ms != null) career.best[mission.id] = row.best_time_ms
    career.total += count
    career.districts[DISTRICTS.findIndex((d) => d.id === mission.district)] += count
  }
  return career
}

export const boltsOf = (career: Career, id: string): [boolean, boolean, boolean] => career.bolts[id] ?? [false, false, false]
export const missionsOf = (district: DistrictId): MissionDef[] => MISSIONS.filter((m) => m.district === district)
export const districtIndex = (id: DistrictId): number => DISTRICTS.findIndex((d) => d.id === id)

export function isDistrictOpen(career: Career, index: number): boolean {
  return career.total >= (DISTRICT_NEEDS[index] ?? Infinity)
}

/** Open = district open and the previous mission in it flown once. */
export function isMissionOpen(career: Career, mission: MissionDef): boolean {
  if (career.done.has(mission.id)) return true
  if (!isDistrictOpen(career, districtIndex(mission.district))) return false
  if (mission.index === 1) return true
  const before = MISSIONS.find((m) => m.district === mission.district && m.index === mission.index - 1)
  return !before || career.done.has(before.id)
}

/** The mission behind the big play button. */
export function nextMission(career: Career): MissionDef {
  return (
    MISSIONS.find((m) => !career.done.has(m.id) && isMissionOpen(career, m)) ??
    MISSIONS.find((m) => boltsOf(career, m.id).some((b) => !b)) ??
    MISSIONS[MISSIONS.length - 1]
  )
}

export function missionAfter(career: Career, mission: MissionDef): MissionDef | null {
  const next = MISSIONS[MISSIONS.indexOf(mission) + 1]
  return next && isMissionOpen(career, next) ? next : null
}

export interface FlightRewards {
  newBolts: number[]
  coins: number
  xp: number
  first: boolean
  record: boolean
}

export const FLIGHT_PAY = { bolt: 8, firstXp: 12, boltXp: 4, record: 2, daily: 12, dailyXp: 10, page: 4, pageXp: 3 } as const

/** Pays for progress only, so repeating an easy mission is fun but not a coin farm. */
export function flightRewards(career: Career, id: string, stars: readonly boolean[], timeMs: number): FlightRewards {
  const had = boltsOf(career, id)
  const newBolts = [1, 2, 3].filter((n) => stars[n - 1] && !had[n - 1])
  const first = !career.done.has(id)
  const best = career.best[id]
  const record = !first && best !== undefined && timeMs < best - 50
  return {
    newBolts,
    first,
    record,
    coins: newBolts.length * FLIGHT_PAY.bolt + (record && !newBolts.length ? FLIGHT_PAY.record : 0),
    xp: (first ? FLIGHT_PAY.firstXp : 0) + newBolts.length * FLIGHT_PAY.boltXp,
  }
}

/** Row to store: merged with what was there, so a slower flight never loses anything. */
export function progressRow(career: Career, mission: MissionDef, stars: readonly boolean[], timeMs: number, now: string, completedAt: string | null): Omit<StoryProgressUpsert, 'profile_id'> {
  const had = boltsOf(career, mission.id)
  const bolts = [1, 2, 3].filter((n) => stars[n - 1] || had[n - 1])
  return {
    season_id: FLIGHT_SEASON,
    chapter_id: mission.district,
    level_id: mission.id,
    completed_at: completedAt ?? now,
    stars_earned: bolts.length,
    bolts_found: bolts,
    attempts: (career.attempts[mission.id] ?? 0) + 1,
    best_time_ms: Math.round(Math.min(career.best[mission.id] ?? Infinity, timeMs)),
  }
}

export function pagesRow(career: Career, found: readonly number[], now: string): Omit<StoryProgressUpsert, 'profile_id'> {
  const all = [...new Set([...career.pages, ...found])].sort((a, b) => a - b)
  return {
    season_id: FLIGHT_SEASON,
    chapter_id: 'pages',
    level_id: PAGES_LEVEL,
    completed_at: all.length >= PAGES.length ? now : null,
    stars_earned: 0,
    bolts_found: all,
    attempts: 1,
    best_time_ms: null,
  }
}

const RANKS: ReadonlyArray<[number, string]> = [
  [0, 'Leerling-vlieger'],
  [4, 'Dakspringer'],
  [10, 'Straatscheerder'],
  [18, 'Wolkenduiker'],
  [28, 'Stadsredder'],
  [40, 'Bliksemheld'],
  [54, 'Stormtemmer'],
  [70, 'Superheld'],
  [90, 'Legende van Bliksemstad'],
]

export interface Rank {
  name: string
  from: number
  next: number | null
  nextName: string | null
}

export function rankFor(total: number): Rank {
  let i = 0
  while (i + 1 < RANKS.length && total >= RANKS[i + 1][0]) i += 1
  return { name: RANKS[i][1], from: RANKS[i][0], next: RANKS[i + 1]?.[0] ?? null, nextName: RANKS[i + 1]?.[1] ?? null }
}

export interface DailyFlight {
  mission: MissionDef
  label: string
}

const TWISTS: ReadonlyArray<{ label: string; hour: number; weather: Weather }> = [
  { label: 'bij nacht', hour: 22, weather: 'helder' },
  { label: 'in de storm', hour: 16, weather: 'storm' },
  { label: 'bij zonsondergang', hour: 19.6, weather: 'helder' },
  { label: 'in de vroege ochtend', hour: 6.8, weather: 'helder' },
  { label: 'onder de wolken', hour: 14, weather: 'bewolkt' },
]

/** Same mission all day; a known flight in different weather. */
export function dailyFlight(career: Career, dateIso: string, profileId: string): DailyFlight {
  const known = MISSIONS.filter((m) => career.done.has(m.id))
  const pool = known.length ? known : [nextMission(career)]
  const h = hashString(`${dateIso}:${profileId}`)
  const base = pool[h % pool.length]
  const twist = TWISTS[Math.floor(h / 97) % TWISTS.length]
  return { mission: { ...base, hour: twist.hour, weather: twist.weather }, label: twist.label }
}

export interface PowerInfo {
  id: 'boots' | 'shield' | 'magnet' | 'extraHeart' | 'super'
  name: string
  effect: string
  /** Eating moment that switches it on. */
  meal: 'breakfast' | 'lunch' | 'dinner' | 'snack' | null
  source: string
  on: boolean
  count?: number
}

/** The diary gives today's flight extras. Without them every mission stays winnable. */
export function flightPowers(a: HeroAbilities): PowerInfo[] {
  return [
    { id: 'boots', name: 'Turbolaarzen', effect: 'Je boost laadt sneller', meal: 'breakfast', source: 'Ontbijt', on: a.boots },
    { id: 'shield', name: 'Bliksemschild', effect: 'Vangt een botsing op', meal: 'lunch', source: 'Lunch', on: a.shield },
    { id: 'magnet', name: 'Magneet', effect: 'Trekt vonken naar je toe', meal: 'dinner', source: 'Avondeten', on: a.magnet },
    { id: 'extraHeart', name: 'Extra hart', effect: 'Vier harten in plaats van drie', meal: 'snack', source: 'Tussendoortje', on: a.extraHeart },
    { id: 'super', name: 'Superkracht', effect: 'Een enorme bliksemklap', meal: null, source: 'Superdrankje', on: true, count: a.superCharges },
  ]
}

/** Badge earned with this flight, if any. */
export function flightBadges(before: Career, mission: MissionDef, stars: readonly boolean[], tricks: number): string[] {
  const out: string[] = []
  if (before.done.size === 0) out.push('flight_first')
  if (mission.kind === 'baas' && stars[0]) out.push(mission.id === 's2-30' ? 'flight_city' : 'flight_boss')
  const total = before.total + [1, 2, 3].filter((n) => stars[n - 1] && !boltsOf(before, mission.id)[n - 1]).length
  if (total >= 45) out.push('flight_bolts_45')
  if (total >= MAX_BOLTS) out.push('flight_bolts_90')
  if (tricks >= 5) out.push('flight_stunt')
  return out
}
