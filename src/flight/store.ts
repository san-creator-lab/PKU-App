import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Assist } from './sim/hero'
import type { Tier } from './view/Stage'

/** Device-local flight settings, ghosts, pages and photos. Nothing leaves the device. */
export interface FlightSettings {
  assist: Assist
  /** 'auto' picks a tier and adapts. */
  quality: 'auto' | Tier
  /** Pull the stick down to climb. */
  invert: boolean
  /** Follow the pointer instead of a stick (mouse). */
  captions: boolean
  leftHanded: boolean
}

const KEY = 'hero-fuel-flight-settings'
const LOCAL = 'hero-fuel-flight-local'

export const DEFAULT_SETTINGS: FlightSettings = { assist: 'veel', quality: 'auto', invert: false, captions: true, leftHanded: false }

function read<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<T>) } : { ...fallback }
  } catch {
    return { ...fallback }
  }
}
function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // storage full or blocked: play on without saving
  }
}

export const loadSettings = (): FlightSettings => read(KEY, DEFAULT_SETTINGS)
export const saveSettings = (s: FlightSettings): void => write(KEY, s)

export interface FlightLocal {
  /** Found comic pages per profile. */
  pages: Record<string, number[]>
  /** Best style score per profile and mission. */
  style: Record<string, number>
  /** Tier that ran well last time. */
  tier: Tier | null
  seenIntro: boolean
  /** Daily mission done on this date per profile. */
  daily: Record<string, string>
}
const EMPTY: FlightLocal = { pages: {}, style: {}, tier: null, seenIntro: false, daily: {} }

export const loadLocal = (): FlightLocal => read(LOCAL, EMPTY)
export const patchLocal = (patch: Partial<FlightLocal>): FlightLocal => {
  const next = { ...loadLocal(), ...patch }
  write(LOCAL, next)
  return next
}

/** 10 Hz track: x, y, z, yaw, pitch, bank per sample. */
export interface GhostTrack {
  key: string
  name: string
  time: number
  samples: Float32Array
}

export interface PhotoRecord {
  id: string
  profileId: string
  createdAt: number
  title: string
  blob: Blob
}

interface FlightDB extends DBSchema {
  ghosts: { key: string; value: GhostTrack }
  photos: { key: string; value: PhotoRecord; indexes: { byProfile: string } }
}

let db: Promise<IDBPDatabase<FlightDB>> | null = null
const getDb = (): Promise<IDBPDatabase<FlightDB>> => {
  db ??= openDB<FlightDB>('hero-fuel-flight', 1, {
    upgrade(d) {
      d.createObjectStore('ghosts', { keyPath: 'key' })
      d.createObjectStore('photos', { keyPath: 'id' }).createIndex('byProfile', 'profileId')
    },
  })
  return db
}

export async function loadGhost(key: string): Promise<GhostTrack | null> {
  try {
    return (await (await getDb()).get('ghosts', key)) ?? null
  } catch {
    return null
  }
}

/** Keeps only the fastest flight per key. */
export async function saveGhost(track: GhostTrack): Promise<boolean> {
  try {
    const d = await getDb()
    const old = await d.get('ghosts', track.key)
    if (old && old.time <= track.time) return false
    await d.put('ghosts', track)
    return true
  } catch {
    return false
  }
}

export async function listPhotos(profileId: string): Promise<PhotoRecord[]> {
  try {
    const all = await (await getDb()).getAllFromIndex('photos', 'byProfile', profileId)
    return all.sort((a, b) => b.createdAt - a.createdAt)
  } catch {
    return []
  }
}

const PHOTO_LIMIT = 24

export async function savePhoto(photo: PhotoRecord): Promise<boolean> {
  try {
    const d = await getDb()
    await d.put('photos', photo)
    const all = (await d.getAllFromIndex('photos', 'byProfile', photo.profileId)).sort((a, b) => b.createdAt - a.createdAt)
    await Promise.all(all.slice(PHOTO_LIMIT).map((p) => d.delete('photos', p.id)))
    return true
  } catch {
    return false
  }
}

export async function deletePhoto(id: string): Promise<void> {
  try {
    await (await getDb()).delete('photos', id)
  } catch {
    // nothing to clean up
  }
}

/** The same child under a new account: photos and ghosts move along on this device. */
export async function adopt(fromHero: string, toHero: string): Promise<void> {
  try {
    const d = await getDb()
    for (const photo of await d.getAllFromIndex('photos', 'byProfile', fromHero)) {
      await d.put('photos', { ...photo, profileId: toHero })
    }
    for (const ghost of await d.getAll('ghosts')) {
      if (!ghost.key.startsWith(`${fromHero}:`)) continue
      await saveGhost({ ...ghost, key: `${toHero}:${ghost.key.slice(fromHero.length + 1)}` })
    }
  } catch {
    // only souvenirs: the diary itself has already moved
  }
}
