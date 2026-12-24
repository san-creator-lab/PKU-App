import { describe, expect, it } from 'vitest'
import type { MealType } from '../backend/types'
import { fitsToday, logRewardPreview, previewLog } from '../preview'

describe('previewLog', () => {
  it('fits easily and says what is left', () => {
    const p = previewLog(3.1, 1.3, 8)
    expect(p).toMatchObject({ total: 4.4, fits: true, remaining: 3.6, zone: 'green' })
    expect(p.text).toBe('Past! Gestreept komt erbij. Daarna nog 3,6 over.')
  })

  it('enters the caution zone and still fits', () => {
    const p = previewLog(3.1, 3.6, 8)
    expect(p).toMatchObject({ total: 6.7, fits: true, zone: 'yellow' })
    expect(p.text).toContain('Daarna nog 1,3 over.')
  })

  it('goes over the tank with calm text, never a block', () => {
    const p = previewLog(6.7, 2.3, 8)
    expect(p).toMatchObject({ total: 9, fits: false, remaining: 0, zone: 'over' })
    expect(p.text).toBe('Dit gaat over je tank. Kijk even samen met papa of mama.')
    expect(p.text).not.toMatch(/eiwit|gram|fout|te veel/i)
  })

  it('follows a budget other than 8', () => {
    expect(previewLog(3.1, 3.6, 12)).toMatchObject({ zone: 'green', remaining: 5.3 })
    expect(previewLog(3.1, 3.6, 6.5)).toMatchObject({ zone: 'over', fits: false })
    expect(previewLog(4, 1.25, 6)).toMatchObject({ total: 5.25, zone: 'red', fits: true })
  })

  it('treats exactly full as fitting despite floating point sums', () => {
    const drift = 0.1 + 0.2 + 7.5 // 7.800000000000001
    const p = previewLog(drift, 0.2, 8)
    expect(p.total).toBe(8)
    expect(p.fits).toBe(true)
    expect(p.text).toBe('Past precies! Daarna is je tank vol.')
  })

  it('handles food without fuel', () => {
    expect(previewLog(2, 0, 8).text).toBe('Nog 6,0 over voor vandaag.')
  })
})

describe('fitsToday', () => {
  it('labels per portion against what is already in the tank', () => {
    expect(fitsToday(0, 8, 8)).toBe(true)
    expect(fitsToday(5, 3.1, 8)).toBe(false)
    expect(fitsToday(7.9, 0, 8)).toBe(true)
    expect(fitsToday(8.4, 0, 8)).toBe(false)
  })
})

describe('logRewardPreview', () => {
  const stamped = new Set<MealType>(['breakfast', 'snack'])

  it('counts the next stamp and names the power it switches on', () => {
    expect(logRewardPreview({ source: 'library', meal: 'dinner', stamped, tokens: 2 })).toEqual({
      xp: 10,
      stamp: 3,
      tokens: 1,
      power: { id: 'magnet', name: 'Magneet' },
    })
  })

  it('pays for a whole plate, but not for an endless list', () => {
    const plate = (count: number) => logRewardPreview({ source: 'library', meal: 'dinner', stamped, tokens: 1, count })
    expect([plate(1).tokens, plate(3).tokens, plate(9).tokens]).toEqual([1, 3, 3])
    expect(plate(9).xp).toBe(plate(3).xp)
    expect(logRewardPreview({ source: 'library', meal: 'dinner', stamped, tokens: 4, count: 3 }).tokens).toBe(1)
  })

  it('promises no stamp, power or token that will not be granted', () => {
    expect(logRewardPreview({ source: 'scan', meal: 'snack', stamped, tokens: 5 })).toEqual({
      xp: 25,
      stamp: null,
      tokens: 0,
      power: null,
    })
  })
})
