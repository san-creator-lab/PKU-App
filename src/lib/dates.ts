/** Local-timezone date helpers. All app "days" are the device's local days. */

export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

export interface Period {
  from: string
  to: string
}

/** The last `days` days, today included. */
export const lastDays = (days: number, today = todayISO()): Period => ({ from: addDays(today, 1 - days), to: today })

/** Monday of the week containing the given date (ISO week start). */
export function weekStartISO(iso: string = todayISO()): string {
  const d = new Date(`${iso}T12:00:00`)
  const dow = (d.getDay() + 6) % 7 // 0 = Monday
  d.setDate(d.getDate() - dow)
  return toISODate(d)
}

export function formatDateNL(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('nl-NL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}

export function formatShortNL(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('nl-NL', {
    day: 'numeric',
    month: 'short',
  })
}

export function formatTimeNL(timestamptz: string): string {
  return new Date(timestamptz).toLocaleTimeString('nl-NL', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Clock time of a log, or null when it was filled in on a later day: then the
 * stored moment says nothing about when it was eaten.
 */
export function logTime(entry: { date: string; created_at: string }): string | null {
  return toISODate(new Date(entry.created_at)) === entry.date ? formatTimeNL(entry.created_at) : null
}
