/**
 * Small EAN-13 / EAN-8 / UPC-A reader for one row of pixels. Safari has no
 * `BarcodeDetector`, so without this the scanner could never read a barcode on
 * an iPad or iPhone. Pure functions; camera handling lives in `barcodeReader`.
 */

/** Bar widths per digit (left-hand odd parity); reversed they are even parity. */
const DIGITS: ReadonlyArray<readonly number[]> = [
  [3, 2, 1, 1],
  [2, 2, 2, 1],
  [2, 1, 2, 2],
  [1, 4, 1, 1],
  [1, 1, 3, 2],
  [1, 2, 3, 1],
  [1, 1, 1, 4],
  [1, 3, 1, 2],
  [1, 2, 1, 3],
  [3, 1, 1, 2],
]

/** Parity of the six left digits encodes the first digit; O = odd, E = even. */
const FIRST_DIGIT = [
  'OOOOOO',
  'OOEOEE',
  'OOEEOE',
  'OOEEEO',
  'OEOOEE',
  'OEEOOE',
  'OEEEOO',
  'OEOEOE',
  'OEOEEO',
  'OEEOEO',
]

/** Largest summed deviation (in modules) at which a digit still counts. */
const MAX_DIGIT_ERROR = 1.6
const MAX_GUARD_ERROR = 0.75

export function hasValidChecksum(code: string): boolean {
  if (!/^\d{8}$|^\d{13}$/.test(code)) return false
  const digits = [...code].map(Number)
  const check = digits.pop()!
  const sum = digits
    .reverse()
    .reduce((total, digit, i) => total + digit * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === check
}

/** Alternating run lengths of a row, starting with a light run (maybe 0). */
export function toRuns(row: ArrayLike<number>): number[] {
  const n = row.length
  const sums = new Float64Array(n + 1)
  for (let i = 0; i < n; i++) sums[i + 1] = sums[i] + row[i]
  // Local threshold: copes with shadows and reflections across the pack.
  const radius = Math.max(12, Math.round(n / 14))
  const runs: number[] = []
  let dark = false
  let length = 0
  for (let i = 0; i < n; i++) {
    const from = Math.max(0, i - radius)
    const to = Math.min(n, i + radius + 1)
    const mean = (sums[to] - sums[from]) / (to - from)
    const isDark = row[i] < mean - 6
    if (isDark === dark) length++
    else {
      runs.push(length)
      dark = isDark
      length = 1
    }
  }
  runs.push(length)
  return runs
}

function guardOk(runs: readonly number[], start: number, count: number, module: number): boolean {
  for (let i = start; i < start + count; i++) {
    if (Math.abs(runs[i] / module - 1) > MAX_GUARD_ERROR) return false
  }
  return true
}

function readDigit(runs: readonly number[], start: number, allowEven: boolean): { digit: number; even: boolean } | null {
  const w = [runs[start], runs[start + 1], runs[start + 2], runs[start + 3]]
  const total = w[0] + w[1] + w[2] + w[3]
  let best: { digit: number; even: boolean } | null = null
  let bestError = MAX_DIGIT_ERROR
  for (let digit = 0; digit < 10; digit++) {
    for (const even of allowEven ? [false, true] : [false]) {
      let error = 0
      for (let i = 0; i < 4; i++) {
        error += Math.abs((w[i] / total) * 7 - DIGITS[digit][even ? 3 - i : i])
      }
      if (error < bestError) {
        bestError = error
        best = { digit, even }
      }
    }
  }
  return best
}

/** Read a code whose first bar is `runs[start]`; `half` = digits per side. */
function readAt(runs: readonly number[], start: number, half: 6 | 4): string | null {
  const count = 3 + half * 4 + 5 + half * 4 + 3
  if (start + count > runs.length) return null
  let width = 0
  for (let i = start; i < start + count; i++) width += runs[i]
  const module = width / (half * 14 + 11)
  if (module < 1) return null
  // Quiet zone on both sides keeps text and other stripes out.
  if (runs[start - 1] < module * 4) return null
  if (start + count < runs.length && runs[start + count] < module * 4) return null
  const middle = start + 3 + half * 4
  if (
    !guardOk(runs, start, 3, module) ||
    !guardOk(runs, middle, 5, module) ||
    !guardOk(runs, middle + 5 + half * 4, 3, module)
  ) {
    return null
  }
  let digits = ''
  let parity = ''
  for (let i = 0; i < half; i++) {
    const read = readDigit(runs, start + 3 + i * 4, half === 6)
    if (!read) return null
    digits += read.digit
    parity += read.even ? 'E' : 'O'
  }
  for (let i = 0; i < half; i++) {
    const read = readDigit(runs, middle + 5 + i * 4, false)
    if (!read) return null
    digits += read.digit
  }
  if (half === 6) {
    const first = FIRST_DIGIT.indexOf(parity)
    if (first < 0) return null
    digits = first + digits
  }
  return hasValidChecksum(digits) ? digits : null
}

function readRuns(runs: readonly number[]): string | null {
  // Odd indexes are dark runs.
  for (let start = 1; start < runs.length; start += 2) {
    const code = readAt(runs, start, 6) ?? readAt(runs, start, 4)
    if (code) return code
  }
  return null
}

/** Decode one luminance row (0 = black, 255 = white), also when upside down. */
export function decodeRow(row: ArrayLike<number>): string | null {
  const runs = toRuns(row)
  if (runs.length < 43) return null
  const forward = readRuns(runs)
  if (forward) return forward
  const reversed = [...runs].reverse()
  // Keep "even index = light" after reversing.
  if (runs.length % 2 === 0) reversed.unshift(0)
  return readRuns(reversed)
}
