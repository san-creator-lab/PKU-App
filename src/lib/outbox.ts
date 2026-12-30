import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Backend, FoodEntry, NewFoodEntry, Profile, StoryProgressUpsert } from './backend/types'
import type { Since } from './profileMerge'

/**
 * Offline outbox: writes kept in IndexedDB until the server has them, sent
 * FIFO, right away or on reconnect. Entries carry a client-generated
 * `client_id`, and the backends upsert on it, so retries are idempotent and
 * conflict resolution is last-write-wins on the server's updated_at.
 */

export type OutboxOp =
  /** Written by older versions; may still wait on a tablet. */
  | { kind: 'addEntry'; payload: NewFoodEntry }
  | { kind: 'addEntries'; payload: NewFoodEntry[] }
  | { kind: 'updateEntry'; id: string; patch: Partial<FoodEntry> }
  | { kind: 'deleteEntry'; id: string }
  | { kind: 'updateProfile'; id: string; patch: Partial<Profile>; since?: Since }
  | { kind: 'storyProgress'; payload: StoryProgressUpsert }

interface OutboxDB extends DBSchema {
  ops: { key: number; value: OutboxOp & { queuedAt: string } }
}

let dbPromise: Promise<IDBPDatabase<OutboxDB>> | null = null

function db() {
  dbPromise ??= openDB<OutboxDB>('hero-fuel-outbox', 1, {
    upgrade(database) {
      database.createObjectStore('ops', { autoIncrement: true })
    },
  })
  return dbPromise
}

export async function enqueue(op: OutboxOp): Promise<number> {
  return (await db()).add('ops', { ...op, queuedAt: new Date().toISOString() })
}

export async function pendingCount(): Promise<number> {
  return (await db()).count('ops')
}

/**
 * True for errors that mean "try again later" rather than "bad request".
 * Supabase hands back plain objects instead of Errors, so this reads the
 * message whatever the shape. Not being signed in (any more) counts too: a log
 * waits for the next sign-in, it is never thrown away. Visitors have no rights at
 * all on the tables, so that is what "permission denied for table" means here; a
 * refusal for somebody who is signed in names the row-level security policy.
 */
export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  if (err instanceof TypeError) return true // fetch() network failure
  const { message, code, status } = (err ?? {}) as { message?: unknown; code?: unknown; status?: unknown }
  if (typeof status === 'number' && (status === 0 || status === 429 || status >= 500)) return true
  if (code === 'PGRST301' || code === 'PGRST303') return true // expired token
  const msg = typeof message === 'string' ? message.toLowerCase() : ''
  return /fetch|network|timeout|timed out|abort|load failed|not_authenticated|permission denied for|jwt expired|service unavailable|bad gateway/.test(msg)
}

interface FlushResult {
  sent: number
  /** Stopped at a network failure: the rest is still queued. */
  blocked: boolean
}

let flushing: Promise<FlushResult> | null = null
/** Answers of the server that were a definite no, for whoever waits for that op. */
const refused = new Map<number, unknown>()
/** Rows the server gave back, for whoever waits for that op. */
const answers = new Map<number, unknown>()
/** Ops somebody waits for; the rest needs no answer. */
const awaited = new Set<number>()

/**
 * Sends what is queued, in order. Stops (keeping the rest) on the first
 * network failure; an op the server refuses for good is dropped.
 */
export function flush(backend: Backend): Promise<FlushResult> {
  // Reconnecting, waking up and pull-to-refresh can coincide: send once.
  flushing ??= sendAll(backend).finally(() => {
    flushing = null
  })
  return flushing
}

function send(backend: Backend, op: OutboxOp): Promise<unknown> {
  switch (op.kind) {
    case 'addEntries':
      return backend.addEntries(op.payload)
    case 'addEntry':
      return backend.addEntries([op.payload])
    case 'updateEntry':
      return backend.updateEntry(op.id, op.patch)
    case 'deleteEntry':
      return backend.deleteEntry(op.id)
    case 'updateProfile':
      return backend.updateProfile(op.id, op.patch, op.since)
    case 'storyProgress':
      return backend.upsertStoryProgress(op.payload)
  }
}

async function sendAll(backend: Backend): Promise<FlushResult> {
  const database = await db()
  let sent = 0
  // One at a time, so whatever is added meanwhile goes along in the same run.
  for (;;) {
    const cursor = await database.transaction('ops').store.openCursor()
    if (!cursor) return { sent, blocked: false }
    const { key, value: op } = cursor
    try {
      const answer = await send(backend, op)
      if (awaited.has(key)) answers.set(key, answer)
      sent++
    } catch (err) {
      if (isNetworkError(err)) return { sent, blocked: true }
      if (awaited.has(key)) refused.set(key, err)
    }
    await database.delete('ops', key)
  }
}

export interface Written {
  /** False: it waits on this device for a connection. */
  sent: boolean
  /** What the server gave back; missing when another tab sent it. */
  answer?: unknown
}

/**
 * Stores a change on this device first and then sends it, behind everything
 * that already waits. Closing the app halfway loses nothing, and an edit can
 * never overtake the log it belongs to. Throws when the server refuses it.
 */
export async function write(backend: Backend, op: OutboxOp): Promise<Written> {
  let key: number
  try {
    key = await enqueue(op)
  } catch {
    // no storage on this device: straight to the server
    return { sent: true, answer: await send(backend, op) }
  }
  awaited.add(key)
  try {
    for (;;) {
      const { blocked } = await flush(backend)
      if (refused.has(key)) throw refused.get(key)
      if ((await (await db()).getKey('ops', key)) === undefined) return { sent: true, answer: answers.get(key) }
      if (blocked) return { sent: false }
    }
  } finally {
    awaited.delete(key)
    refused.delete(key)
    answers.delete(key)
  }
}
