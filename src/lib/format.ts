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
