export const QTY_CHIPS = [0.5, 1, 1.5, 2]
export const SCALE_CHIPS = [30, 50, 100, 150]
export const QTY_MAX = 10

export function qtyLabel(q: number): string {
  const whole = Math.floor(q)
  if (q === whole) return String(whole)
  return whole === 0 ? '½' : `${whole}½`
}

export function portionLabel(q: number): string {
  return `${qtyLabel(q)} ${q > 1 ? 'porties' : 'portie'}`
}

/** Kitchen scale steps of 5 g, landing on round numbers. */
export function stepWeight(weight: number, dir: 1 | -1): number {
  const next = dir > 0 ? Math.floor(weight / 5) * 5 + 5 : Math.ceil(weight / 5) * 5 - 5
  return Math.min(2000, Math.max(5, next))
}
