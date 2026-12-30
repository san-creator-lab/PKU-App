import { create } from 'zustand'
import { backend } from '@/lib/backend'
import type {
  Badge,
  CustomFood,
  Family,
  FamilyDataEvent,
  Food,
  FoodEntry,
  MealType,
  NewCustomFood,
  NewFoodEntry,
  Profile,
  SessionInfo,
  SignUpInput,
  StoryProgress,
  StoryProgressUpsert,
  WeeklyChallenge,
} from '@/lib/backend'
import { addDays, todayISO, weekStartISO } from '@/lib/dates'
import { DEMO_DAYS, DEMO_MEALS, DEMO_PLAN, demoItems } from '@/lib/data/demoDiary'
import { writePlan } from '@/lib/dayPlan'
import {
  coinsForScore,
  COINS,
  MAX_SHIELDS,
  MAX_TOKENS,
  parseGear,
  PLATE_EXTRAS,
  pruneDailyLog,
  randomUnownedItem,
  shopItem,
  type Gear,
  type GearSlot,
  type ShopItem,
} from '@/lib/economy'
import { isFruit } from '@/lib/foodKind'
import {
  badgeDef,
  challengeDef,
  challengeForWeek,
  computeStreakEvaluation,
  isDayComplete,
  levelForXp,
  repairedStreak,
  streakBadgeType,
  XP,
  type BadgeDef,
} from '@/lib/gamification'
import { getLang, MEAL_ORDER, setLang, type Lang } from '@/lib/i18n'
import { missionStates } from '@/lib/missions'
import { keepGrant, rollCrit, takeGrant, type Grant } from '@/lib/logGrants'
import { enqueue, flush, isNetworkError, pendingCount, write } from '@/lib/outbox'
import { asPlateFood, byTime, perPlate, plateKey, toNewEntries, type PlateItem } from '@/lib/plate'
import { ProfileSync } from '@/lib/profileSync'
import { useParentPlate, usePlate } from '@/hooks/usePlate'
import { SCAN_MEMORY_KEY } from '@/lib/scanMemory'
import { sfx } from '@/lib/sfx'
import { writeMeal, type TeamMeal } from '@/lib/teamMeals'
import { adoptFlights } from '@/lib/flightAlbum'
import { diaryToMove, isForLater, keepForLater, moveDiary, readDeviceDiaries, type DeviceDiary } from '@/lib/deviceDiary'
import type { Since } from '@/lib/profileMerge'
import { clearSnapshot, readSnapshot, saveSnapshot } from '@/lib/snapshot'

const ENTRY_WINDOW_DAYS = 60
const MAX_CATCHUP_DAYS = 30

/** `waiting`: signed in, but the family cannot be reached and there is no copy on this device. */
export type BootStatus = 'booting' | 'waiting' | 'signedOut' | 'needsFamily' | 'ready'
export type Celebration = 'confetti' | 'levelup' | null

/** What was really granted, as data; the celebration screen writes the words. */
export interface RewardBurst {
  id: string
  kind: 'meal' | 'potion' | 'diary'
  meal: MealType | null
  /** Superdrankjes today, for the potion celebration. */
  potions?: { taken: number; target: number }
  xp: number
  coins: number
  tokens: number
  combo: number
  isCrit: boolean
  isSoloHero: boolean
  newStamp?: MealType | null
  autoClaimedMissions?: string[]
  /** The plate that was logged, to take it back when it was a mistake. */
  plate?: { key: string; count: number }
}

export interface GameToast {
  id: string
  icon: 'bolt' | 'crystal'
  title: string
  subtitle: string
  tone: 'gold' | 'electric' | 'green'
  actionLabel?: string
  missionId?: string
  /** What the button does when it is not a mission, such as undo. */
  action?: () => void
}

export interface CrystalReward {
  rarity: 'zeldzaam' | 'episch' | 'legendarisch'
  coins: number
  xp: number
  tokens: number
  item: ShopItem | null
}

/** Opened crystal or bonus chest, shown first in the one-dialog queue. */
export interface Loot {
  kind: 'crystal' | 'chest'
  rarity?: CrystalReward['rarity']
  coins: number
  xp: number
  tokens: number
  item: ShopItem | null
}

export interface FlightClose {
  rows: Array<Omit<StoryProgressUpsert, 'profile_id'>>
  coins: number
  xp: number
  badges: string[]
  playSeconds: number
  /** Marks a once-a-day bonus as taken. */
  claim?: string
}

interface AppState {
  bootStatus: BootStatus
  session: SessionInfo | null
  myProfile: Profile | null
  familyProfiles: Profile[]
  family: Family | null
  entries: FoodEntry[]
  foods: Food[]
  customFoods: CustomFood[]
  badges: Badge[]
  challenge: WeeklyChallenge | null
  storyProgress: StoryProgress[]
  online: boolean
  outboxPending: number
  lang: Lang
  largeText: boolean

  // ephemeral UI celebration queue (centralized: max 1 modal at a time)
  badgeQueue: BadgeDef[]
  celebration: Celebration
  levelUpPending: boolean
  loot: Loot | null
  rewardBurst: RewardBurst | null
  toasts: GameToast[]
  dismissRewardBurst(): void
  dismissLevelUp(): void
  dismissLoot(): void
  pushToast(toast: Omit<GameToast, 'id'>): void
  dismissToast(id: string): void
  /** Set right after createFamily() so onboarding can show the code screen. */
  freshFamilyCode: string | null
  clearFreshFamilyCode(): void

  // -- diary this device kept before the family shared one ----------------
  deviceDiaries: DeviceDiary[]
  /** Shows the screen that offers to bring it along. */
  askDiary: boolean
  bringDiary(): Promise<void>
  openDiary(): void
  leaveDiary(): void

  boot(): Promise<void>
  signUp(input: SignUpInput): Promise<void>
  signIn(email: string, password: string): Promise<void>
  /** Tries again to open the family of whoever is signed in. */
  retryStart(): Promise<void>
  signOut(): Promise<void>
  createFamily(): Promise<string>
  joinFamily(code: string): Promise<void>
  /** Opens the team for new devices again, with a fresh code. */
  renewFamilyCode(): Promise<void>

  addEntry(input: {
    food_name: string
    protein_grams: number
    meal_type: MealType
    source: NewFoodEntry['source']
    photo_url?: string | null
    date?: string
  }): Promise<void>
  /**
   * Logs of any period, also older than the window in memory. `live: false`
   * means the server could not be reached and this is what the device has.
   */
  loadEntries(from: string, to: string): Promise<{ entries: FoodEntry[]; live: boolean }>
  /** Logs everything on a plate in one go, with one celebration. */
  /** Answers with the key of the plate, to take it back as a whole. */
  logPlate(input: { items: readonly PlateItem[]; meal: MealType; date?: string }): Promise<string | null>
  updateEntry(id: string, patch: Partial<FoodEntry>): Promise<void>
  /** Takes logs away. When a whole plate goes, so does what it earned on this device. */
  removeEntries(ids: readonly string[]): Promise<void>
  /** Puts logs back that were just taken away. */
  restoreEntries(rows: readonly FoodEntry[]): Promise<void>
  /** Lays out a meal for later; no items takes it off the table. */
  planMeal(date: string, meal: MealType, items: readonly PlateItem[]): Promise<void>
  /** Several moments of one day at once. */
  planDay(date: string, meals: Partial<Record<MealType, readonly PlateItem[]>>): Promise<void>
  /** Saves a meal under a name; without items it is removed. */
  saveTeamMeal(name: string, items: readonly PlateItem[]): Promise<void>
  /** A parent looked at these logs and they are right. */
  markChecked(ids: readonly string[]): Promise<void>

  addCustomFood(input: NewCustomFood): Promise<CustomFood>
  updateCustomFood(id: string, patch: Partial<CustomFood>): Promise<void>
  deleteCustomFood(id: string): Promise<void>

  updateProfile(id: string, patch: Partial<Profile>): Promise<void>
  setLanguage(lang: Lang): Promise<void>
  setLargeText(on: boolean): void

  /** Every card in the queue has been shown. */
  clearBadges(): void
  clearCelebration(): void
  refreshOutbox(): Promise<void>
  /** Re-fetch all family data (pull-to-refresh). */
  refresh(): Promise<void>

  // -- hero economy (coins / tokens / gear / missions / arcade) ----------
  claimMission(missionId: string): Promise<void>
  /** Opens the daily bonus chest; null when not available. */
  openChest(): Promise<{ coins: number; item: ShopItem | null } | null>
  /** Cracks open the daily energy crystal (unlocked after 1st log today). */
  openDailyCrystal(): Promise<CrystalReward | null>
  /** Claims the 4-meal full diary stamp card bonus (+25 coins). */
  claimStampBonus(): Promise<boolean>
  buyItem(itemId: string): Promise<boolean>
  /** Wear an owned item; null takes off a cape, pet or aura. */
  equipItem(slot: GearSlot, itemId: string | null): Promise<void>
  buyShield(): Promise<boolean>
  /** Spends a game token; false when the hero has none. */
  startGame(): Promise<boolean>
  /** Awards coins/XP for a finished run; returns the coins earned. */
  finishGame(score: number): Promise<number>
  /** Awards coins/XP for a finished Astro Sprong run; returns coins earned. */
  finishJumpGame(score: number): Promise<number>

  // -- stripgame story progression & daily play limit (M1+) ---------------
  saveStoryProgress(input: Omit<StoryProgressUpsert, 'profile_id'>): Promise<StoryProgress | null>
  rewardStripLevel(stars: number, xp: number, chapterBadgeId?: string): Promise<void>
  recordStripPlaySeconds(seconds: number): Promise<void>
  /** Closes one flight: progress rows, rewards and play time in a single step. Works offline. */
  finishFlight(input: FlightClose): Promise<void>
  setDailyPlayLimitMinutes(minutes: number): Promise<void>

  // -- PKU amino acid mixture ("Superdrankje") & parent day sign-off ------
  drinkPotion(): Promise<void>
  undoPotion(): Promise<void>
  setPotionTarget(target: number): Promise<void>
  /** Parent sign-off in HQ so a day counts for the child's Logstreak (e.g. vacation). */
  toggleParentDayApproval(date?: string): Promise<void>

  // -- instant local demo -------------------------------------------------
  startDemoMode(role?: 'hero' | 'sidekick'): Promise<void>
  switchDemoRole(): Promise<void>
}

const asksForDiary = (diaries: readonly DeviceDiary[], profiles: readonly Profile[]): boolean => {
  const diary = diaryToMove(diaries, profiles)
  return diary !== null && !isForLater(diary.id)
}

/** The old diary of a parent's phone has to wait for the child: it goes to their hero. */
const heroArrives = (before: readonly Profile[], after: readonly Profile[]): boolean =>
  after.some((p) => p.role === 'hero') && !before.some((p) => p.role === 'hero')

const sameStoryRow = (a: StoryProgressUpsert | StoryProgress, b: StoryProgressUpsert | StoryProgress): boolean =>
  a.profile_id === b.profile_id && a.season_id === b.season_id && a.chapter_id === b.chapter_id && a.level_id === b.level_id

/** Replace by level, not by id: an offline row gets its real id after syncing. */
const mergeStoryRow = (rows: StoryProgress[], row: StoryProgress): StoryProgress[] =>
  rows.some((r) => sameStoryRow(r, row)) ? rows.map((r) => (sameStoryRow(r, row) ? row : r)) : [...rows, row]

let unsubscribeRealtime: (() => void) | null = null
/** The family that line is open for. */
let liveFamily: string | null = null

/** The profile that carries XP/streak/limit: the family hero, else viewer. */
export function heroProfileOf(state: {
  familyProfiles: Profile[]
  myProfile: Profile | null
}): Profile | null {
  return state.familyProfiles.find((p) => p.role === 'hero') ?? state.myProfile
}

/** What the app needs to open without internet (hosted backend only). */
const SNAPSHOT_KEYS = [
  'myProfile',
  'familyProfiles',
  'family',
  'entries',
  'foods',
  'customFoods',
  'badges',
  'challenge',
  'storyProgress',
] as const
type SnapshotState = Pick<AppState, (typeof SNAPSHOT_KEYS)[number]>

const profileSync = new ProfileSync()
/** Slow server: celebrate after this long, the log is already safe on this device. */
const SEND_PATIENCE_MS = 900
const CRIT_CHANCE = 0.28
const NEWS_MS = 60 * 60_000
/** Checked logs to remember; older ones are out of the review window anyway. */
const CHECKED_MAX = 80
/** Logs that are on screen but not confirmed yet, and those in the outbox. */
const unsavedEntries = new Set<string>()
const queuedEntries = new Set<string>()
/** Showing the copy of last time: fetch the real rows as soon as possible. */
let fromSnapshot = false
const RETRY_MS = 15_000
/** Slow network: open with the copy after this long, the real rows follow. */
const PATIENCE_MS = 4_000
/** A long period on a slow network: after this long, show what the device has. */
const LOAD_PATIENCE_MS = 12_000
/** What the last removed log had earned, for when it is put back. */
let lastTaken: { key: string; grant: Grant } | null = null
let greeted = false
let refreshing = false
/** Asked while one was under way: its rows may be too old. */
let refreshAgain = false

export const useAppStore = create<AppState>((set, get) => {
  // ---- internal helpers (closure-scoped, not part of the public state) ----

  async function loadFamilyData(profile: Profile): Promise<void> {
    const familyId = profile.family_id!
    const today = todayISO()
    const [family, familyProfiles, entries, foods, customFoods, badges, storyProgress] =
      await Promise.all([
        backend.getFamily(familyId),
        backend.listFamilyProfiles(),
        backend.listEntries(addDays(today, -ENTRY_WINDOW_DAYS), today),
        backend.listFoods(),
        backend.listCustomFoods(),
        backend.listFamilyBadges(),
        backend.listStoryProgress().catch(() => [] as StoryProgress[]),
      ])
    if (!get().session) return // signed out while the rows were on their way
    fromSnapshot = false
    set((s) => {
      // Rows were read a moment ago: anything written since stays on top.
      const profiles = familyProfiles.map(
        (p) => profileSync.incoming(p) ?? s.familyProfiles.find((x) => x.id === p.id) ?? p,
      )
      const unsaved = s.entries.filter(
        (e) =>
          e.client_id !== null &&
          unsavedEntries.has(e.client_id) &&
          !entries.some((x) => x.client_id === e.client_id),
      )
      return {
        myProfile: profiles.find((p) => p.id === profile.id) ?? profile,
        family,
        familyProfiles: profiles,
        entries: unsaved.length > 0 ? [...entries, ...unsaved] : entries,
        foods,
        customFoods,
        badges,
        storyProgress,
        bootStatus: 'ready' as const,
        // Coming in on a device that still has its own diary: bring it along first?
        ...((s.bootStatus !== 'ready' || heroArrives(s.familyProfiles, profiles)) && {
          askDiary: asksForDiary(s.deviceDiaries, profiles),
        }),
      }
    })

    if (liveFamily !== familyId) {
      unsubscribeRealtime?.()
      liveFamily = familyId
      // Read again as soon as the line is open, also after it was broken: what
      // the others logged in between did not come by.
      unsubscribeRealtime = backend.subscribe(familyId, applyRealtimeEvent, () => void get().refresh())
    }

    await ensureWeeklyChallenge()
    await evaluateStreaks()
  }

  /** Friendly greeting when the hero opens the app without a log today. */
  function greetHero(): void {
    if (greeted) return
    greeted = true
    const { myProfile: profile, entries } = get()
    const today = todayISO()
    if (profile?.role === 'hero' && !entries.some((e) => e.date === today)) {
      get().pushToast({
        icon: 'crystal',
        title: `Welkom terug, ${profile.display_name}!`,
        subtitle: 'Zet je 1e eetmoment in je dagboek en kraak het Energie-kristal!',
        tone: 'electric',
      })
    }
  }

  function applyRealtimeEvent(event: FamilyDataEvent) {
    const state = get()
    if (event.table === 'food_entries') {
      const row = event.row
      if (event.type === 'DELETE') {
        set({ entries: state.entries.filter((e) => e.id !== row.id) })
        return
      }
      const withoutDupes = state.entries.filter(
        (e) => e.id !== row.id && (row.client_id === null || e.client_id !== row.client_id),
      )
      set({ entries: [...withoutDupes, row].sort(byTime) })
      void checkChallengeCompletion()
    } else if (event.table === 'profiles') {
      const row = profileSync.incoming(event.row)
      if (!row) return
      const familyProfiles = state.familyProfiles.some((p) => p.id === row.id)
        ? state.familyProfiles.map((p) => (p.id === row.id ? row : p))
        : [...state.familyProfiles, row]
      set({
        familyProfiles,
        myProfile: state.myProfile?.id === row.id ? row : state.myProfile,
        ...(heroArrives(state.familyProfiles, familyProfiles) && { askDiary: asksForDiary(state.deviceDiaries, familyProfiles) }),
      })
    } else if (event.table === 'badges') {
      if (event.type !== 'INSERT') return
      const row = event.row
      if (state.badges.some((b) => b.id === row.id)) return
      set({ badges: [...state.badges, row] })
      const hero = heroProfileOf(state)
      // A card of long ago, brought along from another device, is no news.
      const news = Date.now() - Date.parse(row.earned_at) < NEWS_MS
      if (news && row.profile_id === hero?.id) {
        set((s) => ({ badgeQueue: [...s.badgeQueue, badgeDef(row.badge_type)] }))
      }
    } else if (event.table === 'story_progress') {
      const row = event.row
      set({ storyProgress: mergeStoryRow(state.storyProgress, row) })
    } else {
      const others = state.customFoods.filter((f) => f.id !== event.row.id)
      set({
        customFoods:
          event.type === 'DELETE' ? others : [...others, event.row].sort((a, b) => a.name.localeCompare(b.name)),
      })
    }
  }

  /**
   * One write for any combination of hero rewards: XP (with level-up
   * detection → +coins, celebration, level badges), coins (tracked in
   * gear.stats for the saver badge), game tokens (capped) and a gear
   * mutation. Everything lands on the hero profile in a single
   * safeUpdateProfile, so offline/outbox and realtime stay simple. Returns
   * what was really added (level-up coins included, tokens up to the cap).
   */
  async function applyHeroDelta(delta: {
    xp?: number
    coins?: number
    tokens?: number
    gear?: (gear: Gear) => Gear
    sound?: () => void
  }): Promise<{ xp: number; coins: number; tokens: number }> {
    const state = get()
    const hero = heroProfileOf(state)
    if (!hero) return { xp: 0, coins: 0, tokens: 0 }

    const patch: Partial<Profile> = {}
    let leveledTo: number | null = null
    if (delta.xp) {
      const newXp = hero.xp + delta.xp
      const newLevel = levelForXp(newXp)
      patch.xp = newXp
      patch.avatar_level = newLevel
      if (newLevel > levelForXp(hero.xp)) leveledTo = newLevel
    }

    let coins = delta.coins ?? 0
    if (leveledTo) coins += COINS.LEVEL_UP
    if (coins !== 0) patch.coins = Math.max(0, (hero.coins ?? 0) + coins)
    if (delta.tokens) {
      patch.game_tokens = Math.min(
        MAX_TOKENS,
        Math.max(0, (hero.game_tokens ?? 0) + delta.tokens),
      )
    }

    let earnedTotal: number | null = null
    if (delta.gear || coins > 0) {
      let gear = parseGear(hero)
      if (delta.gear) gear = delta.gear(gear)
      if (coins > 0) {
        gear = {
          ...gear,
          stats: { ...gear.stats, coinsEarned: gear.stats.coinsEarned + coins },
        }
        earnedTotal = gear.stats.coinsEarned
      }
      patch.gear = gear as unknown as Profile['gear']
    }

    await safeUpdateProfile(hero.id, patch)
    delta.sound?.()

    if (leveledTo) {
      set({ celebration: 'confetti', levelUpPending: true })
      sfx.fanfare()
      const levelBadge = [5, 10, 20].includes(leveledTo) ? `level_${leveledTo}` : null
      if (levelBadge) await grantBadge(hero.id, levelBadge)
    }
    if (earnedTotal !== null && earnedTotal >= 500) {
      await grantBadge(hero.id, 'rich_500')
    }
    return {
      xp: delta.xp ?? 0,
      coins,
      tokens: (patch.game_tokens ?? hero.game_tokens ?? 0) - (hero.game_tokens ?? 0),
    }
  }


  /** Cards on their way from the server; two checks at once must not hand out the same one twice. */
  const granting = new Set<string>()

  async function grantBadge(profileId: string, type: string): Promise<void> {
    const ticket = `${profileId}|${type}`
    if (granting.has(ticket) || get().badges.some((b) => b.profile_id === profileId && b.badge_type === type)) return
    granting.add(ticket)
    try {
      const created = await backend.awardBadge(profileId, type)
      if (created) {
        // Realtime can be first with the same news: one card, one moment.
        set((s) =>
          s.badges.some((b) => b.id === created.id)
            ? { celebration: 'confetti' }
            : { badges: [...s.badges, created], badgeQueue: [...s.badgeQueue, badgeDef(type)], celebration: 'confetti' },
        )
      }
    } catch {
      // badge awarding is best-effort; never block the logging flow
    } finally {
      granting.delete(ticket)
    }
  }

  /**
   * Profile update, on screen at once. It waits in the outbox until the server
   * has it, and travels with the row it was based on: another device may have
   * changed the same hero meanwhile, and both changes count.
   */
  async function safeUpdateProfile(id: string, patch: Partial<Profile>): Promise<void> {
    const { familyProfiles, myProfile } = get()
    const base = familyProfiles.find((p) => p.id === id) ?? (myProfile?.id === id ? myProfile : null)
    if (!base) return
    const show = (row: Partial<Profile>) =>
      set((s) => ({
        familyProfiles: s.familyProfiles.map((p) => (p.id === id ? { ...p, ...row } : p)),
        myProfile: s.myProfile?.id === id ? { ...s.myProfile, ...row } : s.myProfile,
      }))
    show(patch)
    const since: Since = { op: crypto.randomUUID(), base }
    const ticket = profileSync.begin(id, patch, since)
    const sending = write(backend, { kind: 'updateProfile', id, patch, since })
      .then(
        ({ sent, answer }) => {
          if (!sent) return profileSync.queue(id, ticket)
          const row = profileSync.settle(id, ticket, answer as Profile | undefined)
          if (row) show(row)
        },
        () => void profileSync.settle(id, ticket),
      )
      .then(() => get().refreshOutbox())
    // Safe on this device already: a slow server never holds up the party.
    await Promise.race([sending, new Promise((resolve) => window.setTimeout(resolve, SEND_PATIENCE_MS))])
    if (get().outboxPending === 0) await get().refreshOutbox()
  }

  /** Shows rows again (or as they were) after the server refused a change. */
  function putBack(rows: readonly FoodEntry[]): void {
    if (rows.length === 0) return
    set((s) => ({
      entries: [...s.entries.filter((e) => !rows.some((r) => r.id === e.id)), ...rows].sort(byTime),
    }))
  }

  /**
   * Waits for the server, but not longer than a child does. The change is
   * already stored on this device, so a slow answer never blocks the screen;
   * a late refusal calls `onRefused`.
   */
  async function settle(sending: Promise<unknown>, onRefused: (err: unknown) => void): Promise<void> {
    let late = false
    const answer = sending.then(
      async () => {
        await get().refreshOutbox()
      },
      async (err) => {
        await get().refreshOutbox()
        if (!late) throw err
        onRefused(err)
        get().pushToast({
          icon: 'bolt',
          title: 'Dat lukte niet',
          subtitle: 'Kijk je dagboek even na',
          tone: 'electric',
        })
      },
    )
    const slow = new Promise<void>((resolve) => window.setTimeout(resolve, SEND_PATIENCE_MS))
    await Promise.race([answer, slow])
    late = true
    answer.catch(() => undefined)
    if (get().outboxPending === 0) await get().refreshOutbox()
  }

  /** Puts new logs on screen and in the outbox. Throws when the server refuses them. */
  async function storeRows(rows: readonly NewFoodEntry[], onLateRefusal: () => void = () => undefined): Promise<void> {
    const me = get().myProfile
    if (!me?.family_id) throw new Error('no_family')
    const at = new Date().toISOString()
    const ids = rows.map((r) => r.client_id)
    const shown: FoodEntry[] = rows.map((r) => ({
      id: r.client_id,
      family_id: me.family_id!,
      logged_by: me.id,
      food_name: r.food_name,
      protein_grams: r.protein_grams,
      meal_type: r.meal_type,
      source: r.source,
      photo_url: r.photo_url ?? null,
      date: r.date,
      client_id: r.client_id,
      created_at: at,
      updated_at: at,
    }))
    for (const id of ids) unsavedEntries.add(id)
    set((s) => ({ entries: [...s.entries, ...shown] }))
    const drop = () => {
      for (const id of ids) unsavedEntries.delete(id)
      set((s) => ({ entries: s.entries.filter((e) => !ids.includes(e.id)) }))
    }
    const sending = write(backend, { kind: 'addEntries', payload: [...rows] }).then(({ sent }) => {
      for (const id of ids) {
        if (sent) unsavedEntries.delete(id)
        else queuedEntries.add(id)
      }
    })
    try {
      await settle(sending, () => {
        drop()
        onLateRefusal()
      })
    } catch (err) {
      drop()
      throw err
    }
  }

  /** Stores logs that belong together and pays out for them once. */
  async function logRows(rows: readonly NewFoodEntry[]): Promise<void> {
    const state = get()
    const me = state.myProfile
    if (!me?.family_id) throw new Error('no_family')
    const today = todayISO()
    const { date, meal_type: meal } = rows[0]
    const key = plateKey({ id: rows[0].client_id, client_id: rows[0].client_id })

    const preHero = heroProfileOf(state)
    const preGear = parseGear(preHero)
    const preTodayEntries = state.entries.filter((e) => e.date === today)
    const hadMealStampBefore = preTodayEntries.some((e) => e.meal_type === meal)
    const missionsNow = (entries: FoodEntry[]) =>
      missionStates(today, { entries, heroId: preHero?.id ?? null, gear: preGear }).filter((m) => m.completed)
    const alreadyDone = new Set(missionsNow(preTodayEntries).map((m) => m.id))
    const isFirstEntry = state.entries.length === 0

    await storeRows(rows, () => void takeBack(key))

    // -- gamification & celebration side effects (hero-centric) --
    const todayEntries = get().entries.filter((e) => e.date === today)
    const todayCount = Math.max(1, perPlate(todayEntries).length)
    const scanned = rows.some((r) => r.source === 'scan')
    const extras = Math.min(PLATE_EXTRAS, rows.length - 1)
    const comboBonus =
      todayCount >= 4 ? COINS.COMBO_4 : todayCount === 3 ? COINS.COMBO_3 : todayCount === 2 ? COINS.COMBO_2 : 0
    const isSoloHero = me.role === 'hero'
    const baseCoins =
      COINS.LOG_BASE + comboBonus + (isSoloHero ? COINS.SOLO_HERO_BONUS : 0) + extras * COINS.PLATE_ITEM
    const baseXp = XP.LOG_MEAL + (scanned ? XP.SCAN_LABEL : 0) + extras * XP.PLATE_ITEM
    const isCrit = date === today && rollCrit(today, CRIT_CHANCE)
    const luck = isCrit ? 2 : 1

    // Auto-claim newly completed daily missions inside the same celebration
    // so logging produces one calm feast moment instead of toast spam.
    const newMissions =
      date === today ? missionsNow(todayEntries).filter((m) => !m.claimed && !alreadyDone.has(m.id)) : []
    const missionIds = newMissions.map((m) => m.id)

    const granted = await applyHeroDelta({
      xp: baseXp * luck + newMissions.length * 10,
      coins: baseCoins * luck + newMissions.length * COINS.MISSION,
      tokens: 1 + extras,
      gear:
        missionIds.length > 0
          ? (g) => ({
              ...g,
              daily: { ...g.daily, claimed: Array.from(new Set([...g.daily.claimed, ...missionIds])) },
            })
          : undefined,
      sound: isCrit ? sfx.jackpot : () => sfx.combo(todayCount),
    })
    if (date === today) keepGrant(today, key, { ...granted, missions: missionIds, crit: isCrit })

    const hero = heroProfileOf(get())
    if (date === today) {
      set({
        celebration: 'confetti',
        rewardBurst: {
          id: key,
          kind: 'meal',
          meal,
          xp: baseXp * luck + newMissions.length * 10,
          coins: baseCoins * luck + newMissions.length * COINS.MISSION,
          // The wallet is capped, so only celebrate turns that really fit.
          tokens: granted.tokens,
          combo: todayCount,
          isCrit,
          isSoloHero,
          newStamp: !hadMealStampBefore ? meal : null,
          autoClaimedMissions: newMissions.map((m) => m.title),
          plate: { key, count: rows.length },
        },
      })

      // Check if all 4 meal types are now stamped today
      if (new Set(todayEntries.map((e) => e.meal_type)).size >= 4 && hero) await grantBadge(hero.id, 'diary_day_4')
    }

    if (hero) {
      if (isFirstEntry) await grantBadge(hero.id, 'first_mission')
      if (isCrit) await grantBadge(hero.id, 'lucky_crit')
      if (me.role === 'sidekick' && hero.id !== me.id) await grantBadge(hero.id, 'sidekick_helper')
      if (scanned && get().entries.filter((e) => e.source === 'scan').length >= 10) {
        await grantBadge(hero.id, 'scanner_pro')
      }
    }
    if (date < today) await repairStreak()
    await checkFruitHero()
    await checkChallengeCompletion()
  }

  /** Takes back (-1) or gives back (1) exactly what one log earned. */
  async function moveGrant(key: string, grant: Grant, way: 1 | -1): Promise<void> {
    const hero = heroProfileOf(get())
    if (!hero) return
    const gear = parseGear(hero)
    // Missions that already opened the chest stay done, with their pay.
    const missions = gear.daily.chestOpened ? [] : grant.missions
    const kept = grant.missions.length - missions.length
    const coins = way * Math.max(0, grant.coins - kept * COINS.MISSION)
    const xp = Math.max(0, hero.xp + way * (grant.xp - kept * 10))
    const claimed = gear.daily.claimed.filter((id) => !missions.includes(id))
    await safeUpdateProfile(hero.id, {
      xp,
      avatar_level: levelForXp(xp),
      coins: Math.max(0, (hero.coins ?? 0) + coins),
      game_tokens: Math.min(MAX_TOKENS, Math.max(0, (hero.game_tokens ?? 0) + way * grant.tokens)),
      gear: {
        ...gear,
        daily: { ...gear.daily, claimed: way === 1 ? [...claimed, ...missions] : claimed },
        stats: { ...gear.stats, coinsEarned: Math.max(0, gear.stats.coinsEarned + coins) },
      } as unknown as Profile['gear'],
    })
    set((s) => ({ rewardBurst: s.rewardBurst?.plate?.key === key ? null : s.rewardBurst, levelUpPending: false }))
  }

  /** A log was a mistake: what it gave goes with it, once. */
  async function takeBack(key: string): Promise<void> {
    const grant = takeGrant(todayISO(), key)
    if (!grant) return
    lastTaken = { key, grant }
    await moveGrant(key, grant, -1)
  }

  /**
   * Close out days since the last evaluation using the fair Logstreak rule:
   * a day is complete when >= 3 meals are logged AND the daily Superdrankje
   * target is met, OR a parent signed off the day in HQ. Protein budget never
   * breaks or blocks the streak.
   */
  async function evaluateStreaks(): Promise<void> {
    const state = get()
    const hero = heroProfileOf(state)
    if (!hero) return
    const today = todayISO()
    const gear = parseGear(hero)

    const result = computeStreakEvaluation({
      entries: state.entries,
      hero,
      gear,
      today,
      maxCatchupDays: MAX_CATCHUP_DAYS,
    })

    if (result.changed) {
      await safeUpdateProfile(hero.id, {
        streak_current: result.streak,
        streak_best: result.best,
        streak_shields: result.shields,
        streak_last_date: result.lastEvaluated,
        shields_refilled_on: result.shieldsRefilledOn,
        xp: hero.xp + result.xpEarned,
        avatar_level: levelForXp(hero.xp + result.xpEarned),
        coins: Math.max(0, (hero.coins ?? 0) + result.coinsEarned),
        gear: {
          ...gear,
          stats: {
            ...gear.stats,
            coinsEarned: gear.stats.coinsEarned + result.coinsEarned,
          },
        } as unknown as Profile['gear'],
      })
      for (const badge of result.milestonesHit) await grantBadge(hero.id, badge)
      await checkPerfectWeek()
    }
  }

  /** A past day was completed late (filled in or signed off): count it after all. */
  async function repairStreak(): Promise<void> {
    const state = get()
    const hero = heroProfileOf(state)
    const today = todayISO()
    // Days that were never evaluated are picked up by evaluateStreaks.
    if (!hero || hero.streak_last_date !== addDays(today, -1)) return
    const streak = repairedStreak({
      entries: state.entries,
      streak: hero.streak_current,
      gear: parseGear(hero),
      today,
    })
    if (streak === null) return
    await safeUpdateProfile(hero.id, {
      streak_current: streak,
      streak_best: Math.max(hero.streak_best, streak),
    })
    for (let n = hero.streak_current + 1; n <= streak; n++) {
      const badge = streakBadgeType(n)
      if (badge) await grantBadge(hero.id, badge)
    }
    await checkPerfectWeek()
  }

  async function checkPerfectWeek(): Promise<void> {
    const state = get()
    const hero = heroProfileOf(state)
    if (!hero) return
    const gear = parseGear(hero)
    // last completed week (Mon..Sun before this week's Monday)
    const lastWeekStart = addDays(weekStartISO(), -7)
    for (let i = 0; i < 7; i++) {
      const day = addDays(lastWeekStart, i)
      const meta = gear.dailyLog[day]
      const complete = isDayComplete({
        entries: state.entries,
        date: day,
        potionsTaken: meta?.potions ?? 0,
        potionTarget: gear.potionTarget,
        parentApproved: Boolean(meta?.approved),
      })
      if (!complete) return
    }
    await grantBadge(hero.id, 'perfect_week')
  }

  async function checkFruitHero(): Promise<void> {
    const state = get()
    const hero = heroProfileOf(state)
    if (!hero) return
    for (let i = 0; i < 5; i++) {
      const day = addDays(todayISO(), -i)
      const hasFruit = state.entries.some((e) => e.date === day && isFruit(e.food_name))
      if (!hasFruit) return
    }
    await grantBadge(hero.id, 'fruit_hero')
  }

  async function ensureWeeklyChallenge(): Promise<void> {
    try {
      const ws = weekStartISO()
      const existing =
        (await backend.getWeeklyChallenge(ws)) ??
        (await backend.upsertWeeklyChallenge(ws, challengeForWeek(ws).type))
      set({ challenge: existing })
    } catch {
      // challenge is decorative; never block boot on it
    }
  }

  async function checkChallengeCompletion(): Promise<void> {
    const state = get()
    const challenge = state.challenge
    if (!challenge || challenge.completed) return
    const def = challengeDef(challenge.challenge_type)
    const hero = state.familyProfiles.find((p) => p.role === 'hero') ?? null
    const weekEntries = state.entries.filter((e) => e.date >= challenge.week_start)
    if (def.progress(weekEntries, hero?.id ?? null) >= def.target) {
      try {
        const completed = await backend.completeWeeklyChallenge(challenge.id)
        set({ challenge: completed, celebration: 'confetti' })
        const target = heroProfileOf(state)
        if (target) await grantBadge(target.id, 'challenge_champion')
      } catch {
        // retried on next entry
      }
    }
  }

  /** Opens the app with the data of last time. False when there is none. */
  async function openSnapshot(): Promise<boolean> {
    if (backend.kind !== 'supabase') return false
    const saved = await readSnapshot<SnapshotState>()
    if (!saved?.state.myProfile) return false
    const lang = (saved.state.myProfile.language as Lang) ?? 'nl'
    setLang(lang)
    fromSnapshot = true
    set({ ...saved.state, session: saved.session, lang, bootStatus: 'ready' })
    await evaluateStreaks()
    greetHero()
    return true
  }

  async function afterSignIn(): Promise<void> {
    const profile = await backend.getMyProfile()
    if (!profile) {
      set({ bootStatus: 'signedOut', session: null })
      return
    }
    set({ myProfile: profile })
    setLang((profile.language as Lang) ?? 'nl')
    set({ lang: (profile.language as Lang) ?? 'nl' })
    if (!profile.family_id) {
      set({ bootStatus: 'needsFamily' })
      return
    }
    await loadFamilyData(profile)
    greetHero()
    // Ask the browser not to clear the sign-in and waiting logs when space runs low.
    if (backend.kind === 'supabase') void navigator.storage?.persist?.().catch(() => undefined)
  }

  let entering = false
  /**
   * Opens the family of whoever is signed in. Only a missing or withdrawn key
   * leads to the sign-in screen; a server or network that fails never does.
   */
  async function enter(): Promise<void> {
    if (entering) return
    entering = true
    try {
      const session = await backend.getSession()
      if (!session) {
        set({ bootStatus: 'signedOut', session: null })
        return
      }
      set({ session })
      await afterSignIn()
    } catch (err) {
      const signedOut = err instanceof Error && err.message === 'not_authenticated'
      if (signedOut || backend.kind !== 'supabase') set({ bootStatus: 'signedOut', session: null })
      else if (get().bootStatus !== 'ready' && !(await openSnapshot())) set({ bootStatus: 'waiting' })
    } finally {
      entering = false
    }
  }

  // ---- public state ----

  return {
    bootStatus: 'booting',
    session: null,
    myProfile: null,
    familyProfiles: [],
    family: null,
    entries: [],
    foods: [],
    customFoods: [],
    badges: [],
    challenge: null,
    storyProgress: [],
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
    outboxPending: 0,
    lang: getLang(),
    largeText: false,
    badgeQueue: [],
    celebration: null,
    levelUpPending: false,
    loot: null,
    rewardBurst: null,
    toasts: [],
    freshFamilyCode: null,
    deviceDiaries: [],
    askDiary: false,

    dismissRewardBurst() {
      set({ rewardBurst: null })
    },

    dismissLevelUp() {
      set({ levelUpPending: false })
    },

    dismissLoot() {
      set({ loot: null })
    },

    pushToast(toast) {
      const id = crypto.randomUUID()
      set((s) => {
        // One undo at a time: two stacked ones hide too much, and only the last matters.
        const others = toast.action ? s.toasts.filter((t) => !t.action) : s.toasts
        return { toasts: [...others.slice(-2), { ...toast, id }] }
      })
    },

    dismissToast(id) {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
    },

    clearFreshFamilyCode() {
      set({ freshFamilyCode: null })
    },

    async boot() {
      const largeText = localStorage.getItem('hero-fuel-large-text') === '1'
      document.documentElement.classList.toggle('text-lg-mode', largeText)
      set({ largeText })

      window.addEventListener('online', () => {
        set({ online: true })
        // Send what waited, and pick up what the others logged meanwhile.
        if (get().bootStatus === 'waiting') void enter()
        else void get().refresh()
      })
      window.addEventListener('offline', () => set({ online: false }))

      // A tablet that slept has missed realtime updates, and maybe midnight.
      let hiddenSince: number | null = null
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') hiddenSince = Date.now()
        else if (hiddenSince !== null && Date.now() - hiddenSince > 60_000) void get().refresh()
      })

      // "Online" says little on hotel wifi: keep trying while something waits.
      window.setInterval(() => {
        if (get().bootStatus === 'waiting') void enter()
        else if (navigator.onLine && (fromSnapshot || get().outboxPending > 0)) void get().refresh()
      }, RETRY_MS)

      await get().refreshOutbox()
      if (backend.kind === 'supabase') set({ deviceDiaries: await readDeviceDiaries() })
      if (!navigator.onLine && (await openSnapshot())) return
      const patience = window.setTimeout(() => {
        if (get().bootStatus !== 'booting') return
        void openSnapshot().then((opened) => {
          if (!opened && get().bootStatus === 'booting') set({ bootStatus: 'waiting' })
        })
      }, PATIENCE_MS)
      if (navigator.onLine) await flush(backend).catch(() => undefined)

      await enter()
      window.clearTimeout(patience)
    },

    retryStart: enter,

    async signUp(input) {
      const session = await backend.signUp(input)
      set({ session })
      await afterSignIn()
    },

    async signIn(email, password) {
      const session = await backend.signIn(email, password)
      set({ session })
      await flush(backend).catch(() => undefined) // logs that waited for this sign-in
      await get().refreshOutbox()
      await afterSignIn()
    },

    async signOut() {
      unsubscribeRealtime?.()
      unsubscribeRealtime = null
      liveFamily = null
      await backend.signOut()
      profileSync.reset()
      set({
        bootStatus: 'signedOut',
        session: null,
        myProfile: null,
        familyProfiles: [],
        family: null,
        entries: [],
        badges: [],
        challenge: null,
        badgeQueue: [],
        loot: null,
        rewardBurst: null,
        levelUpPending: false,
      })
      // The next person on this device starts with a clean plate.
      usePlate.getState().clear()
      useParentPlate.getState().clear()
      localStorage.removeItem(SCAN_MEMORY_KEY)
      await clearSnapshot()
    },

    async createFamily() {
      const { familyCode } = await backend.createFamily()
      set({ freshFamilyCode: familyCode })
      const profile = await backend.getMyProfile()
      if (profile) {
        set({ myProfile: profile })
        await loadFamilyData(profile)
      }
      return familyCode
    },

    async joinFamily(code) {
      await backend.joinFamily(code)
      const profile = await backend.getMyProfile()
      if (profile) {
        set({ myProfile: profile })
        await loadFamilyData(profile)
      }
    },

    async renewFamilyCode() {
      set({ family: await backend.renewFamilyCode() })
    },

    async bringDiary() {
      const { deviceDiaries, familyProfiles, myProfile } = get()
      const diary = diaryToMove(deviceDiaries, familyProfiles)
      if (!diary || !myProfile) return
      await moveDiary(backend, diary, myProfile)
      const heroId = heroProfileOf(get())?.id
      if (heroId) await adoptFlights(diary.hero.id, heroId)
      await get().refresh()
      await repairStreak()
      set({ badgeQueue: [] }) // cards the child already had: no new party
    },

    openDiary() {
      set({ askDiary: true })
    },

    leaveDiary() {
      const diary = diaryToMove(get().deviceDiaries, get().familyProfiles)
      if (diary) keepForLater(diary.id)
      set({ askDiary: false })
    },

    async loadEntries(from, to) {
      const here = () => get().entries.filter((e) => e.date >= from && e.date <= to)
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        const rows = await Promise.race([
          backend.listEntries(from, to),
          new Promise<never>((_, no) => {
            timer = setTimeout(() => no(new Error('timeout')), LOAD_PATIENCE_MS)
          }),
        ])
        // logs that are still on their way to the server belong in it too
        const waiting = here().filter(
          (e) => e.client_id !== null && unsavedEntries.has(e.client_id) && !rows.some((r) => r.client_id === e.client_id),
        )
        return { entries: [...rows, ...waiting].sort(byTime), live: true }
      } catch {
        return { entries: here(), live: false }
      } finally {
        clearTimeout(timer)
      }
    },

    async addEntry(input) {
      const id = crypto.randomUUID()
      await logRows([{ ...input, client_id: id, photo_url: input.photo_url ?? null, date: input.date ?? todayISO() }])
    },

    async logPlate({ items, meal, date }) {
      if (items.length === 0) return null
      const rows = toNewEntries(items, meal, date ?? todayISO())
      await logRows(rows)
      return plateKey({ id: rows[0].client_id, client_id: rows[0].client_id })
    },

    async updateEntry(id, patch) {
      const before = get().entries.find((e) => e.id === id)
      set((s) => ({
        entries: s.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }))
      try {
        await settle(write(backend, { kind: 'updateEntry', id, patch }), () => putBack(before ? [before] : []))
      } catch (err) {
        putBack(before ? [before] : [])
        throw err
      }
    },

    async removeEntries(ids) {
      const state = get()
      const gone = state.entries.filter((e) => ids.includes(e.id))
      if (gone.length === 0) return
      const left = state.entries.filter((e) => !ids.includes(e.id))
      set({ entries: left })
      try {
        for (const id of ids) {
          await settle(write(backend, { kind: 'deleteEntry', id }), () => putBack(gone.filter((e) => e.id === id)))
        }
      } catch (err) {
        putBack(gone)
        throw err
      }
      for (const key of new Set(gone.map(plateKey))) {
        if (!left.some((e) => plateKey(e) === key)) await takeBack(key)
      }
    },

    async restoreEntries(rows) {
      const missing = rows.filter((r) => !get().entries.some((e) => e.id === r.id))
      if (missing.length === 0) return
      await storeRows(missing.map((r) => ({
        client_id: r.client_id ?? r.id,
        food_name: r.food_name,
        protein_grams: Number(r.protein_grams),
        meal_type: r.meal_type,
        source: r.source,
        photo_url: r.photo_url,
        date: r.date,
      })))
      const taken = lastTaken
      if (taken && missing.some((r) => plateKey(r) === taken.key)) {
        lastTaken = null
        keepGrant(todayISO(), taken.key, taken.grant)
        await moveGrant(taken.key, taken.grant, 1)
      }
    },

    async planMeal(date, meal, items) {
      await get().planDay(date, { [meal]: items })
    },

    async planDay(date, meals) {
      const me = get().myProfile
      if (!me) return
      const gear = parseGear(me)
      const [at, today] = [new Date().toISOString(), todayISO()]
      const plan = MEAL_ORDER.reduce((book, meal) => {
        const items = meals[meal]
        return items ? writePlan(book, date, meal, items, at, today) : book
      }, gear.plan ?? {})
      await safeUpdateProfile(me.id, { gear: { ...gear, plan } as unknown as Profile['gear'] })
    },

    async saveTeamMeal(name, items) {
      const me = get().myProfile
      if (!me || !name.trim()) return
      const gear = parseGear(me)
      const meals = writeMeal(gear.meals ?? [], name, items, new Date().toISOString())
      await safeUpdateProfile(me.id, { gear: { ...gear, meals } as unknown as Profile['gear'] })
    },

    async markChecked(ids) {
      const me = get().myProfile
      if (!me) return
      const gear = parseGear(me)
      const checked = [...new Set([...(gear.checked ?? []), ...ids])].slice(-CHECKED_MAX)
      await safeUpdateProfile(me.id, { gear: { ...gear, checked } as unknown as Profile['gear'] })
    },

    async addCustomFood(input) {
      const food = await backend.addCustomFood(input)
      set((s) => ({ customFoods: [...s.customFoods, food].sort((a, b) => a.name.localeCompare(b.name)) }))
      return food
    },

    async updateCustomFood(id, patch) {
      const updated = await backend.updateCustomFood(id, patch)
      set((s) => ({ customFoods: s.customFoods.map((f) => (f.id === id ? updated : f)) }))
    },

    async deleteCustomFood(id) {
      await backend.deleteCustomFood(id)
      set((s) => ({ customFoods: s.customFoods.filter((f) => f.id !== id) }))
    },

    async updateProfile(id, patch) {
      await safeUpdateProfile(id, patch)
    },

    async setLanguage(lang) {
      setLang(lang)
      set({ lang })
      const me = get().myProfile
      if (me) await safeUpdateProfile(me.id, { language: lang })
    },

    setLargeText(on) {
      localStorage.setItem('hero-fuel-large-text', on ? '1' : '0')
      document.documentElement.classList.toggle('text-lg-mode', on)
      set({ largeText: on })
    },

    clearBadges() {
      set({ badgeQueue: [] })
    },

    clearCelebration() {
      set({ celebration: null })
    },

    async refreshOutbox() {
      const outboxPending = await pendingCount()
      if (outboxPending === 0) {
        profileSync.releaseQueued()
        for (const id of queuedEntries) unsavedEntries.delete(id)
        queuedEntries.clear()
      }
      set({ outboxPending })
    },

    async refresh() {
      if (!get().session) return
      if (refreshing) {
        refreshAgain = true
        return
      }
      refreshing = true
      refreshAgain = false
      try {
        await flush(backend)
        await get().refreshOutbox()
        if (get().outboxPending > 0) return // still no connection; rows would hide what waits
        const profile = await backend.getMyProfile()
        if (profile?.family_id) await loadFamilyData(profile)
      } catch (err) {
        if (err instanceof Error && err.message === 'not_authenticated') {
          set({ bootStatus: 'signedOut', session: null })
          return
        }
        if (!isNetworkError(err) && !fromSnapshot) throw err
        await evaluateStreaks() // offline: at least close the past days
        return
      } finally {
        refreshing = false
      }
      if (refreshAgain) await get().refresh()
    },

    // -- hero economy -------------------------------------------------------

    async claimMission(missionId) {
      const state = get()
      const hero = heroProfileOf(state)
      if (!hero) return
      const gear = parseGear(hero)
      const today = todayISO()
      const states = missionStates(today, {
        entries: state.entries.filter((e) => e.date === today),
        heroId: hero.id,
        gear,
      })
      const mission = states.find((m) => m.id === missionId)
      if (!mission || !mission.completed || mission.claimed) return
      await applyHeroDelta({
        xp: 10,
        coins: COINS.MISSION,
        gear: (g) => ({
          ...g,
          daily: { ...g.daily, claimed: [...g.daily.claimed, missionId] },
        }),
        sound: sfx.claim,
      })
    },

    async openChest() {
      const state = get()
      const hero = heroProfileOf(state)
      if (!hero) return null
      const gear = parseGear(hero)
      const today = todayISO()
      const states = missionStates(today, {
        entries: state.entries.filter((e) => e.date === today),
        heroId: hero.id,
        gear,
      })
      if (gear.daily.chestOpened || !states.every((m) => m.claimed)) return null

      const item = Math.random() < 0.25 ? randomUnownedItem(gear, Math.random()) : null
      const coins = COINS.CHEST + (item ? 0 : COINS.CHEST_DUPLICATE_BONUS)
      const newAllDailies = gear.stats.allDailiesCount + 1

      await applyHeroDelta({
        coins,
        gear: (g) => ({
          ...g,
          owned: item ? [...g.owned, item.id] : g.owned,
          daily: { ...g.daily, chestOpened: true },
          stats: { ...g.stats, allDailiesCount: newAllDailies },
        }),
        sound: sfx.chest,
      })
      set({ celebration: 'confetti', loot: { kind: 'chest', coins, xp: 0, tokens: 0, item } })
      if (newAllDailies >= 5) await grantBadge(hero.id, 'missions_5')
      return { coins, item }
    },

    async openDailyCrystal() {
      const state = get()
      const hero = heroProfileOf(state)
      if (!hero) return null
      const gear = parseGear(hero)
      const today = todayISO()
      const hasEntryToday = state.entries.some((e) => e.date === today)
      if (gear.daily.crystalOpened || !hasEntryToday) return null

      const roll = Math.random()
      const rarity: CrystalReward['rarity'] =
        roll < 0.15 ? 'legendarisch' : roll < 0.45 ? 'episch' : 'zeldzaam'
      const item =
        rarity === 'legendarisch' ? randomUnownedItem(gear, Math.random()) : null
      const coins =
        rarity === 'legendarisch' ? (item ? 40 : 55) : rarity === 'episch' ? 35 : 20
      const xp = rarity === 'legendarisch' ? 40 : rarity === 'episch' ? 25 : 15
      const tokens = rarity === 'zeldzaam' ? 1 : 2

      await applyHeroDelta({
        xp,
        coins,
        tokens,
        gear: (g) => ({
          ...g,
          owned: item ? [...g.owned, item.id] : g.owned,
          daily: { ...g.daily, crystalOpened: true },
        }),
        sound: rarity === 'legendarisch' ? sfx.jackpot : sfx.chest,
      })
      set({ celebration: 'confetti', loot: { kind: 'crystal', rarity, coins, xp, tokens, item } })
      await grantBadge(hero.id, 'crystal_opener')
      return { rarity, coins, xp, tokens, item }
    },

    async claimStampBonus() {
      const state = get()
      const hero = heroProfileOf(state)
      if (!hero) return false
      const gear = parseGear(hero)
      const today = todayISO()
      const stamps = new Set(
        state.entries.filter((e) => e.date === today).map((e) => e.meal_type),
      )
      if (gear.daily.stampBonusClaimed || stamps.size < 4) return false

      await applyHeroDelta({
        xp: 30,
        coins: COINS.STAMP_CARD_BONUS,
        tokens: 1,
        gear: (g) => ({
          ...g,
          daily: { ...g.daily, stampBonusClaimed: true },
        }),
        sound: sfx.jackpot,
      })
      set({
        celebration: 'confetti',
        rewardBurst: {
          id: crypto.randomUUID(),
          kind: 'diary',
          meal: null,
          xp: 30,
          coins: COINS.STAMP_CARD_BONUS,
          tokens: (hero.game_tokens ?? 0) < MAX_TOKENS ? 1 : 0,
          combo: 4,
          isCrit: true,
          isSoloHero: true,
          newStamp: null,
        },
      })
      await grantBadge(hero.id, 'diary_day_4')
      return true
    },

    async buyItem(itemId) {
      const state = get()
      const hero = heroProfileOf(state)
      const item = shopItem(itemId)
      if (!hero || !item || item.free) return false
      const gear = parseGear(hero)
      if (gear.owned.includes(itemId) || (hero.coins ?? 0) < item.price) return false
      await applyHeroDelta({
        coins: -item.price,
        gear: (g) => ({
          ...g,
          owned: [...g.owned, itemId],
          equipped: { ...g.equipped, [item.slot]: itemId },
        }),
        sound: sfx.coin,
      })
      await grantBadge(hero.id, 'shopper')
      return true
    },

    async equipItem(slot, itemId) {
      await applyHeroDelta({
        gear: (g) => {
          const equipped = { ...g.equipped }
          if (itemId) equipped[slot] = itemId
          else delete equipped[slot]
          return { ...g, equipped }
        },
        sound: sfx.pop,
      })
    },

    async buyShield() {
      const state = get()
      const hero = heroProfileOf(state)
      if (!hero) return false
      if ((hero.coins ?? 0) < COINS.SHIELD_PRICE || hero.streak_shields >= MAX_SHIELDS) {
        return false
      }
      await safeUpdateProfile(hero.id, {
        coins: (hero.coins ?? 0) - COINS.SHIELD_PRICE,
        streak_shields: hero.streak_shields + 1,
      })
      sfx.claim()
      return true
    },

    async startGame() {
      const state = get()
      const hero = heroProfileOf(state)
      if (!hero || (hero.game_tokens ?? 0) < 1) return false
      await applyHeroDelta({
        tokens: -1,
        gear: (g) => ({
          ...g,
          daily: { ...g.daily, gamesPlayed: g.daily.gamesPlayed + 1 },
        }),
        sound: sfx.pop,
      })
      await grantBadge(hero.id, 'gamer_first')
      return true
    },

    async finishGame(score) {
      const state = get()
      const hero = heroProfileOf(state)
      if (!hero) return 0
      const coins = coinsForScore(score)
      await applyHeroDelta({
        xp: 10,
        coins,
        gear: (g) => ({
          ...g,
          stats: { ...g.stats, hiscore: Math.max(g.stats.hiscore, score) },
        }),
        sound: sfx.coin,
      })
      if (score >= 100) await grantBadge(hero.id, 'gamer_100')
      if (score >= 250) await grantBadge(hero.id, 'gamer_250')
      return coins
    },

    async finishJumpGame(score) {
      const state = get()
      const hero = heroProfileOf(state)
      if (!hero) return 0
      const coins = coinsForScore(score)
      await applyHeroDelta({
        xp: 10,
        coins,
        gear: (g) => ({
          ...g,
          stats: { ...g.stats, jumpHiscore: Math.max(g.stats.jumpHiscore, score) },
        }),
        sound: sfx.coin,
      })
      if (score >= 100) await grantBadge(hero.id, 'jumper_100')
      if (score >= 300) await grantBadge(hero.id, 'jumper_300')
      return coins
    },

    async saveStoryProgress(input) {
      const state = get()
      const hero = heroProfileOf(state)
      if (!hero) return null
      const saved = await backend.upsertStoryProgress({
        ...input,
        profile_id: hero.id,
      })
      set((s) => ({ storyProgress: mergeStoryRow(s.storyProgress, saved) }))
      return saved
    },

    async finishFlight({ rows, coins, xp, badges, playSeconds, claim }) {
      const hero = heroProfileOf(get())
      if (!hero) return
      const now = new Date().toISOString()
      for (const input of rows) {
        const payload: StoryProgressUpsert = { ...input, profile_id: hero.id }
        // show the result at once; the network may be slow or gone
        const old = get().storyProgress.find((r) => sameStoryRow(r, payload))
        const local: StoryProgress = {
          id: old?.id ?? crypto.randomUUID(),
          family_id: hero.family_id ?? '',
          created_at: old?.created_at ?? now,
          updated_at: now,
          ...payload,
          completed_at: payload.completed_at ?? null,
          best_time_ms: payload.best_time_ms ?? null,
        }
        set((s) => ({ storyProgress: mergeStoryRow(s.storyProgress, local) }))
        try {
          const saved = await backend.upsertStoryProgress(payload)
          set((s) => ({ storyProgress: mergeStoryRow(s.storyProgress, saved) }))
        } catch (err) {
          if (isNetworkError(err)) {
            await enqueue({ kind: 'storyProgress', payload })
            await get().refreshOutbox()
          }
        }
      }
      const seconds = Math.max(0, Math.round(playSeconds))
      if (coins || xp || seconds || claim) {
        await applyHeroDelta({
          coins: Math.max(0, Math.round(coins)),
          xp: Math.max(0, Math.round(xp)),
          gear: (g) => ({
            ...g,
            daily: {
              ...g.daily,
              playSecondsToday: g.daily.playSecondsToday + seconds,
              claimed: claim && !g.daily.claimed.includes(claim) ? [...g.daily.claimed, claim] : g.daily.claimed,
            },
          }),
        })
      }
      for (const badge of badges) await grantBadge(hero.id, badge)
    },

    async rewardStripLevel(stars, xp, chapterBadgeId) {
      await applyHeroDelta({
        coins: Math.max(0, Math.round(stars)),
        xp: Math.max(0, Math.round(xp)),
        sound: sfx.jackpot,
      })
      if (chapterBadgeId) {
        const hero = heroProfileOf(get())
        if (hero) await grantBadge(hero.id, chapterBadgeId)
      }
    },

    async recordStripPlaySeconds(seconds) {
      const clean = Math.max(0, Math.round(seconds))
      if (clean <= 0) return
      await applyHeroDelta({
        gear: (g) => ({
          ...g,
          daily: {
            ...g.daily,
            playSecondsToday: g.daily.playSecondsToday + clean,
          },
        }),
      })
    },

    async setDailyPlayLimitMinutes(minutes) {
      const clamped = Math.max(5, Math.min(60, Math.round(minutes)))
      await applyHeroDelta({
        gear: (g) => ({ ...g, dailyPlayLimitMinutes: clamped }),
      })
    },

    async drinkPotion() {
      const state = get()
      const hero = heroProfileOf(state)
      if (!hero) return
      const gear = parseGear(hero)
      if (gear.potionTarget <= 0 || gear.daily.potionsTaken >= gear.potionTarget) return

      const nextTaken = gear.daily.potionsTaken + 1
      const nextTotal = gear.stats.potionsTotal + 1
      const completedAll = nextTaken === gear.potionTarget
      const coins = COINS.POTION + (completedAll ? COINS.POTION_ALL_BONUS : 0)

      const today = todayISO()
      await applyHeroDelta({
        xp: 10,
        coins,
        gear: (g) => ({
          ...g,
          daily: { ...g.daily, potionsTaken: nextTaken },
          dailyLog: pruneDailyLog({
            ...g.dailyLog,
            [today]: { ...g.dailyLog[today], potions: nextTaken },
          }),
          stats: { ...g.stats, potionsTotal: nextTotal },
        }),
        sound: completedAll ? sfx.jackpot : sfx.claim,
      })
      set({
        celebration: 'confetti',
        rewardBurst: {
          id: crypto.randomUUID(),
          kind: 'potion',
          meal: null,
          potions: { taken: nextTaken, target: gear.potionTarget },
          xp: 10,
          coins,
          tokens: 0,
          combo: nextTaken,
          isCrit: completedAll,
          isSoloHero: state.myProfile?.role === 'hero',
          newStamp: null,
        },
      })
      if (nextTotal >= 1) await grantBadge(hero.id, 'potion_first')
      if (nextTotal >= 15) await grantBadge(hero.id, 'potion_master')
    },

    async undoPotion() {
      const state = get()
      const hero = heroProfileOf(state)
      if (!hero) return
      const gear = parseGear(hero)
      if (gear.daily.potionsTaken <= 0) return
      const nextTaken = Math.max(0, gear.daily.potionsTaken - 1)
      const today = todayISO()
      await applyHeroDelta({
        gear: (g) => ({
          ...g,
          daily: { ...g.daily, potionsTaken: nextTaken },
          dailyLog: pruneDailyLog({
            ...g.dailyLog,
            [today]: { ...g.dailyLog[today], potions: nextTaken },
          }),
        }),
        sound: sfx.pop,
      })
    },

    async setPotionTarget(target) {
      const state = get()
      const hero = heroProfileOf(state)
      if (!hero) return
      const clamped = Math.max(0, Math.min(5, Math.round(target)))
      await applyHeroDelta({
        gear: (g) => ({ ...g, potionTarget: clamped }),
      })
    },

    async toggleParentDayApproval(date = todayISO()) {
      const state = get()
      const hero = heroProfileOf(state)
      if (!hero) return
      await applyHeroDelta({
        gear: (g) => {
          const prev = g.dailyLog[date]
          const nextApproved = !prev?.approved
          return {
            ...g,
            dailyLog: pruneDailyLog({
              ...g.dailyLog,
              [date]: { ...prev, approved: nextApproved || undefined },
            }),
          }
        },
        sound: sfx.claim,
      })
      if (date < todayISO()) await repairStreak()
    },

    async startDemoMode(role = 'hero') {
      if (backend.kind !== 'local') return
      const targetEmail = role === 'hero' ? 'held@demo.nl' : 'ouder@demo.nl'
      try {
        const session = await backend.signIn(targetEmail, 'demo123')
        set({ session, freshFamilyCode: null })
        await afterSignIn()
        return
      } catch {
        // Seed fresh demo family below
      }

      // 1. Create parent sidekick + family
      const parentSession = await backend.signUp({
        email: 'ouder@demo.nl',
        password: 'demo123',
        displayName: 'Sander (Sidekick)',
        role: 'sidekick',
      })
      const { familyCode } = await backend.createFamily()
      await backend.addCustomFood({
        name: 'Frietjes met appelmoes & mayo',
        protein_per_100g: 0,
        protein_per_serving: 3.6,
        serving_description: 'Friet (100 g), Appelmoes (100 g), Fritessaus (15 g)',
        category: 'Samengesteld',
        emoji: '🍱',
        is_favorite: true,
      })

      // 2. Create child hero + join family
      const heroSession = await backend.signUp({
        email: 'held@demo.nl',
        password: 'demo123',
        displayName: 'Max',
        role: 'hero',
      })
      await backend.joinFamily(familyCode)

      const today = todayISO()
      const handbook = new Map((await backend.listFoods()).map((f) => [f.name, asPlateFood(f)]))
      const inHandbook = (name: string) => handbook.get(name)
      for (const { offset, meals } of DEMO_DAYS) {
        for (const meal of MEAL_ORDER) {
          const items = demoItems(meals[meal] ?? [], inHandbook)
          if (items.length > 0) await backend.addEntries(toNewEntries(items, meal, addDays(today, offset)))
        }
      }
      const supper = demoItems(DEMO_PLAN.items, inHandbook)
      const plan = writePlan({}, today, DEMO_PLAN.meal, supper, new Date().toISOString(), today)
      await backend.updateProfile(parentSession.userId, { gear: { plan, meals: DEMO_MEALS.reduce((book, m) => writeMeal(book, m.name, demoItems(m.items, inHandbook), new Date().toISOString()), [] as TeamMeal[]) } as unknown as Profile['gear'] })

      const initialGear: Gear = {
        owned: ['suit_paars', 'helm_vizier'],
        equipped: { suit: 'suit_classic', helmet: 'helm_vizier', cape: 'cape_geel' },
        potionTarget: 2,
        dailyPlayLimitMinutes: 15,
        daily: {
          date: today,
          claimed: [],
          chestOpened: false,
          crystalOpened: false,
          stampBonusClaimed: false,
          gamesPlayed: 0,
          potionsTaken: 1,
          playSecondsToday: 0,
        },
        dailyLog: {
          [addDays(today, -5)]: { potions: 2 },
          [addDays(today, -4)]: { potions: 2 },
          [addDays(today, -3)]: { potions: 2 },
          [addDays(today, -2)]: { potions: 2 },
          [addDays(today, -1)]: { potions: 2 },
          [today]: { potions: 1 },
        },
        stats: {
          coinsEarned: 260,
          allDailiesCount: 2,
          hiscore: 140,
          jumpHiscore: 0,
          potionsTotal: 11,
        },
      }

      await backend.updateProfile(heroSession.userId, {
        xp: 540,
        avatar_level: 6,
        coins: 260,
        game_tokens: 4,
        streak_current: 5,
        streak_best: 5,
        streak_shields: 1,
        streak_last_date: addDays(today, -1),
        gear: initialGear as unknown as Profile['gear'],
      })

      await backend.awardBadge(heroSession.userId, 'first_mission')
      await backend.awardBadge(heroSession.userId, 'streak_3')
      await backend.awardBadge(heroSession.userId, 'level_5')
      await backend.awardBadge(heroSession.userId, 'potion_first')

      const finalSession =
        role === 'sidekick'
          ? await backend.signIn('ouder@demo.nl', 'demo123')
          : heroSession
      set({ session: finalSession, freshFamilyCode: null, badgeQueue: [] })
      await afterSignIn()
    },

    async switchDemoRole() {
      if (backend.kind !== 'local') return
      const currentRole = get().myProfile?.role
      const nextRole = currentRole === 'hero' ? 'sidekick' : 'hero'
      await get().startDemoMode(nextRole)
    },
  }
})

if (backend.kind === 'supabase') {
  let snapshotTimer: ReturnType<typeof setTimeout> | undefined
  const keep = () => {
    const now = useAppStore.getState()
    if (now.bootStatus !== 'ready' || !now.session) return
    const state = Object.fromEntries(SNAPSHOT_KEYS.map((key) => [key, now[key]])) as unknown as SnapshotState
    void saveSnapshot({ session: now.session, state })
  }
  useAppStore.subscribe((state, before) => {
    if (state.bootStatus !== 'ready' || !state.session) return
    if (SNAPSHOT_KEYS.every((key) => state[key] === before[key])) return
    clearTimeout(snapshotTimer)
    snapshotTimer = setTimeout(keep, 250)
  })
  // Swiping the app away gives no time for the timer.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') keep()
  })
}
