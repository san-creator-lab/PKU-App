import type { Profile } from './backend/types'
import { MAX_SHIELDS, MAX_TOKENS, parseGear, pruneDailyLog, type DayLogMeta, type Gear, type GearSlot } from './economy'
import { levelForXp } from './gamification'
import type { TeamMeal } from './teamMeals'

/**
 * One profile, several devices. A parent logs dinner on a phone without
 * internet while the child plays on the tablet: both change the stars, the
 * drinks and the gear of the same hero. Every write therefore travels as what
 * it changed since the row it was based on, and is applied to the row as it is
 * now. Nobody's stars or drinks get lost, whoever comes last.
 */
export interface Since {
  /** Unique per write, so one that was stored but never answered is not added twice. */
  op: string
  /** The profile this device had in front of it when it made the change. */
  base: Profile
}

/** Remembered writes per profile; a retry comes long before this many others. */
const WRITES_MAX = 40
/** Older checked logs are out of the review window anyway. */
const CHECKED_MAX = 80
const COUNTERS = ['xp', 'coins', 'game_tokens', 'streak_shields'] as const
const CEILING: Partial<Record<(typeof COUNTERS)[number], number>> = { game_tokens: MAX_TOKENS, streak_shields: MAX_SHIELDS }

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** What this write added on top of what is there, never below zero. */
const add = (base: number, mine: number, theirs: number, max = Infinity) =>
  Math.max(0, Math.min(Math.max(max, theirs), theirs + mine - base))

/** Taken from this write when it changed, otherwise as it is now. */
const pick = <T>(base: T, mine: T, theirs: T): T => (same(base, mine) ? theirs : mine)

/** Set with additions and removals of this write on top of what is there. */
function mergeSet(base: readonly string[], mine: readonly string[], theirs: readonly string[]): string[] {
  const kept = theirs.filter((x) => mine.includes(x) || !base.includes(x))
  return [...kept, ...mine.filter((x) => !base.includes(x) && !kept.includes(x))]
}

/** Per key: this write when it changed that key, otherwise as it is now. */
function mergeKeys<T>(base: Record<string, T>, mine: Record<string, T>, theirs: Record<string, T>): Record<string, T> {
  const out = { ...theirs }
  for (const key of new Set([...Object.keys(base), ...Object.keys(mine)])) {
    if (same(base[key], mine[key])) continue
    if (mine[key] === undefined) delete out[key]
    else out[key] = mine[key]
  }
  return out
}

function mergeDailyLog(base: Gear['dailyLog'], mine: Gear['dailyLog'], theirs: Gear['dailyLog']): Gear['dailyLog'] {
  const out: Gear['dailyLog'] = { ...theirs }
  for (const [day, meta] of Object.entries(mine)) {
    const was: DayLogMeta = base[day] ?? {}
    const now: DayLogMeta = theirs[day] ?? {}
    if (same(was, meta)) continue
    out[day] = {
      potions: meta.potions === undefined && now.potions === undefined ? undefined : add(was.potions ?? 0, meta.potions ?? 0, now.potions ?? 0),
      approved: pick(was.approved, meta.approved, now.approved),
    }
  }
  return pruneDailyLog(out)
}

function mergeMeals(base: TeamMeal[], mine: TeamMeal[], theirs: TeamMeal[]): TeamMeal[] {
  const book = (list: TeamMeal[]) => Object.fromEntries(list.map((m) => [m.name.toLowerCase(), m]))
  return Object.values(mergeKeys(book(base), book(mine), book(theirs))).sort((a, b) => (a.at < b.at ? 1 : -1))
}

function mergePlan(base: Gear['plan'] = {}, mine: Gear['plan'] = {}, theirs: Gear['plan'] = {}): Gear['plan'] {
  const out = { ...theirs }
  for (const day of new Set([...Object.keys(base), ...Object.keys(mine)])) {
    // A day that is over drops off by itself; that is not a change of plans.
    if (!mine[day]) continue
    out[day] = mergeKeys(base[day] ?? {}, mine[day], theirs[day] ?? {}) as (typeof out)[string]
  }
  return out
}

/**
 * All three are read as of today, so a write that waited overnight still lands
 * its drinks on the day they were taken (`parseGear` moves them to `dailyLog`).
 */
export function mergeGear(base: Gear, mine: Gear, theirs: Gear): Gear {
  const [b, m, t] = [base.daily, mine.daily, theirs.daily]
  const potionsTaken = add(b.potionsTaken, m.potionsTaken, t.potionsTaken)
  const dailyLog = mergeDailyLog(base.dailyLog, mine.dailyLog, theirs.dailyLog)
  if (potionsTaken !== t.potionsTaken) dailyLog[t.date] = { ...dailyLog[t.date], potions: potionsTaken }
  const best = (key: 'hiscore' | 'jumpHiscore') => Math.max(mine.stats[key], theirs.stats[key])
  const sum = (key: 'coinsEarned' | 'allDailiesCount' | 'potionsTotal') => add(base.stats[key], mine.stats[key], theirs.stats[key])
  const checked = mergeSet(base.checked ?? [], mine.checked ?? [], theirs.checked ?? []).slice(-CHECKED_MAX)
  const moved = mergeSet(base.moved ?? [], mine.moved ?? [], theirs.moved ?? [])
  return {
    ...theirs,
    owned: mergeSet(base.owned, mine.owned, theirs.owned),
    equipped: mergeKeys(base.equipped, mine.equipped, theirs.equipped) as Partial<Record<GearSlot, string>>,
    potionTarget: pick(base.potionTarget, mine.potionTarget, theirs.potionTarget),
    dailyPlayLimitMinutes: pick(base.dailyPlayLimitMinutes, mine.dailyPlayLimitMinutes, theirs.dailyPlayLimitMinutes),
    daily: {
      date: t.date,
      claimed: mergeSet(b.claimed, m.claimed, t.claimed),
      chestOpened: m.chestOpened || t.chestOpened,
      crystalOpened: m.crystalOpened || t.crystalOpened,
      stampBonusClaimed: m.stampBonusClaimed || t.stampBonusClaimed,
      gamesPlayed: add(b.gamesPlayed, m.gamesPlayed, t.gamesPlayed),
      potionsTaken,
      playSecondsToday: add(b.playSecondsToday, m.playSecondsToday, t.playSecondsToday),
    },
    dailyLog,
    stats: {
      coinsEarned: sum('coinsEarned'),
      allDailiesCount: sum('allDailiesCount'),
      potionsTotal: sum('potionsTotal'),
      hiscore: best('hiscore'),
      jumpHiscore: best('jumpHiscore'),
    },
    ...(mine.plan || theirs.plan ? { plan: mergePlan(base.plan, mine.plan, theirs.plan) } : {}),
    ...(checked.length > 0 ? { checked } : {}),
    ...(mine.meals || theirs.meals ? { meals: mergeMeals(base.meals ?? [], mine.meals ?? [], theirs.meals ?? []) } : {}),
    ...(moved.length > 0 ? { moved } : {}),
  }
}

/**
 * `patch`, made by a device that had `since.base` in front of it, as it has to
 * be stored on `theirs`. Null when there is nothing left to store: this write
 * is already in there, or another device closed the same days first.
 */
export function rebase(theirs: Profile, patch: Partial<Profile>, since: Since): Partial<Profile> | null {
  const { base, op } = since
  const now = parseGear(theirs)
  if (now.writes?.includes(op)) return null
  // Closing past days (and the weekly shield) pays out once, whichever device wakes up first.
  if (patch.streak_last_date !== undefined) {
    const done = (key: 'streak_last_date' | 'shields_refilled_on') => (theirs[key] ?? '') >= (patch[key] ?? '')
    if (patch.streak_last_date !== base.streak_last_date ? done('streak_last_date') : done('shields_refilled_on')) return null
  }

  const next: Partial<Profile> = { ...patch }
  for (const key of COUNTERS) {
    if (patch[key] !== undefined) next[key] = add(base[key] ?? 0, patch[key], theirs[key] ?? 0, CEILING[key])
  }
  if (next.xp !== undefined) next.avatar_level = levelForXp(next.xp)
  if (patch.streak_best !== undefined) next.streak_best = Math.max(patch.streak_best, theirs.streak_best)
  // A repaired streak never lowers what another device already counted.
  if (patch.streak_current !== undefined && !patch.streak_last_date) {
    next.streak_current = Math.max(patch.streak_current, theirs.streak_current)
  }
  if (patch.gear !== undefined || COUNTERS.some((key) => patch[key] !== undefined)) {
    const gear = patch.gear === undefined ? now : mergeGear(parseGear(base), parseGear({ ...base, gear: patch.gear }), now)
    next.gear = { ...gear, writes: [...(now.writes ?? []), op].slice(-WRITES_MAX) } as unknown as Profile['gear']
  }
  return next
}
