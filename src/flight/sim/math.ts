/** Small math kit shared by the flight simulation and its 3D view. */

export const TAU = Math.PI * 2

export const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
export const smoothstep = (lo: number, hi: number, v: number): number => {
  const t = clamp01((v - lo) / (hi - lo))
  return t * t * (3 - 2 * t)
}

/** Frame-rate independent exponential approach. */
export const damp = (current: number, target: number, rate: number, dt: number): number =>
  target + (current - target) * Math.exp(-rate * dt)

/** Wraps an angle to (-PI, PI]. */
export function wrapAngle(a: number): number {
  let r = a % TAU
  if (r > Math.PI) r -= TAU
  if (r <= -Math.PI) r += TAU
  return r
}

/** Deterministic PRNG so every device builds the exact same city. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

function hash2(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Smooth 2D value noise in [0, 1]. */
export function noise2(x: number, y: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  return lerp(
    lerp(hash2(xi, yi), hash2(xi + 1, yi), u),
    lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u),
    v,
  )
}

export function fbm(x: number, y: number, octaves = 4): number {
  let sum = 0
  let amp = 0.5
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x, y) * amp
    norm += amp
    amp *= 0.5
    x = x * 2.03 + 17.1
    y = y * 2.03 - 9.7
  }
  return sum / norm
}

export interface Vec3 {
  x: number
  y: number
  z: number
}

export const v3 = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z })
export const dist3 = (a: Vec3, b: Vec3): number =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
export const dist2 = (ax: number, az: number, bx: number, bz: number): number =>
  Math.hypot(ax - bx, az - bz)

/** Distance from point p to segment ab in the ground plane. */
export function segDist2(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax
  const dz = bz - az
  const len = dx * dx + dz * dz
  const t = len === 0 ? 0 : clamp01(((px - ax) * dx + (pz - az) * dz) / len)
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t))
}

export function polylineDist2(px: number, pz: number, pts: ReadonlyArray<readonly [number, number]>): number {
  let best = Infinity
  for (let i = 0; i < pts.length - 1; i++) {
    best = Math.min(best, segDist2(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]))
  }
  return best
}

/** Centripetal-ish Catmull-Rom sample on an open or closed point list. */
export function catmull(points: ReadonlyArray<Vec3>, t: number, closed: boolean): Vec3 {
  const n = points.length
  const segs = closed ? n : n - 1
  const s = closed ? ((t % 1) + 1) % 1 : clamp01(t)
  const f = s * segs
  let i = Math.floor(f)
  if (i >= segs) i = segs - 1
  const u = f - i
  const at = (k: number): Vec3 =>
    closed ? points[((k % n) + n) % n] : points[clamp(k, 0, n - 1)]
  const p0 = at(i - 1)
  const p1 = at(i)
  const p2 = at(i + 1)
  const p3 = at(i + 2)
  const u2 = u * u
  const u3 = u2 * u
  const c = (a: number, b: number, d: number, e: number): number =>
    0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u2 + (3 * b - a - 3 * d + e) * u3)
  return v3(c(p0.x, p1.x, p2.x, p3.x), c(p0.y, p1.y, p2.y, p3.y), c(p0.z, p1.z, p2.z, p3.z))
}

/** Arc-length resampled path: evenly spaced points with tangents. */
export class Path {
  readonly points: Vec3[] = []
  readonly cumulative: number[] = []
  readonly length: number
  readonly closed: boolean

  constructor(control: ReadonlyArray<Vec3>, closed = false, samplesPerSegment = 24) {
    this.closed = closed
    const count = (closed ? control.length : control.length - 1) * samplesPerSegment
    let total = 0
    let prev: Vec3 | null = null
    for (let i = 0; i <= count; i++) {
      const p = catmull(control, i / count, closed && i < count)
      if (prev) total += dist3(prev, p)
      this.points.push(p)
      this.cumulative.push(total)
      prev = p
    }
    this.length = total
  }

  at(distance: number): Vec3 {
    const d = this.closed
      ? ((distance % this.length) + this.length) % this.length
      : clamp(distance, 0, this.length)
    let lo = 0
    let hi = this.cumulative.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (this.cumulative[mid] <= d) lo = mid
      else hi = mid
    }
    const span = this.cumulative[hi] - this.cumulative[lo] || 1
    const t = (d - this.cumulative[lo]) / span
    const a = this.points[lo]
    const b = this.points[hi]
    return v3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t))
  }

  tangent(distance: number): Vec3 {
    const a = this.at(distance - 1.5)
    const b = this.at(distance + 1.5)
    const len = dist3(a, b) || 1
    return v3((b.x - a.x) / len, (b.y - a.y) / len, (b.z - a.z) / len)
  }

  /** Distance along the path closest to `p`, searched around `hint` when given. */
  project(p: Vec3, hint?: number, window = 220): { distance: number; offset: number } {
    let best = Infinity
    let bestD = 0
    for (let i = 0; i < this.points.length; i++) {
      const c = this.cumulative[i]
      if (hint !== undefined) {
        let gap = Math.abs(c - hint)
        if (this.closed) gap = Math.min(gap, this.length - gap)
        if (gap > window) continue
      }
      const d = dist3(p, this.points[i])
      if (d < best) {
        best = d
        bestD = c
      }
    }
    return { distance: bestD, offset: best }
  }
}
