import { describe, expect, it } from 'vitest'
import { decodeRow, hasValidChecksum } from '../ean'

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const R = L.map((c) => [...c].map((b) => (b === '1' ? '0' : '1')).join(''))
const G = R.map((c) => [...c].reverse().join(''))
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']

function modules(code: string): string {
  const d = [...code].map(Number)
  if (code.length === 8) {
    return `101${d.slice(0, 4).map((n) => L[n]).join('')}01010${d.slice(4).map((n) => R[n]).join('')}101`
  }
  const left = d.slice(1, 7).map((n, i) => (PARITY[d[0]][i] === 'L' ? L : G)[n]).join('')
  return `101${left}01010${d.slice(7).map((n) => R[n]).join('')}101`
}

/** Render a barcode to a pixel row with blur, noise and a light gradient. */
function row(code: string, px: number, opts: { noise?: number; blur?: number; shade?: number } = {}): number[] {
  const bits = `${'0'.repeat(12)}${modules(code)}${'0'.repeat(12)}`
  const n = Math.round(bits.length * px)
  const sharp = Array.from({ length: n }, (_, i) => (bits[Math.min(bits.length - 1, Math.floor(i / px))] === '1' ? 40 : 215))
  const r = opts.blur ?? 0
  let seed = 7
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  return sharp.map((_, i) => {
    let sum = 0
    let count = 0
    for (let k = Math.max(0, i - r); k <= Math.min(n - 1, i + r); k++) {
      sum += sharp[k]
      count++
    }
    return sum / count - (i / n) * (opts.shade ?? 0) + random() * (opts.noise ?? 0)
  })
}

const CODES = ['8715700407760', '5411188112709', '5016533101010', '5202390015984', '7622210449283', '0012345678905']

describe('ean', () => {
  it('checks the control digit', () => {
    expect(hasValidChecksum('8715700407760')).toBe(true)
    expect(hasValidChecksum('8715700407761')).toBe(false)
    expect(hasValidChecksum('96385074')).toBe(true)
    expect(hasValidChecksum('12')).toBe(false)
  })

  it.each(CODES)('reads %s from a sharp row', (code) => {
    expect(hasValidChecksum(code)).toBe(true)
    expect(decodeRow(row(code, 4))).toBe(code)
  })

  it('reads codes at odd sizes, blurred, noisy and with a shadow', () => {
    for (const px of [2.3, 3.7, 6.1, 9.4]) {
      expect(decodeRow(row(CODES[0], px, { blur: Math.floor(px / 3), noise: 9, shade: 70 }))).toBe(CODES[0])
    }
  })

  it('reads a pack that is held upside down', () => {
    expect(decodeRow(row(CODES[4], 5).reverse())).toBe(CODES[4])
  })

  it('reads the short EAN-8', () => {
    expect(decodeRow(row('96385074', 4))).toBe('96385074')
  })

  it('stays silent on noise and on half a code', () => {
    let seed = 3
    const noise = Array.from({ length: 1200 }, () => (seed = (seed * 48271) % 2147483647) % 256)
    expect(decodeRow(noise)).toBeNull()
    const full = row(CODES[0], 4)
    expect(decodeRow(full.slice(0, full.length / 2))).toBeNull()
  })
})
