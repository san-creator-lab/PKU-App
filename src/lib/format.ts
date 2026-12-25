/** Dutch one-decimal number: 3.14 → "3,1". */
export function nl1(value: number): string {
  return value.toFixed(1).replace('.', ',')
}

/** Dutch number without a needless ",0": 8 → "8", 7.5 → "7,5". */
export function nlShort(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : nl1(rounded)
}

/** Parses a typed decimal with comma or point; NaN when it is not a number. */
export function parseDecimal(text: string): number {
  const clean = text.trim().replace(',', '.')
  return clean === '' ? Number.NaN : Number(clean)
}

/** Exact fuel for parents: 1.3 → "1,3", 0.04 → "0,04", 2 → "2,0". */
export function nl2(value: number): string {
  const cents = Math.round(value * 100)
  return (cents / 100).toFixed(cents % 10 === 0 ? 1 : 2).replace('.', ',')
}

/** "jam", "jam en kaas", "jam, kaas en banaan". */
export const listNL = (words: readonly string[]): string =>
  words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} en ${words[words.length - 1]}`
