import type { Enums, Tables } from '../database.types'
import type { Since } from '../profileMerge'

export type Profile = Tables<'profiles'>
export type Family = Tables<'families'>
export type FoodEntry = Tables<'food_entries'>
export type CustomFood = Tables<'custom_foods'>
export type Food = Tables<'foods'>
export type Badge = Tables<'badges'>
export type WeeklyChallenge = Tables<'weekly_challenges'>
export type StoryProgress = Tables<'story_progress'>

export interface StoryProgressUpsert {
  profile_id: string
  season_id: string
  chapter_id: string
  level_id: string
  completed_at?: string | null
  stars_earned: number
  bolts_found: number[]
  attempts: number
  best_time_ms?: number | null
}

export type UserRole = Enums<'user_role'>
export type MealType = Enums<'meal_type'>
export type EntrySource = Enums<'entry_source'>

export interface SessionInfo {
  userId: string
  email: string | null
}

export interface SignUpInput {
  email: string
  password: string
  displayName: string
  role: UserRole
  language?: string
}

export interface NewFoodEntry {
  /**
   * Client-generated idempotency key; lets the offline outbox retry safely. It
   * is also the row id, so a log can be corrected before it reaches the server.
   */
  client_id: string
  food_name: string
  protein_grams: number
  meal_type: MealType
  source: EntrySource
  photo_url?: string | null
  date: string
}

export type ImportedEntry = Pick<
  FoodEntry,
  'id' | 'food_name' | 'protein_grams' | 'meal_type' | 'source' | 'photo_url' | 'date' | 'created_at'
> & { by: UserRole }

export interface NewCustomFood {
  name: string
  protein_per_100g: number
  protein_per_serving: number
  serving_description: string
  category: string
  emoji?: string | null
  is_favorite?: boolean
}

export type ChangeType = 'INSERT' | 'UPDATE' | 'DELETE'

export type FamilyDataEvent =
  | { table: 'food_entries'; type: ChangeType; row: FoodEntry }
  | { table: 'profiles'; type: ChangeType; row: Profile }
  | { table: 'badges'; type: ChangeType; row: Badge }
  | { table: 'story_progress'; type: ChangeType; row: StoryProgress }
  | { table: 'custom_foods'; type: ChangeType; row: CustomFood }

export type Unsubscribe = () => void

/**
 * Everything the UI needs from a data backend. Two implementations:
 * SupabaseBackend (production: Auth + Postgres + Realtime, selected when
 * VITE_SUPABASE_* env keys exist) and LocalBackend (keyless local-first:
 * IndexedDB + BroadcastChannel, so the whole app runs on one device with
 * zero external services). Screens never import a concrete backend.
 */
export interface Backend {
  readonly kind: 'supabase' | 'local'

  // -- auth ---------------------------------------------------------------
  getSession(): Promise<SessionInfo | null>
  signUp(input: SignUpInput): Promise<SessionInfo>
  signIn(email: string, password: string): Promise<SessionInfo>
  signOut(): Promise<void>

  // -- family -------------------------------------------------------------
  createFamily(): Promise<{ familyId: string; familyCode: string }>
  joinFamily(code: string): Promise<string>
  getFamily(familyId: string): Promise<Family | null>
  /** Opens the team for new devices again, with a fresh code. Parents only. */
  renewFamilyCode(): Promise<Family>

  // -- profiles -----------------------------------------------------------
  getMyProfile(): Promise<Profile | null>
  listFamilyProfiles(): Promise<Profile[]>
  /**
   * With `since` the change is added to the profile as it is now, so devices
   * that write at the same moment keep each other's stars (`lib/profileMerge`).
   */
  updateProfile(id: string, patch: Partial<Profile>, since?: Since): Promise<Profile>

  // -- food entries -------------------------------------------------------
  listEntries(fromDate: string, toDate: string): Promise<FoodEntry[]>
  /** One plate, stored in one go: all of it or nothing. */
  addEntries(input: readonly NewFoodEntry[]): Promise<FoodEntry[]>
  updateEntry(id: string, patch: Partial<FoodEntry>): Promise<FoodEntry>
  deleteEntry(id: string): Promise<void>
  /**
   * Logs kept on a device from before, with who logged them. Safe to repeat.
   * Answers how many of these the family has now.
   */
  importEntries(rows: readonly ImportedEntry[]): Promise<number>

  // -- food library ---------------------------------------------------------
  listFoods(): Promise<Food[]>
  listCustomFoods(): Promise<CustomFood[]>
  addCustomFood(input: NewCustomFood): Promise<CustomFood>
  updateCustomFood(id: string, patch: Partial<CustomFood>): Promise<CustomFood>
  deleteCustomFood(id: string): Promise<void>

  // -- gamification ---------------------------------------------------------
  listFamilyBadges(): Promise<Badge[]>
  /** Idempotent: returns null when the badge was already earned. */
  awardBadge(profileId: string, badgeType: string, earnedAt?: string): Promise<Badge | null>
  getWeeklyChallenge(weekStart: string): Promise<WeeklyChallenge | null>
  upsertWeeklyChallenge(
    weekStart: string,
    challengeType: string,
  ): Promise<WeeklyChallenge>
  completeWeeklyChallenge(id: string): Promise<WeeklyChallenge>

  // -- stripgame story progress (M1+) ---------------------------------------
  listStoryProgress(): Promise<StoryProgress[]>
  upsertStoryProgress(input: StoryProgressUpsert): Promise<StoryProgress>

  // -- realtime -------------------------------------------------------------
  /**
   * Live changes for the family's data; fires for other devices' writes.
   * `onLive` fires each time the line is open: whatever happened before that
   * moment was missed and has to be read.
   */
  subscribe(familyId: string, onEvent: (e: FamilyDataEvent) => void, onLive?: () => void): Unsubscribe

  // -- storage --------------------------------------------------------------
  /** Stores a label photo, returns a URL/data-URL for food_entries.photo_url. */
  uploadLabelPhoto(familyId: string, blob: Blob): Promise<string | null>
}
