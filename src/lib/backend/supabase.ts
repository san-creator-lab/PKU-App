import { isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '../database.types'
import { rebase, type Since } from '../profileMerge'
import type {
  Backend,
  Badge,
  CustomFood,
  Family,
  FamilyDataEvent,
  Food,
  FoodEntry,
  ImportedEntry,
  NewCustomFood,
  NewFoodEntry,
  Profile,
  SessionInfo,
  SignUpInput,
  StoryProgress,
  StoryProgressUpsert,
  Unsubscribe,
  WeeklyChallenge,
} from './types'

/** `max_rows` in supabase/config.toml, also the default of the hosted project. */
const ROWS_PER_CALL = 1000
/** So many devices writing the same profile in the same second: try again later. */
const PROFILE_TRIES = 8

export class SupabaseBackend implements Backend {
  readonly kind = 'supabase' as const

  /** The profile rows as the server last showed them, to build the next write on. */
  private rows = new Map<string, Profile>()

  constructor(private client: SupabaseClient<Database>) {}

  private keep(row: Profile): Profile {
    this.rows.set(row.id, row)
    return row
  }

  private async userId(): Promise<string> {
    const { data, error } = await this.client.auth.getSession()
    if (error) throw error
    if (!data.session) throw new Error('not_authenticated')
    return data.session.user.id
  }

  // -- auth ---------------------------------------------------------------

  async getSession(): Promise<SessionInfo | null> {
    const { data, error } = await this.client.auth.getSession()
    // No network to refresh an old token is not the same as being signed out.
    if (!data.session && isAuthRetryableFetchError(error)) throw error
    if (!data.session) return null
    return { userId: data.session.user.id, email: data.session.user.email ?? null }
  }

  async signUp(input: SignUpInput): Promise<SessionInfo> {
    const { data, error } = await this.client.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: {
          display_name: input.displayName,
          role: input.role,
          language: input.language ?? 'nl',
        },
      },
    })
    if (error) throw error
    if (!data.session || !data.user) {
      // Email confirmations are disabled in config.toml; a missing session
      // here means the hosted project still has them enabled.
      throw new Error('email_confirmation_required')
    }
    return { userId: data.user.id, email: data.user.email ?? null }
  }

  async signIn(email: string, password: string): Promise<SessionInfo> {
    const { data, error } = await this.client.auth.signInWithPassword({
      email,
      password,
    })
    if (error) throw error
    return { userId: data.user.id, email: data.user.email ?? null }
  }

  async signOut(): Promise<void> {
    this.rows.clear()
    // Only this device: the same account may be in use on another one.
    const { error } = await this.client.auth.signOut({ scope: 'local' })
    // Without a connection the client keeps the key; signed out is signed out.
    if (error) {
      for (const key of Object.keys(localStorage)) if (/^sb-.+-auth-token$/.test(key)) localStorage.removeItem(key)
    }
  }

  // -- family -------------------------------------------------------------

  async createFamily(): Promise<{ familyId: string; familyCode: string }> {
    const { data, error } = await this.client.rpc('create_family')
    if (error) throw error
    const result = data as { family_id: string; family_code: string }
    return { familyId: result.family_id, familyCode: result.family_code }
  }

  async joinFamily(code: string): Promise<string> {
    const { data, error } = await this.client.rpc('join_family', { code })
    if (error) throw error
    if (!data) throw new Error('invalid_family_code')
    return data
  }

  async renewFamilyCode(): Promise<Family> {
    const { data, error } = await this.client.rpc('renew_family_code')
    if (error) throw error
    return data
  }

  async getFamily(familyId: string): Promise<Family | null> {
    const { data, error } = await this.client
      .from('families')
      .select()
      .eq('id', familyId)
      .maybeSingle()
    if (error) throw error
    return data
  }

  // -- profiles -----------------------------------------------------------

  async getMyProfile(): Promise<Profile | null> {
    const uid = await this.userId()
    const { data, error } = await this.client
      .from('profiles')
      .select()
      .eq('id', uid)
      .maybeSingle()
    if (error) throw error
    return data && this.keep(data)
  }

  async listFamilyProfiles(): Promise<Profile[]> {
    const { data, error } = await this.client.from('profiles').select()
    if (error) throw error
    return data.map((row) => this.keep(row))
  }

  private async readProfile(id: string): Promise<Profile> {
    const { data, error } = await this.client.from('profiles').select().eq('id', id)
    if (error) throw error
    if (!data[0]) throw new Error('profile_missing')
    return this.keep(data[0])
  }

  async updateProfile(id: string, patch: Partial<Profile>, since?: Since): Promise<Profile> {
    let theirs = this.rows.get(id) ?? (await this.readProfile(id))
    for (let i = 0; i < PROFILE_TRIES; i++) {
      const next = since ? rebase(theirs, patch, since) : patch
      if (!next) return theirs
      // Only on the row it was worked out for: `updated_at` changes with every write.
      const { data, error } = await this.client
        .from('profiles')
        .update(next)
        .eq('id', id)
        .eq('updated_at', theirs.updated_at)
        .select()
      if (error) throw error
      if (data[0]) return this.keep(data[0])
      theirs = await this.readProfile(id)
    }
    throw new Error('network: this profile is too busy')
  }

  // -- food entries ---------------------------------------------------------

  async listEntries(fromDate: string, toDate: string): Promise<FoodEntry[]> {
    // The server never gives more than 1000 rows at a time and does not say
    // that there is more: a busy year would silently miss its last months.
    const rows: FoodEntry[] = []
    for (;;) {
      const { data, error } = await this.client
        .from('food_entries')
        .select()
        .gte('date', fromDate)
        .lte('date', toDate)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(rows.length, rows.length + ROWS_PER_CALL - 1)
      if (error) throw error
      rows.push(...data)
      if (data.length < ROWS_PER_CALL) return rows
    }
  }

  async addEntries(input: readonly NewFoodEntry[]): Promise<FoodEntry[]> {
    const uid = await this.userId()
    const profile = await this.getMyProfile()
    if (!profile?.family_id) throw new Error('no_family')
    const { data, error } = await this.client
      .from('food_entries')
      .upsert(
        input.map((e) => ({ ...e, id: e.client_id, family_id: profile.family_id!, logged_by: uid })),
        // client_id makes offline-outbox retries idempotent
        { onConflict: 'client_id' },
      )
      .select()
    if (error) throw error
    return data
  }

  async updateEntry(id: string, patch: Partial<FoodEntry>): Promise<FoodEntry> {
    const { data, error } = await this.client
      .from('food_entries')
      .update(patch)
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return data
  }

  async deleteEntry(id: string): Promise<void> {
    const { error } = await this.client.from('food_entries').delete().eq('id', id)
    if (error) throw error
  }

  async importEntries(rows: readonly ImportedEntry[]): Promise<number> {
    const { data, error } = await this.client.rpc('import_entries', { rows: rows as unknown as Json })
    if (error) throw error
    return data
  }

  // -- food library ---------------------------------------------------------

  async listFoods(): Promise<Food[]> {
    const { data, error } = await this.client.from('foods').select().order('name')
    if (error) throw error
    return data
  }

  async listCustomFoods(): Promise<CustomFood[]> {
    const { data, error } = await this.client
      .from('custom_foods')
      .select()
      .order('name')
    if (error) throw error
    return data
  }

  async addCustomFood(input: NewCustomFood): Promise<CustomFood> {
    const profile = await this.getMyProfile()
    if (!profile?.family_id) throw new Error('no_family')
    const { data, error } = await this.client
      .from('custom_foods')
      .insert({ ...input, family_id: profile.family_id })
      .select()
      .single()
    if (error) throw error
    return data
  }

  async updateCustomFood(id: string, patch: Partial<CustomFood>): Promise<CustomFood> {
    const { data, error } = await this.client
      .from('custom_foods')
      .update(patch)
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return data
  }

  async deleteCustomFood(id: string): Promise<void> {
    const { error } = await this.client.from('custom_foods').delete().eq('id', id)
    if (error) throw error
  }

  // -- gamification ---------------------------------------------------------

  async listFamilyBadges(): Promise<Badge[]> {
    const { data, error } = await this.client.from('badges').select()
    if (error) throw error
    return data
  }

  async awardBadge(profileId: string, badgeType: string, earnedAt?: string): Promise<Badge | null> {
    const { data, error } = await this.client
      .from('badges')
      .upsert(
        { profile_id: profileId, badge_type: badgeType, ...(earnedAt ? { earned_at: earnedAt } : {}) },
        { onConflict: 'profile_id,badge_type', ignoreDuplicates: true },
      )
      .select()
      .maybeSingle()
    if (error) throw error
    return data // null when it already existed
  }

  async getWeeklyChallenge(weekStart: string): Promise<WeeklyChallenge | null> {
    const { data, error } = await this.client
      .from('weekly_challenges')
      .select()
      .eq('week_start', weekStart)
      .maybeSingle()
    if (error) throw error
    return data
  }

  async upsertWeeklyChallenge(
    weekStart: string,
    challengeType: string,
  ): Promise<WeeklyChallenge> {
    const profile = await this.getMyProfile()
    if (!profile?.family_id) throw new Error('no_family')
    const { data, error } = await this.client
      .from('weekly_challenges')
      .upsert(
        {
          family_id: profile.family_id,
          week_start: weekStart,
          challenge_type: challengeType,
        },
        { onConflict: 'family_id,week_start', ignoreDuplicates: true },
      )
      .select()
      .maybeSingle()
    if (error) throw error
    if (data) return data
    const existing = await this.getWeeklyChallenge(weekStart)
    if (!existing) throw new Error('challenge_upsert_failed')
    return existing
  }

  async completeWeeklyChallenge(id: string): Promise<WeeklyChallenge> {
    const { data, error } = await this.client
      .from('weekly_challenges')
      .update({ completed: true, completed_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return data
  }

  // -- stripgame story progress ---------------------------------------------

  async listStoryProgress(): Promise<StoryProgress[]> {
    const { data, error } = await this.client.from('story_progress').select()
    if (error) throw error
    return data
  }

  async upsertStoryProgress(input: StoryProgressUpsert): Promise<StoryProgress> {
    const profile = await this.getMyProfile()
    if (!profile?.family_id) throw new Error('no_family')
    const { data, error } = await this.client
      .from('story_progress')
      .upsert(
        {
          family_id: profile.family_id,
          profile_id: input.profile_id,
          season_id: input.season_id,
          chapter_id: input.chapter_id,
          level_id: input.level_id,
          completed_at: input.completed_at ?? null,
          stars_earned: input.stars_earned,
          bolts_found: input.bolts_found,
          attempts: input.attempts,
          best_time_ms: input.best_time_ms ?? null,
        },
        { onConflict: 'profile_id,season_id,chapter_id,level_id' },
      )
      .select()
      .single()
    if (error) throw error
    return data
  }

  // -- realtime -------------------------------------------------------------

  subscribe(familyId: string, onEvent: (e: FamilyDataEvent) => void, onLive?: () => void): Unsubscribe {
    const channel = this.client
      .channel(`family:${familyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'food_entries',
          filter: `family_id=eq.${familyId}`,
        },
        (payload) => {
          onEvent({
            table: 'food_entries',
            type: payload.eventType as FamilyDataEvent['type'],
            row: (payload.eventType === 'DELETE'
              ? payload.old
              : payload.new) as FoodEntry,
          })
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
          filter: `family_id=eq.${familyId}`,
        },
        (payload) => {
          onEvent({
            table: 'profiles',
            type: payload.eventType as FamilyDataEvent['type'],
            row: (payload.eventType === 'DELETE'
              ? payload.old
              : payload.new) as Profile,
          })
        },
      )
      .on(
        'postgres_changes',
        // badges has no family_id column; RLS-filtered rows arrive for the
        // family members visible to this user.
        { event: '*', schema: 'public', table: 'badges' },
        (payload) => {
          onEvent({
            table: 'badges',
            type: payload.eventType as FamilyDataEvent['type'],
            row: (payload.eventType === 'DELETE'
              ? payload.old
              : payload.new) as Badge,
          })
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'story_progress',
          filter: `family_id=eq.${familyId}`,
        },
        (payload) => {
          onEvent({
            table: 'story_progress',
            type: payload.eventType as FamilyDataEvent['type'],
            row: (payload.eventType === 'DELETE'
              ? payload.old
              : payload.new) as StoryProgress,
          })
        },
      )
      .on(
        'postgres_changes',
        // No family filter: a removed row only carries its id. RLS keeps the rest out.
        { event: '*', schema: 'public', table: 'custom_foods' },
        (payload) => {
          onEvent({
            table: 'custom_foods',
            type: payload.eventType as FamilyDataEvent['type'],
            row: (payload.eventType === 'DELETE' ? payload.old : payload.new) as CustomFood,
          })
        },
      )
      // The database joins in later than the line itself, seconds later when nobody
      // was connected for a while. What was logged in between never comes by.
      .on('system', {}, (m: { extension?: string; status?: string }) => {
        if (m.extension === 'postgres_changes' && m.status === 'ok') onLive?.()
      })
      .subscribe((status) => {
        // Also after a phone slept or lost its connection for a while.
        if (status === 'SUBSCRIBED') onLive?.()
      })

    return () => {
      void this.client.removeChannel(channel)
    }
  }

  // -- storage --------------------------------------------------------------

  async uploadLabelPhoto(familyId: string, blob: Blob): Promise<string | null> {
    const path = `${familyId}/${crypto.randomUUID()}.jpg`
    const { error } = await this.client.storage
      .from('label-photos')
      .upload(path, blob, { contentType: 'image/jpeg' })
    if (error) return null
    const { data } = await this.client.storage
      .from('label-photos')
      .createSignedUrl(path, 60 * 60 * 24 * 365)
    return data?.signedUrl ?? null
  }
}
