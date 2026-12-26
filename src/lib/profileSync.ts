import type { Profile } from '@/lib/backend/types'
import { rebase, type Since } from '@/lib/profileMerge'

/** Timestamp in microseconds, so rows written in the same millisecond still order. */
function stamp(iso: string | null | undefined): number {
  const ms = Date.parse(iso ?? '')
  const fraction = /\.(\d+)/.exec(iso ?? '')?.[1] ?? ''
  return ms * 1000 + Number(fraction.padEnd(6, '0').slice(3, 6))
}

interface Write {
  ticket: number
  patch: Partial<Profile>
  since: Since
  /** Waiting in the offline outbox instead of on a response. */
  queued: boolean
}

/**
 * Keeps realtime rows from undoing newer local changes. Every profile write is
 * echoed back; an echo of write 1 that lands after write 2 would otherwise put
 * the old gear back, and the next write would store that loss for good.
 */
export class ProfileSync {
  private writes = new Map<string, Write[]>()
  private seen = new Map<string, number>()
  private tickets = 0

  /** Call before sending a write. */
  begin(id: string, patch: Partial<Profile>, since: Since): number {
    const ticket = ++this.tickets
    this.writes.set(id, [...(this.writes.get(id) ?? []), { ticket, patch, since, queued: false }])
    return ticket
  }

  /**
   * The write was answered (`row`) or refused for good. Gives the row to show,
   * which may hold more than this device knew, or null when a newer one is up.
   */
  settle(id: string, ticket: number, row?: Profile): Profile | null {
    this.writes.set(id, (this.writes.get(id) ?? []).filter((w) => w.ticket !== ticket))
    if (!row || stamp(row.updated_at) < (this.seen.get(id) ?? 0)) return null
    this.see(row)
    return this.withOpen(row)
  }

  /** The write went to the outbox; it stays on top until `releaseQueued`. */
  queue(id: string, ticket: number): void {
    this.writes.set(id, (this.writes.get(id) ?? []).map((w) => (w.ticket === ticket ? { ...w, queued: true } : w)))
  }

  /** The outbox is empty: everything queued is stored. */
  releaseQueued(): void {
    for (const [id, writes] of this.writes) this.writes.set(id, writes.filter((w) => !w.queued))
  }

  /** The row to show: with open writes on top, or null when it is old news. */
  incoming(row: Profile): Profile | null {
    const known = this.seen.get(row.id)
    if (known !== undefined && stamp(row.updated_at) <= known) return null
    this.see(row)
    return this.withOpen(row)
  }

  /** What other devices stored, with what this one still has under way added to it. */
  private withOpen(row: Profile): Profile {
    return (this.writes.get(row.id) ?? []).reduce((acc, w) => ({ ...acc, ...rebase(acc, w.patch, w.since) }), row)
  }

  reset(): void {
    this.writes.clear()
    this.seen.clear()
  }

  private see(row: Profile): void {
    const at = stamp(row.updated_at)
    if (Number.isFinite(at)) this.seen.set(row.id, Math.max(at, this.seen.get(row.id) ?? 0))
  }
}
