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
import {
  coinsForScore,
  COINS,
  MAX_SHIELDS,
  MAX_TOKENS,
  parseGear,
  pruneDailyLog,
  randomUnownedItem,
  shopItem,
  type Gear,
  type GearSlot,
  type ShopItem,
} from '@/lib/economy'
import {
  badgeDef,
  challengeDef,
  challengeForWeek,
  computeStreakEvaluation,
  isCompleteLogDay,
  levelForXp,
  repairedStreak,
  streakBadgeType,
  XP,
  type BadgeDef,
} from '@/lib/gamification'
import { getLang, setLang, type Lang } from '@/lib/i18n'
import { missionStates } from '@/lib/missions'
import { enqueue, flush, isNetworkError, pendingCount } from '@/lib/outbox'
import { ProfileSync } from '@/lib/profileSync'
import { sfx } from '@/lib/sfx'
import { clearSnapshot, readSnapshot, saveSnapshot } from '@/lib/snapshot'

const ENTRY_WINDOW_DAYS = 60
const MAX_CATCHUP_DAYS = 30

export type BootStatus = 'booting' | 'signedOut' | 'needsFamily' | 'ready'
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
}

export interface GameToast {
  id: string
  icon: 'bolt' | 'crystal'
  title: string
  subtitle: string
  tone: 'gold' | 'electric' | 'green'
  actionLabel?: string
  missionId?: string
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

  boot(): Promise<void>
  signUp(input: SignUpInput): Promise<void>
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  createFamily(): Promise<string>
  joinFamily(code: string): Promise<void>

  addEntry(input: {
    food_name: string
    protein_grams: number
    meal_type: MealType
    source: NewFoodEntry['source']
    photo_url?: string | null
    date?: string
  }): Promise<void>
  updateEntry(id: string, patch: Partial<FoodEntry>): Promise<void>
  deleteEntry(id: string): Promise<void>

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

const sameStoryRow = (a: StoryProgressUpsert | StoryProgress, b: StoryProgressUpsert | StoryProgress): boolean =>
  a.profile_id === b.profile_id && a.season_id === b.season_id && a.chapter_id === b.chapter_id && a.level_id === b.level_id

/** Replace by level, not by id: an offline row gets its real id after syncing. */
const mergeStoryRow = (rows: StoryProgress[], row: StoryProgress): StoryProgress[] =>
  rows.some((r) => sameStoryRow(r, row)) ? rows.map((r) => (sameStoryRow(r, row) ? row : r)) : [...rows, row]

let unsubscribeRealtime: (() => void) | null = null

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
/** Logs that are on screen but not confirmed yet, and those in the outbox. */
const unsavedEntries = new Set<string>()
const queuedEntries = new Set<string>()
/** Showing the copy of last time: fetch the real rows as soon as possible. */
let fromSnapshot = false
const RETRY_MS = 15_000
/** Slow network: open with the copy after this long, the real rows follow. */
const PATIENCE_MS = 4_000
let greeted = false
let refreshing = false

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
      }
    })

    unsubscribeRealtime?.()
    unsubscribeRealtime = backend.subscribe(familyId, applyRealtimeEvent)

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
      set({ entries: [...withoutDupes, row].sort((a, b) => a.created_at.localeCompare(b.created_at)) })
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
      })
    } else if (event.table === 'badges') {
      if (event.type !== 'INSERT') return
      const row = event.row
      if (state.badges.some((b) => b.id === row.id)) return
      set({ badges: [...state.badges, row] })
      const hero = heroProfileOf(state)
      if (row.profile_id === hero?.id) {
        set((s) => ({ badgeQueue: [...s.badgeQueue, badgeDef(row.badge_type)] }))
      }
    } else if (event.table === 'story_progress') {
      const row = event.row
      set({ storyProgress: mergeStoryRow(state.storyProgress, row) })
    }
  }

  /**
   * One write for any combination of hero rewards: XP (with level-up
   * detection → +coins, celebration, level badges), coins (tracked in
   * gear.stats for the saver badge), game tokens (capped) and a gear
   * mutation. Everything lands on the hero profile in a single
   * safeUpdateProfile, so offline/outbox and realtime stay simple.
   */
  async function applyHeroDelta(delta: {
    xp?: number
    coins?: number
    tokens?: number
    gear?: (gear: Gear) => Gear
    sound?: () => void
  }): Promise<void> {
    const state = get()
    const hero = heroProfileOf(state)
    if (!hero) return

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
  }


  async function grantBadge(profileId: string, type: string): Promise<void> {
    try {
      const created = await backend.awardBadge(profileId, type)
      if (created) {
        set((s) => ({
          badges: s.badges.some((b) => b.id === created.id) ? s.badges : [...s.badges, created],
          badgeQueue: [...s.badgeQueue, badgeDef(type)],
          celebration: 'confetti',
        }))
      }
    } catch {
      // badge awarding is best-effort; never block the logging flow
    }
  }

  /** Profile update with optimistic local state and offline outbox fallback. */
  async function safeUpdateProfile(id: string, patch: Partial<Profile>): Promise<void> {
    set((s) => ({
      familyProfiles: s.familyProfiles.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      myProfile: s.myProfile?.id === id ? { ...s.myProfile, ...patch } : s.myProfile,
    }))
    const ticket = profileSync.begin(id, patch)
    try {
      profileSync.settle(id, ticket, await backend.updateProfile(id, patch))
    } catch (err) {
      if (isNetworkError(err)) {
        profileSync.queue(id, ticket)
        await enqueue({ kind: 'updateProfile', id, patch })
        await get().refreshOutbox()
      } else {
        profileSync.settle(id, ticket)
      }
    }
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
      const complete = isCompleteLogDay({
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
    const fruitWords = ['appel', 'banaan', 'aardbei', 'druif', 'sinaasappel', 'meloen', 'peer', 'kiwi', 'mango', 'bes', 'fruit']
    for (let i = 0; i < 5; i++) {
      const day = addDays(todayISO(), -i)
      const hasFruit = state.entries.some(
        (e) => e.date === day && fruitWords.some((w) => e.food_name.toLowerCase().includes(w)),
      )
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
      set((s) => ({ toasts: [...s.toasts.slice(-2), { ...toast, id }] }))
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
        void get().refresh()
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
        if (navigator.onLine && (fromSnapshot || get().outboxPending > 0)) void get().refresh()
      }, RETRY_MS)

      await get().refreshOutbox()
      if (!navigator.onLine && (await openSnapshot())) return
      const patience = window.setTimeout(() => {
        if (get().bootStatus === 'booting') void openSnapshot()
      }, PATIENCE_MS)
      if (navigator.onLine) await flush(backend).catch(() => 0)

      try {
        const session = await backend.getSession()
        if (!session) {
          set({ bootStatus: 'signedOut' })
          return
        }
        set({ session })
        await afterSignIn()
      } catch (err) {
        const signedOut = err instanceof Error && err.message === 'not_authenticated'
        if (!signedOut && isNetworkError(err) && (fromSnapshot || (await openSnapshot()))) return
        set({ bootStatus: 'signedOut' })
      } finally {
        window.clearTimeout(patience)
      }
    },

    async signUp(input) {
      const session = await backend.signUp(input)
      set({ session })
      await afterSignIn()
    },

    async signIn(email, password) {
      const session = await backend.signIn(email, password)
      set({ session })
      await flush(backend).catch(() => 0) // logs that waited for this sign-in
      await get().refreshOutbox()
      await afterSignIn()
    },

    async signOut() {
      unsubscribeRealtime?.()
      unsubscribeRealtime = null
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

    async addEntry(input) {
      const state = get()
      const me = state.myProfile
      if (!me?.family_id) throw new Error('no_family')
      const today = todayISO()
      const date = input.date ?? today
      const clientId = crypto.randomUUID()
      const nowIso = new Date().toISOString()

      const preHero = heroProfileOf(state)
      const preGear = parseGear(preHero)
      const preTodayEntries = state.entries.filter((e) => e.date === today)
      const hadMealStampBefore = preTodayEntries.some((e) => e.meal_type === input.meal_type)
      const prevCompletedMissions = new Set(
        missionStates(today, {
          entries: preTodayEntries,
          heroId: preHero?.id ?? null,
          gear: preGear,
        })
          .filter((m) => m.completed)
          .map((m) => m.id),
      )

      const optimistic: FoodEntry = {
        id: clientId,
        family_id: me.family_id,
        logged_by: me.id,
        food_name: input.food_name,
        protein_grams: input.protein_grams,
        meal_type: input.meal_type,
        source: input.source,
        photo_url: input.photo_url ?? null,
        date,
        client_id: clientId,
        created_at: nowIso,
        updated_at: nowIso,
      }
      const isFirstEntry = state.entries.length === 0
      unsavedEntries.add(clientId)
      set({ entries: [...state.entries, optimistic] })

      const payload: NewFoodEntry = {
        client_id: clientId,
        food_name: input.food_name,
        protein_grams: input.protein_grams,
        meal_type: input.meal_type,
        source: input.source,
        photo_url: input.photo_url ?? null,
        date,
      }

      try {
        const saved = await backend.addEntry(payload)
        unsavedEntries.delete(clientId)
        set((s) => ({
          entries: s.entries.map((e) => (e.client_id === clientId ? saved : e)),
        }))
      } catch (err) {
        if (isNetworkError(err)) {
          queuedEntries.add(clientId)
          await enqueue({ kind: 'addEntry', payload })
          await get().refreshOutbox()
        } else {
          unsavedEntries.delete(clientId)
          set((s) => ({ entries: s.entries.filter((e) => e.client_id !== clientId) }))
          throw err
        }
      }

      // -- gamification & celebration side effects (hero-centric) --
      const updatedTodayEntries = get().entries.filter((e) => e.date === today)
      const todayCount = Math.max(1, updatedTodayEntries.length)
      const baseXp = input.source === 'scan' ? XP.LOG_MEAL + XP.SCAN_LABEL : XP.LOG_MEAL
      const comboBonus =
        todayCount >= 4
          ? COINS.COMBO_4
          : todayCount === 3
            ? COINS.COMBO_3
            : todayCount === 2
              ? COINS.COMBO_2
              : 0
      const isSoloHero = me.role === 'hero'
      const soloBonus = isSoloHero ? COINS.SOLO_HERO_BONUS : 0
      const rawCoins = COINS.LOG_BASE + comboBonus + soloBonus
      const isCrit = date === today && Math.random() < 0.28
      const logCoins = isCrit ? rawCoins * 2 : rawCoins
      const logXp = isCrit ? baseXp * 2 : baseXp

      // Auto-claim newly completed daily missions inside the same celebration
      // so logging produces one calm feast moment instead of toast spam.
      const newlyCompletedMissions =
        date === today
          ? missionStates(today, {
              entries: updatedTodayEntries,
              heroId: preHero?.id ?? null,
              gear: preGear,
            }).filter(
              (m) => m.completed && !m.claimed && !prevCompletedMissions.has(m.id),
            )
          : []
      const autoClaimIds = newlyCompletedMissions.map((m) => m.id)
      const autoClaimTitles = newlyCompletedMissions.map((m) => m.title)
      const missionCoins = autoClaimIds.length * COINS.MISSION
      const missionXp = autoClaimIds.length * 10
      const finalCoins = logCoins + missionCoins
      const finalXp = logXp + missionXp
      // The wallet is capped, so only celebrate a turn that really fits.
      const grantedTokens = (heroProfileOf(get())?.game_tokens ?? 0) < MAX_TOKENS ? 1 : 0

      await applyHeroDelta({
        xp: finalXp,
        coins: finalCoins,
        tokens: 1,
        gear:
          autoClaimIds.length > 0
            ? (g) => ({
                ...g,
                daily: {
                  ...g.daily,
                  claimed: Array.from(new Set([...g.daily.claimed, ...autoClaimIds])),
                },
              })
            : undefined,
        sound: isCrit ? sfx.jackpot : () => sfx.combo(todayCount),
      })

      const hero = heroProfileOf(get())
      if (date === today) {
        set({
          celebration: 'confetti',
          rewardBurst: {
            id: clientId,
            kind: 'meal',
            meal: input.meal_type,
            xp: finalXp,
            coins: finalCoins,
            tokens: grantedTokens,
            combo: todayCount,
            isCrit,
            isSoloHero,
            newStamp: !hadMealStampBefore ? input.meal_type : null,
            autoClaimedMissions: autoClaimTitles,
          },
        })

        // Check if all 4 meal types are now stamped today
        const mealTypesStamped = new Set(updatedTodayEntries.map((e) => e.meal_type))
        if (mealTypesStamped.size >= 4 && hero) {
          await grantBadge(hero.id, 'diary_day_4')
        }
      }

      if (hero) {
        if (isFirstEntry) await grantBadge(hero.id, 'first_mission')
        if (isCrit) await grantBadge(hero.id, 'lucky_crit')
        if (me.role === 'sidekick' && hero.id !== me.id) {
          await grantBadge(hero.id, 'sidekick_helper')
        }
        if (input.source === 'scan') {
          const scans = get().entries.filter((e) => e.source === 'scan').length
          if (scans >= 10) await grantBadge(hero.id, 'scanner_pro')
        }
      }
      if (date < today) await repairStreak()
      await checkFruitHero()
      await checkChallengeCompletion()
    },

    async updateEntry(id, patch) {
      set((s) => ({
        entries: s.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }))
      try {
        await backend.updateEntry(id, patch)
      } catch (err) {
        if (isNetworkError(err)) {
          await enqueue({ kind: 'updateEntry', id, patch })
          await get().refreshOutbox()
        } else throw err
      }
    },

    async deleteEntry(id) {
      set((s) => ({ entries: s.entries.filter((e) => e.id !== id) }))
      try {
        await backend.deleteEntry(id)
      } catch (err) {
        if (isNetworkError(err)) {
          await enqueue({ kind: 'deleteEntry', id })
          await get().refreshOutbox()
        } else throw err
      }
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
      if (!get().session || refreshing) return
      refreshing = true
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
        if (!isNetworkError(err)) throw err
        await evaluateStreaks() // offline: at least close the past days
      } finally {
        refreshing = false
      }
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
      await backend.signUp({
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
      const sampleDays: Array<{ offset: number; meals: Array<[string, number, MealType]> }> = [
        { offset: -5, meals: [['Loprofin witbrood met jam', 0.3, 'breakfast'], ['Appel', 0.5, 'snack'], ['Witte rijst + broccoli', 3.1, 'dinner']] },
        { offset: -4, meals: [['Eiwitarme pannenkoek ×2', 0.6, 'breakfast'], ['Banaan', 1.3, 'lunch'], ['Frietjes met appelmoes', 3.5, 'dinner']] },
        { offset: -3, meals: [['Loprofin loops met kokosdrink', 0.6, 'breakfast'], ['Aardbeien', 0.9, 'snack'], ['Loprofin pasta met tomatensaus', 1.9, 'dinner']] },
        { offset: -2, meals: [['Mevalia broodje met vruchtenhagel', 0.3, 'breakfast'], ['Chips naturel (klein zakje)', 1.6, 'snack'], ['Gekookte aardappel + wortel', 2.4, 'dinner']] },
        { offset: -1, meals: [['Loprofin witbrood ×2 met appelstroop', 0.6, 'breakfast'], ['Watermeloen', 0.9, 'lunch'], ['Gebakken aardappeltjes + komkommer', 2.3, 'dinner']] },
        { offset: 0, meals: [['Loprofin witbrood met aardbeienjam', 0.3, 'breakfast'], ['Banaan', 1.3, 'snack']] },
      ]

      for (const day of sampleDays) {
        const d = addDays(today, day.offset)
        for (const [foodName, grams, mt] of day.meals) {
          await backend.addEntry({
            client_id: crypto.randomUUID(),
            food_name: foodName,
            protein_grams: grams,
            meal_type: mt,
            source: 'library',
            date: d,
          })
        }
      }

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
