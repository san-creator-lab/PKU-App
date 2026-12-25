/**
 * What each log of today gave, kept on this device. Taking a log back also
 * takes back exactly that, so a mistake costs nothing and earns nothing.
 */

export interface Grant {
  xp: number
  coins: number
  tokens: number
  /** Daily missions that were paid out together with this log. */
  missions: string[]
  crit: boolean
}

interface Book {
  day: string
  grants: Record<string, Grant>
  /** Luck of a log that was taken back: the next log gets the same roll. */
  roll?: boolean
}

const KEY = 'hero-fuel-grants'

function read(day: string): Book {
  try {
    const book = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Book | null
    if (book?.day === day && book.grants) return book
  } catch {
    // private mode or damaged: rewards then simply stay
  }
  return { day, grants: {} }
}

function write(book: Book): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(book))
  } catch {
    // see read()
  }
}

export function keepGrant(day: string, plate: string, grant: Grant): void {
  const book = read(day)
  write({ day, grants: { ...book.grants, [plate]: grant } })
}

/** The grant of a log that is taken back, once. */
export function takeGrant(day: string, plate: string): Grant | null {
  const { grants } = read(day)
  const { [plate]: grant, ...rest } = grants
  if (!grant) return null
  write({ day, grants: rest, roll: grant.crit })
  return grant
}

/** Whether a new log is a lucky one. Undo and try again does not roll again. */
export function rollCrit(day: string, chance: number): boolean {
  return read(day).roll ?? Math.random() < chance
}
