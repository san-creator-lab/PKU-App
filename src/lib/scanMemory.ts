import type { PlateFood } from './plate'

/**
 * What was scanned on this device before, corrections included. The second
 * scan of the same pack is instant, works without internet and already has the
 * right value. Stays on the device; the family shares products via the handbook.
 */
export interface ScannedProduct {
  code: string
  name: string
  per100: number
  perServing: number
  serving: string
  emoji?: string | null
}

export const SCAN_MEMORY_KEY = 'hero-fuel-scans'
const MAX = 200

function read(): ScannedProduct[] {
  try {
    const list = JSON.parse(localStorage.getItem(SCAN_MEMORY_KEY) ?? '[]') as ScannedProduct[]
    return Array.isArray(list) ? list.filter((p) => p && typeof p.code === 'string' && Number.isFinite(p.perServing)) : []
  } catch {
    return []
  }
}

export const recallScan = (code: string): ScannedProduct | null => read().find((p) => p.code === code) ?? null

/** Newest first, so the scanner can offer the last ones again. */
export const recentScans = (count: number): ScannedProduct[] => read().slice(0, count)

export function rememberScan(code: string, food: PlateFood): void {
  const { name, per100, perServing, serving, emoji } = food
  try {
    localStorage.setItem(
      SCAN_MEMORY_KEY,
      JSON.stringify([{ code, name, per100, perServing, serving, emoji: emoji ?? null }, ...read().filter((p) => p.code !== code)].slice(0, MAX)),
    )
  } catch {
    // full or blocked storage: the next scan simply asks the internet again
  }
}
