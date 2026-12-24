import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { SessionInfo } from '@/lib/backend/types'

/**
 * Last known family data on this device. With the hosted backend the app would
 * otherwise show the sign-in screen when it is opened without internet; now it
 * opens where it was, and logs wait in the outbox. Removed on sign-out.
 */
export interface Snapshot<S> {
  session: SessionInfo
  state: S
}

interface SnapshotDB extends DBSchema {
  last: { key: 'family'; value: Snapshot<unknown> }
}

let database: Promise<IDBPDatabase<SnapshotDB>> | null = null
const db = () =>
  (database ??= openDB<SnapshotDB>('hero-fuel-snapshot', 1, {
    upgrade(d) {
      d.createObjectStore('last')
    },
  }))

export async function saveSnapshot<S>(snapshot: Snapshot<S>): Promise<void> {
  await (await db()).put('last', snapshot as Snapshot<unknown>, 'family').catch(() => undefined)
}

export async function readSnapshot<S>(): Promise<Snapshot<S> | null> {
  try {
    return ((await (await db()).get('last', 'family')) as Snapshot<S> | undefined) ?? null
  } catch {
    return null
  }
}

export async function clearSnapshot(): Promise<void> {
  await (await db()).delete('last', 'family').catch(() => undefined)
}
