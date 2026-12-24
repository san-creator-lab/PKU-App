import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && anonKey)

/** A connection that hangs is no connection: after this long the outbox takes over. */
const REQUEST_TIMEOUT_MS = 20_000

const patientFetch: typeof fetch = (input, init) => {
  const target = input instanceof Request ? input.url : String(input)
  // Photos and label reading may take their time.
  if (!target.includes('/rest/v1/') || init?.signal || typeof AbortSignal.timeout !== 'function') {
    return fetch(input, init)
  }
  return fetch(input, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
}

/**
 * Typed Supabase client. `null` when no keys are configured — the app then
 * runs on the keyless LocalBackend (see src/lib/backend/). Sessions persist
 * in localStorage so the hero's device never has to re-log.
 */
export const supabase: SupabaseClient<Database> | null = supabaseConfigured
  ? createClient<Database>(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
      global: { fetch: patientFetch },
    })
  : null
