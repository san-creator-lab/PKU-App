import { openDB, type IDBPDatabase } from 'idb'
import type { Backend, Badge, CustomFood, Family, FoodEntry, ImportedEntry, Profile, StoryProgress } from './backend/types'
import { parseGear } from './economy'

/**
 * The diary this device kept before the family shared a database. It lives in
 * the storage of `LocalBackend` and stays there; this only reads it, so it can
 * be brought along to the shared family and nothing is lost when that fails.
 */
export interface DeviceDiary {
  /** Id of the family on this device; remembered on the hero once it is in. */
  id: string
  hero: Profile
  profiles: Profile[]
  entries: FoodEntry[]
  foods: CustomFood[]
  badges: Badge[]
  story: StoryProgress[]
}

const DEMO = ['held@demo.nl', 'ouder@demo.nl']
/** The example logs are written right when the example family is made. */
const DEMO_SETUP_MS = 60_000
const LATER_KEY = 'hero-fuel-diary-later'
const ROWS_PER_CALL = 300

/** Opens the storage of the device diary, or null when this device never had one. */
async function openDevice(): Promise<IDBPDatabase | null> {
  let fresh = false
  try {
    return await openDB('hero-fuel-local', undefined, {
      upgrade(_db, _old, _new, tx) {
        fresh = true
        tx.done.catch(() => undefined)
        tx.abort() // leave no empty database behind
      },
    })
  } catch (err) {
    if (fresh) return null
    throw err
  }
}

/**
 * Every family on this device with something in it, the fullest first. Of the
 * example family only what was logged after it was set up counts: somebody may
 * have tried the example and simply carried on in it.
 */
export async function readDeviceDiaries(): Promise<DeviceDiary[]> {
  let db: IDBPDatabase | null = null
  try {
    db = await openDevice()
    if (!db) return []
    const has = db.objectStoreNames
    const all = async <T>(store: string): Promise<T[]> => (has.contains(store) ? ((await db!.getAll(store)) as T[]) : [])
    const [users, families, profiles, entries, foods, badges, story] = await Promise.all([
      all<{ id: string; email: string }>('users'),
      all<Family>('families'),
      all<Profile>('profiles'),
      all<FoodEntry>('entries'),
      all<CustomFood>('custom_foods'),
      all<Badge>('badges'),
      all<StoryProgress>('story_progress'),
    ])
    const demo = new Set(users.filter((u) => DEMO.includes(u.email.toLowerCase())).map((u) => u.id))
    return families
      .flatMap(({ id, created_at }): DeviceDiary[] => {
        const team = profiles.filter((p) => p.family_id === id)
        const hero = team.find((p) => p.role === 'hero') ?? team[0]
        if (!hero) return []
        const example = team.some((p) => demo.has(p.id))
        const madeUntil = Date.parse(created_at) + DEMO_SETUP_MS
        const mine = entries
          .filter((e) => e.family_id === id && !(example && Date.parse(e.created_at) <= madeUntil))
          .sort((a, b) => (a.date < b.date ? -1 : 1))
        if (mine.length === 0 && (example || !hero.xp)) return []
        return [
          {
            id,
            hero,
            profiles: team,
            entries: mine,
            foods: foods.filter((f) => f.family_id === id),
            badges: badges.filter((b) => b.profile_id === hero.id),
            story: story.filter((s) => s.profile_id === hero.id),
          },
        ]
      })
      .sort((a, b) => b.entries.length - a.entries.length)
  } catch {
    return [] // blocked storage: nothing to bring along
  } finally {
    db?.close()
  }
}

/** The first diary on this device that is not in this family yet. */
export function diaryToMove(diaries: readonly DeviceDiary[], profiles: readonly Profile[]): DeviceDiary | null {
  const hero = profiles.find((p) => p.role === 'hero')
  if (!hero) return null
  const moved = parseGear(hero).moved ?? []
  return diaries.find((d) => !moved.includes(d.id)) ?? null
}

const laterIds = (): string[] => {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(LATER_KEY) ?? '[]')
    return Array.isArray(ids) ? ids.map(String) : []
  } catch {
    return []
  }
}
export const isForLater = (id: string): boolean => laterIds().includes(id)
export const keepForLater = (id: string): void => localStorage.setItem(LATER_KEY, JSON.stringify([...new Set([...laterIds(), id])]))

async function sharedPhoto(backend: Backend, familyId: string, url: string | null): Promise<string | null> {
  if (!url?.startsWith('data:')) return url
  try {
    return await backend.uploadLabelPhoto(familyId, await (await fetch(url)).blob())
  } catch {
    return null // the log matters more than its photo
  }
}

/**
 * Adds the device diary to the shared family: logs with who and when, own
 * products, cards, comic levels, and what the hero had earned. Everything is
 * added to what the family has by now. A second try picks up where the first
 * one stopped; the hero's `moved` list goes last and closes it.
 */
export async function moveDiary(backend: Backend, diary: DeviceDiary, me: Profile): Promise<void> {
  const familyId = me.family_id
  const team = await backend.listFamilyProfiles()
  const hero = team.find((p) => p.role === 'hero')
  if (!familyId || !hero) throw new Error('no_hero')
  if (parseGear(hero).moved?.includes(diary.id)) return

  const roleOf = new Map(diary.profiles.map((p) => [p.id, p.role]))
  for (let i = 0; i < diary.entries.length; i += ROWS_PER_CALL) {
    const rows: ImportedEntry[] = []
    for (const e of diary.entries.slice(i, i + ROWS_PER_CALL)) {
      rows.push({
        id: e.id,
        by: (e.logged_by && roleOf.get(e.logged_by)) || 'sidekick',
        food_name: e.food_name,
        protein_grams: Number(e.protein_grams),
        meal_type: e.meal_type,
        source: e.source,
        photo_url: await sharedPhoto(backend, familyId, e.photo_url),
        date: e.date,
        created_at: e.created_at,
      })
    }
    // Never say "Alles is over!" while a log stayed behind.
    if ((await backend.importEntries(rows)) < rows.length) throw new Error('logs_missing')
  }

  const known = new Set((await backend.listCustomFoods()).map((f) => f.name.toLowerCase()))
  for (const f of diary.foods) {
    if (known.has(f.name.toLowerCase())) continue
    known.add(f.name.toLowerCase())
    await backend.addCustomFood({
      name: f.name,
      protein_per_100g: Number(f.protein_per_100g),
      protein_per_serving: Number(f.protein_per_serving),
      serving_description: f.serving_description,
      category: f.category,
      emoji: f.emoji,
      is_favorite: f.is_favorite,
    })
  }

  for (const b of diary.badges) await backend.awardBadge(hero.id, b.badge_type, b.earned_at)

  const played = await backend.listStoryProgress()
  for (const s of diary.story) {
    const now = played.find(
      (p) => p.profile_id === hero.id && p.season_id === s.season_id && p.chapter_id === s.chapter_id && p.level_id === s.level_id,
    )
    const times = [s.best_time_ms, now?.best_time_ms].filter((t): t is number => typeof t === 'number')
    await backend.upsertStoryProgress({
      profile_id: hero.id,
      season_id: s.season_id,
      chapter_id: s.chapter_id,
      level_id: s.level_id,
      completed_at: now?.completed_at ?? s.completed_at,
      stars_earned: Math.max(s.stars_earned, now?.stars_earned ?? 0),
      bolts_found: [...new Set([...s.bolts_found, ...(now?.bolts_found ?? [])])].sort((a, b) => a - b),
      attempts: Math.max(s.attempts, now?.attempts ?? 0),
      best_time_ms: times.length > 0 ? Math.min(...times) : null,
    })
  }

  // Laid-out and named meals of the parents: readable for everyone, whoever keeps them.
  for (const p of diary.profiles) {
    if (p.id === diary.hero.id) continue
    const { plan, meals, checked } = parseGear(p)
    if (!plan && !meals && !checked) continue
    const gear = { ...parseGear({ ...me, gear: {} }), ...(plan && { plan }), ...(meals && { meals }), ...(checked && { checked }) }
    await backend.updateProfile(me.id, { gear: gear as unknown as Profile['gear'] }, { op: `meals:${p.id}`, base: { ...me, gear: {} } })
  }

  await backend.updateProfile(hero.id, ...earned(diary, hero))
}

/** What the hero had on this device, as a change from a hero that just started. */
export function earned(diary: DeviceDiary, hero: Profile): [Partial<Profile>, { op: string; base: Profile }] {
  const old = diary.hero
  const base: Profile = { ...hero, xp: 0, coins: 0, gear: {} }
  const gear = { ...parseGear(old), moved: [diary.id] }
  delete gear.plan
  delete gear.writes
  const patch: Partial<Profile> = {
    xp: old.xp,
    coins: old.coins,
    streak_best: Math.max(old.streak_best, hero.streak_best),
    gear: gear as unknown as Profile['gear'],
  }
  // The budget the parents had set, unless they already set one here.
  if (Number(hero.daily_protein_limit) === 8) patch.daily_protein_limit = old.daily_protein_limit
  // The streak goes on where it was, unless this family already counted further.
  if (old.streak_last_date && (hero.streak_last_date ?? '') < old.streak_last_date) {
    patch.streak_current = old.streak_current
    patch.streak_last_date = old.streak_last_date
    patch.shields_refilled_on = old.shields_refilled_on
    patch.streak_shields = old.streak_shields
  }
  return [patch, { op: `diary:${diary.id}`, base }]
}
