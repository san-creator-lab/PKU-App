import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && anonKey)

/** A connection that hangs is no connection: after this long the outbox takes over. */
const REQUEST_TIMEOUT_MS = 20_000

/** Busy, restarting or out of reach: says nothing about the request itself. */
const isAway = (status: number) => status === 429 || (status > 500 && status !== 501)

const patientFetch: typeof fetch = async (input, init) => {
  const target = input instanceof Request ? input.url : String(input)
  if (target.includes('/auth/v1/token?grant_type=refresh_token')) {
    const answer = await fetch(input, init)
    // The auth client throws the sign-in away on a 429, but keeps it on a 503.
    return answer.status === 429 ? new Response(null, { status: 503 }) : answer
  }
  // Photos and label reading may take their time.
  if (!target.includes('/rest/v1/')) return fetch(input, init)
  const patient = !init?.signal && typeof AbortSignal.timeout === 'function'
  const answer = await fetch(input, patient ? { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) } : init)
  // For the outbox and the start screen this is the same as no connection.
  if (isAway(answer.status)) throw new TypeError(`network: server answered ${answer.status}`)
  return answer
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
