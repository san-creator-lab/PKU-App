import {
  clamp01,
  dist2,
  fbm,
  lerp,
  mulberry32,
  polylineDist2,
  segDist2,
  smoothstep,
  TAU,
  type Vec3,
} from './math'

/**
 * Deterministic layout of Bliksemstad: terrain height, water, streets,
 * buildings and colliders. Pure data without any rendering, so the mission
 * tests in Node fly through exactly the same city as the child does.
 *
 * World units are metres. +x = east, +z = south, +y = up. Sea level is y = 0.
 */

export type DistrictId =
  | 'stroomhuis'
  | 'havenbrug'
  | 'parkweide'
  | 'kometenplein'
  | 'wolkenpiek'
  | 'toren_duister'

export interface District {
  id: DistrictId
  name: string
  x: number
  z: number
  radius: number
  accent: string
}

export const DISTRICTS: District[] = [
  { id: 'stroomhuis', name: 'Het Stroomhuis', x: -760, z: 250, radius: 300, accent: '#FFD60A' },
  { id: 'havenbrug', name: 'De Havenbrug', x: 270, z: 780, radius: 330, accent: '#00A8E8' },
  { id: 'parkweide', name: 'De Parkweide', x: 790, z: 180, radius: 320, accent: '#2ECC71' },
  { id: 'kometenplein', name: 'Het Kometenplein', x: 0, z: 0, radius: 360, accent: '#8B5CF6' },
  { id: 'wolkenpiek', name: 'De Wolkenpiek', x: 120, z: -880, radius: 420, accent: '#FF9F1C' },
  { id: 'toren_duister', name: 'Toren van Dr. Duister', x: -1080, z: -860, radius: 230, accent: '#D92B2A' },
]

export const districtById = (id: DistrictId): District =>
  DISTRICTS.find((d) => d.id === id) ?? DISTRICTS[0]

export const WORLD_RADIUS = 1750
export const CEILING = 640
export const GROUND = 2.5

/** The hero's rooftop base: spawn point for free flight. */
export const BASE = { x: -150, z: 560, roof: 62 }

const RING_CANAL = 400
const CANAL_HALF = 13

export const RIVER: ReadonlyArray<readonly [number, number]> = [
  [60, -560],
  [-140, -500],
  [-250, -400],
  [-262, -302],
]
export const CONNECTOR: ReadonlyArray<readonly [number, number]> = [
  [205, 343],
  [252, 470],
  [270, 620],
]
export const CHANNEL = { x: 270, z0: 600, z1: 1500, half: 128 }
export const LAKE = { x: 850, z: 300, rx: 104, rz: 66 }
export const BRIDGE = { z: 790, x0: 60, x1: 480, deck: 34, pylon: 118 }

/** Signed coast distance: positive on land, negative at sea (approximate metres). */
export function coastDistance(x: number, z: number): number {
  const a = Math.atan2(z, x)
  const r = Math.hypot(x, z)
  const R =
    1120 +
    70 * Math.sin(2 * a + 0.7) +
    60 * Math.sin(3 * a + 2.1) +
    26 * Math.sin(7 * a) +
    12 * Math.sin(13 * a + 1)
  const main = R - r
  const channel =
    Math.hypot(Math.max(0, CHANNEL.z0 - z) * 1.1, x - CHANNEL.x) - CHANNEL.half
  const mainland = Math.min(main, channel)
  const tower = districtById('toren_duister')
  const ta = Math.atan2(z - tower.z, x - tower.x)
  const islet = 215 + 24 * Math.sin(4 * ta) + 14 * Math.sin(9 * ta + 2) - dist2(x, z, tower.x, tower.z)
  return Math.max(mainland, islet)
}

/** Water painted on land: ring canal, river, connector and the park lake. */
export function inlandWater(x: number, z: number): number {
  const ring = Math.abs(Math.hypot(x, z) - RING_CANAL) - CANAL_HALF
  const river = polylineDist2(x, z, RIVER) - 15
  const link = polylineDist2(x, z, CONNECTOR) - 20
  const lx = (x - LAKE.x) / LAKE.rx
  const lz = (z - LAKE.z) / LAKE.rz
  const lake = (Math.hypot(lx, lz) - 1) * LAKE.rz
  return Math.min(ring, river, link, lake)
}

export function terrainHeight(x: number, z: number): number {
  const coast = coastDistance(x, z)
  if (coast < -4) return 0
  let h = GROUND * clamp01((coast + 4) / 10)

  const peak = districtById('wolkenpiek')
  const pd = dist2(x, z, peak.x, peak.z)
  if (pd < 560) {
    const t = 1 - pd / 560
    const ridge = 1 - Math.abs(2 * fbm(x * 0.0062 + 3, z * 0.0062, 4) - 1)
    const angle = Math.atan2(z - peak.z, x - peak.x)
    const spur = 0.82 + 0.18 * Math.cos(angle * 5 + 0.6 + pd * 0.004)
    const body = Math.pow(t, 1.7) * 440
    h += body * lerp(spur * lerp(0.55, 1.12, ridge), 1.02, smoothstep(0.86, 1, t)) * smoothstep(0, 40, coast)
  }

  const tower = districtById('toren_duister')
  const td = dist2(x, z, tower.x, tower.z)
  if (td < 240) {
    const rock = Math.pow(1 - td / 240, 0.8)
    h += rock * (26 + 34 * fbm(x * 0.02, z * 0.02, 3))
  }

  const park = districtById('parkweide')
  const kd = dist2(x, z, park.x + 60, park.z - 130)
  if (kd < 230) h += Math.pow(1 - kd / 230, 2) * 34

  // dunes along the western shore
  if (x < -820 && coast > 0 && coast < 150 && z > -200) {
    h += 9 * Math.sin((coast / 150) * Math.PI) * fbm(x * 0.03, z * 0.03, 2)
  }
  return h
}

export type BuildingKind =
  | 'box'
  | 'deco'
  | 'round'
  | 'gable'
  | 'house'
  | 'hall'
  | 'container'

export interface Building {
  kind: BuildingKind
  x: number
  z: number
  y: number
  w: number
  d: number
  h: number
  rot: number
  color: number
  seed: number
  district: number
  /** Gable flavour for canal houses (0 stepped, 1 bell, 2 pointed). */
  variant: number
}

export interface Tree {
  x: number
  z: number
  y: number
  s: number
  kind: 0 | 1 | 2
}

/** Oriented box or vertical cylinder used by the flight collision response. */
export interface Collider {
  x: number
  z: number
  hw: number
  hd: number
  cos: number
  sin: number
  y0: number
  y1: number
  round: boolean
}

export interface Corridor {
  points: Vec3[]
  radius: number
}

export interface Lamp {
  x: number
  z: number
  y: number
  district: number
}

export interface WorldLayout {
  buildings: Building[]
  trees: Tree[]
  colliders: Collider[]
  lamps: Lamp[]
  grid: Map<number, number[]>
}

const CELL = 64
const cellKey = (cx: number, cz: number): number => (cx + 512) * 1024 + (cz + 512)

const DOWNTOWN_COLORS = [0xf4e7c3, 0xe9c46a, 0xe8a87c, 0x9ad1d4, 0xbfd7ea, 0xf2b5a7, 0xd8d3f0, 0xf6d186]
const CANAL_COLORS = [0xb5493a, 0xd9734e, 0xf1d9a7, 0x7c9a92, 0xe8b04b, 0x9c5a4a, 0xf4ede0, 0x5f7c9c, 0xc98b6b]
const SUBURB_COLORS = [0xf3e3c2, 0xe7b48f, 0xf7efe0, 0xc9d9c1, 0xe5cf9a, 0xd9907a]
const HARBOUR_COLORS = [0xd92b2a, 0x00a8e8, 0xffd60a, 0x2ecc71, 0xff9f1c, 0xf4ede0]

function districtIndexAt(x: number, z: number): number {
  let best = 3
  let score = Infinity
  DISTRICTS.forEach((d, i) => {
    const s = dist2(x, z, d.x, d.z) / d.radius
    if (s < score) {
      score = s
      best = i
    }
  })
  return best
}

/** Floating islands around the Wolkenpiek: x, y, z, radius. */
export const ISLE_SHAPES: ReadonlyArray<readonly [number, number, number, number]> = [
  [-190, 300, -760, 30],
  [-70, 356, -600, 22],
  [330, 330, -700, 34],
  [430, 290, -900, 24],
  [300, 420, -1060, 26],
  [-110, 402, -1090, 20],
]

/** Landmark volumes the hero can bump into. Visuals live in `view/landmarks.ts`. */
function landmarkColliders(): Collider[] {
  const box = (x: number, z: number, w: number, d: number, y0: number, y1: number, rot = 0): Collider => ({
    x, z, hw: w / 2, hd: d / 2, cos: Math.cos(rot), sin: Math.sin(rot), y0, y1, round: false,
  })
  const cyl = (x: number, z: number, r: number, y0: number, y1: number): Collider => ({
    x, z, hw: r, hd: r, cos: 1, sin: 0, y0, y1, round: true,
  })
  const tower = districtById('toren_duister')
  const peak = districtById('wolkenpiek')
  const ground = terrainHeight(tower.x, tower.z)
  const top = terrainHeight(peak.x, peak.z)
  return [
    // Stroomhuis: main hall, chimneys, cooling towers, coil tower
    box(-800, 210, 120, 62, 0, 34),
    cyl(-842, 172, 7, 0, 96),
    cyl(-812, 172, 7, 0, 96),
    cyl(-782, 172, 7, 0, 96),
    cyl(-900, 320, 34, 0, 82),
    cyl(-816, 360, 34, 0, 82),
    cyl(-690, 300, 11, 0, 132),
    // Havenbrug pylons (the deck itself is a thin box)
    box(BRIDGE.x0 + 80, BRIDGE.z, 12, 30, 0, BRIDGE.pylon),
    box(BRIDGE.x1 - 80, BRIDGE.z, 12, 30, 0, BRIDGE.pylon),
    box(CHANNEL.x, BRIDGE.z, BRIDGE.x1 - BRIDGE.x0, 20, BRIDGE.deck - 3, BRIDGE.deck + 2.5),
    // lighthouse
    cyl(CHANNEL.x + 190, 1010, 8, 0, 66),
    // Ferris wheel hub legs and greenhouse
    box(700, 60, 10, 22, 0, 46),
    cyl(910, 80, 40, 0, 30),
    // Kometenplein column
    cyl(0, 0, 9, 0, 58),
    // Hero base tower
    box(BASE.x, BASE.z, 44, 44, 0, BASE.roof),
    cyl(BASE.x + 14, BASE.z + 14, 3, BASE.roof, BASE.roof + 26),
    // Observatory on the summit
    cyl(peak.x, peak.z, 20, top - 20, top + 26),
    // floating islands: soft tops, solid rock
    ...ISLE_SHAPES.map(([x, y, z, r]) => cyl(x, z, r * 0.92, y - r * 1.2, y + 1.5)),
    // Dr. Duister's tower
    cyl(tower.x, tower.z, 26, ground - 20, ground + 150),
    cyl(tower.x, tower.z, 19, ground + 150, ground + 235),
  ]
}

/** Keep-out circles for generic buildings around landmarks. */
const RESERVED: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0, 78],
  [-800, 230, 190],
  [-690, 300, 60],
  [BASE.x, BASE.z, 62],
  [CHANNEL.x + 190, 1010, 30],
]

export function buildLayout(corridors: Corridor[] = []): WorldLayout {
  const rnd = mulberry32(20261211)
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]
  const buildings: Building[] = []
  const trees: Tree[] = []
  const lamps: Lamp[] = []

  /** Highest roof allowed at a footprint so every flight course stays clear. */
  const roofLimit = (x: number, z: number, reach: number): number => {
    let limit = Infinity
    for (const c of corridors) {
      for (let i = 0; i < c.points.length - 1; i++) {
        const a = c.points[i]
        const b = c.points[i + 1]
        if (segDist2(x, z, a.x, a.z, b.x, b.z) < c.radius + reach) {
          limit = Math.min(limit, Math.min(a.y, b.y) - c.radius)
        }
      }
    }
    return limit
  }

  const dry = (x: number, z: number, margin: number): boolean =>
    coastDistance(x, z) > margin && inlandWater(x, z) > margin * 0.6

  const reserved = (x: number, z: number, reach: number): boolean =>
    RESERVED.some(([rx, rz, r]) => dist2(x, z, rx, rz) < r + reach)

  const place = (b: Omit<Building, 'y' | 'seed' | 'district'>, minHeight = 6): boolean => {
    const reach = Math.hypot(b.w, b.d) / 2
    if (!dry(b.x, b.z, reach * 0.8) || reserved(b.x, b.z, reach * 0.7)) return false
    const y = terrainHeight(b.x, b.z)
    if (y > 24) return false
    const h = Math.min(b.h, roofLimit(b.x, b.z, reach) - y)
    if (h < minHeight) return false
    buildings.push({ ...b, y: y - 1, h: h + 1, seed: rnd(), district: districtIndexAt(b.x, b.z) })
    return true
  }

  // -- Downtown: a real grid with 26 m avenues to fly through ----------------
  const pitch = 92
  const block = 64
  for (let gx = -4; gx <= 4; gx++) {
    for (let gz = -4; gz <= 4; gz++) {
      const cx = gx * pitch
      const cz = gz * pitch
      const r = Math.hypot(cx, cz)
      if (r > 338 || r < 70) continue
      const core = 1 - r / 360
      const roll = rnd()
      const tall = 34 + core * 150 * (0.55 + rnd() * 0.6)
      if (roll < 0.42) {
        place({
          kind: rnd() < 0.5 ? 'deco' : rnd() < 0.4 ? 'round' : 'box',
          x: cx, z: cz, w: block * 0.72, d: block * 0.72, h: tall,
          rot: 0, color: pick(DOWNTOWN_COLORS), variant: Math.floor(rnd() * 3),
        })
        for (const [ox, oz] of [[-1, -1], [1, 1]]) {
          trees.push({ x: cx + ox * 28, z: cz + oz * 28, y: GROUND, s: 0.8 + rnd() * 0.4, kind: 0 })
        }
      } else {
        for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          if (rnd() < 0.12) {
            trees.push({ x: cx + ox * 16, z: cz + oz * 16, y: GROUND, s: 1 + rnd() * 0.5, kind: 0 })
            continue
          }
          place({
            kind: rnd() < 0.16 ? 'deco' : 'box',
            x: cx + ox * 16.4, z: cz + oz * 16.4,
            w: 28 + rnd() * 3, d: 28 + rnd() * 3,
            h: tall * (0.45 + rnd() * 0.65),
            rot: 0, color: pick(DOWNTOWN_COLORS), variant: Math.floor(rnd() * 3),
          })
        }
      }
      lamps.push({ x: cx + 46, z: cz + 46, y: GROUND, district: 3 })
    }
  }

  // -- Canal belt: rows of gabled houses that face the water -----------------
  const canalRow = (radius: number, facing: number, depth: number): void => {
    let a = 0
    while (a < TAU - 0.01) {
      const w = 8 + rnd() * 4.5
      const da = w / radius
      const mid = a + da / 2
      const x = Math.cos(mid) * radius
      const z = Math.sin(mid) * radius
      a += da + (rnd() < 0.06 ? 10 / radius : 0)
      // radial avenues stay open for traffic and for the hero
      if (Math.min(Math.abs(x), Math.abs(z)) < 17) continue
      place({
        kind: 'gable', x, z, w: w - 0.25, d: depth, h: 13 + rnd() * 9,
        rot: -mid + (facing > 0 ? Math.PI / 2 : -Math.PI / 2),
        color: pick(CANAL_COLORS), variant: Math.floor(rnd() * 3),
      })
    }
  }
  canalRow(RING_CANAL - 30, 1, 13)
  canalRow(RING_CANAL + 31, -1, 14)
  canalRow(RING_CANAL + 62, 1, 13)
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * TAU
    for (const r of [RING_CANAL - 17.5, RING_CANAL + 17.5]) {
      if (rnd() < 0.85) {
        trees.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: GROUND, s: 0.7 + rnd() * 0.35, kind: 0 })
      }
    }
    if (i % 2 === 0) lamps.push({ x: Math.cos(a) * 419, z: Math.sin(a) * 419, y: GROUND, district: 3 })
  }

  // -- Suburbs: streets of small houses with gardens ---------------------------
  for (let r = 520; r < 1040; r += 54) {
    const steps = Math.floor((TAU * r) / 21)
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * TAU
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      if (Math.min(Math.abs(x), Math.abs(z)) < 22) continue
      const nearPark = dist2(x, z, 790, 180) < 330
      const nearHarbour = Math.abs(x - 270) < 330 && z > 600
      const nearPower = dist2(x, z, -780, 250) < 230
      const nearPeak = dist2(x, z, 120, -880) < 500
      if (nearPark || nearHarbour || nearPower || nearPeak) continue
      const lane = fbm(x * 0.006, z * 0.006, 2)
      const density = lerp(0.92, 0.3, smoothstep(540, 1040, r))
      if (rnd() > density || (i % 9 === 0)) {
        if (rnd() < 0.7 && dry(x, z, 10)) {
          trees.push({ x: x + rnd() * 9 - 4, z: z + rnd() * 9 - 4, y: terrainHeight(x, z), s: 0.8 + rnd() * 0.7, kind: rnd() < 0.7 ? 0 : 1 })
        }
        continue
      }
      const flat = lane > 0.62 && r < 760
      place({
        kind: flat ? 'box' : 'house',
        x, z,
        w: flat ? 17 : 12 + rnd() * 4,
        d: flat ? 17 : 11 + rnd() * 3,
        h: flat ? 24 + rnd() * 26 : 8.5 + rnd() * 3.5,
        rot: -a + Math.PI / 2,
        color: pick(SUBURB_COLORS), variant: Math.floor(rnd() * 3),
      })
    }
    for (let i = 0; i < Math.floor(steps / 7); i++) {
      const a = ((i * 7 + 3.5) / steps) * TAU
      const x = Math.cos(a) * (r + 16)
      const z = Math.sin(a) * (r + 16)
      if (dry(x, z, 8) && terrainHeight(x, z) < 20) {
        lamps.push({ x, z, y: terrainHeight(x, z), district: districtIndexAt(x, z) })
      }
    }
  }

  // -- Harbour: warehouses, container stacks on both quays ---------------------
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 6; i++) {
        const x = CHANNEL.x + side * (CHANNEL.half + 120 + row * 46)
        const z = 640 + i * 62
        if (Math.abs(z - BRIDGE.z) < 26) continue
        place({
          kind: 'hall', x, z, w: 34, d: 44, h: 13 + rnd() * 5, rot: 0,
          color: pick([0xb5493a, 0x5f7c9c, 0xd9734e, 0x7c9a92]), variant: i % 3,
        })
      }
    }
    for (let i = 0; i < 90; i++) {
      const x = CHANNEL.x + side * (CHANNEL.half + 26 + Math.floor(rnd() * 5) * 13)
      const z = 640 + Math.floor(rnd() * 58) * 6.6
      if (Math.abs(z - BRIDGE.z) < 22) continue
      place({
        kind: 'container', x, z, w: 12, d: 5.6, h: 5.4 * (1 + Math.floor(rnd() * 3.4)), rot: 0,
        color: pick(HARBOUR_COLORS), variant: 0,
      }, 5)
    }
  }

  // -- Green: park, forest on the mountain flank, scattered trees --------------
  for (let i = 0; i < 620; i++) {
    const a = rnd() * TAU
    const r = Math.sqrt(rnd()) * 330
    const x = 790 + Math.cos(a) * r
    const z = 180 + Math.sin(a) * r
    if (!dry(x, z, 6) || dist2(x, z, 700, 60) < 46 || dist2(x, z, 910, 80) < 52) continue
    if (Math.abs(x - 640) < 52 && Math.abs(z - 300) < 44) continue // maze
    if (roofLimit(x, z, 5) < terrainHeight(x, z) + 17) continue
    trees.push({ x, z, y: terrainHeight(x, z), s: 0.9 + rnd() * 1.1, kind: rnd() < 0.5 ? 0 : rnd() < 0.5 ? 1 : 2 })
  }
  for (let i = 0; i < 900; i++) {
    const a = rnd() * TAU
    const r = 240 + Math.sqrt(rnd()) * 300
    const x = 120 + Math.cos(a) * r
    const z = -880 + Math.sin(a) * r
    const y = terrainHeight(x, z)
    if (y < 4 || y > 170 || !dry(x, z, 12)) continue
    if (roofLimit(x, z, 6) < y + 20) continue
    trees.push({ x, z, y, s: 0.9 + rnd() * 1.2, kind: 2 })
  }

  const colliders = landmarkColliders()
  for (const b of buildings) {
    colliders.push({
      x: b.x, z: b.z, hw: b.w / 2, hd: b.d / 2,
      cos: Math.cos(b.rot), sin: Math.sin(b.rot),
      y0: b.y, y1: b.y + b.h, round: b.kind === 'round',
    })
  }

  const grid = new Map<number, number[]>()
  colliders.forEach((c, index) => {
    const reach = c.round ? c.hw : Math.hypot(c.hw, c.hd)
    for (let cx = Math.floor((c.x - reach) / CELL); cx <= Math.floor((c.x + reach) / CELL); cx++) {
      for (let cz = Math.floor((c.z - reach) / CELL); cz <= Math.floor((c.z + reach) / CELL); cz++) {
        const key = cellKey(cx, cz)
        const bucket = grid.get(key)
        if (bucket) bucket.push(index)
        else grid.set(key, [index])
      }
    }
  })

  return { buildings, trees, colliders, lamps, grid }
}

export interface Contact {
  /** Signed distance from the hull (negative = inside). */
  distance: number
  nx: number
  ny: number
  nz: number
  /** Top of the obstacle that was found, for "fly over it" steering help. */
  top: number
}

const NO_CONTACT: Contact = { distance: Infinity, nx: 0, ny: 1, nz: 0, top: 0 }

/** Closest solid surface around a point, limited to `reach` metres. */
export function nearestSolid(world: WorldLayout, x: number, y: number, z: number, reach: number): Contact {
  let best: Contact = NO_CONTACT
  const x0 = Math.floor((x - reach) / CELL)
  const x1 = Math.floor((x + reach) / CELL)
  const z0 = Math.floor((z - reach) / CELL)
  const z1 = Math.floor((z + reach) / CELL)
  for (let cx = x0; cx <= x1; cx++) {
    for (let cz = z0; cz <= z1; cz++) {
      const bucket = world.grid.get(cellKey(cx, cz))
      if (!bucket) continue
      for (const index of bucket) {
        const c = world.colliders[index]
        if (y - reach > c.y1 || y + reach < c.y0) continue
        const rx = x - c.x
        const rz = z - c.z
        // world -> local for a three.js Y rotation of `rot`
        const lx = rx * c.cos - rz * c.sin
        const lz = rx * c.sin + rz * c.cos
        let dx: number
        let dz: number
        if (c.round) {
          const r = Math.hypot(lx, lz)
          const over = r - c.hw
          dx = over
          dz = -Infinity
          const dyTop = y - c.y1
          const dyBottom = c.y0 - y
          const dy = Math.max(dyTop, dyBottom)
          const ux = r > 0.001 ? lx / r : 1
          const uz = r > 0.001 ? lz / r : 0
          const d = over > 0 && dy > 0 ? Math.hypot(over, dy) : Math.max(over, dy)
          if (d < best.distance && d < reach) {
            const side = over > dy
            const mix = over > 0 && dy > 0
            const nLx = mix ? (ux * over) / d : side ? ux : 0
            const nLz = mix ? (uz * over) / d : side ? uz : 0
            const nLy = mix ? (Math.sign(y - (c.y0 + c.y1) / 2) * dy) / d : side ? 0 : dyTop > dyBottom ? 1 : -1
            best = { distance: d, nx: nLx * c.cos + nLz * c.sin, ny: nLy, nz: -nLx * c.sin + nLz * c.cos, top: c.y1 }
          }
          continue
        }
        dx = Math.abs(lx) - c.hw
        dz = Math.abs(lz) - c.hd
        const dy = Math.max(y - c.y1, c.y0 - y)
        const ox = Math.max(dx, 0)
        const oy = Math.max(dy, 0)
        const oz = Math.max(dz, 0)
        const outside = Math.hypot(ox, oy, oz)
        const d = outside > 0 ? outside : Math.max(dx, dy, dz)
        if (d >= best.distance || d >= reach) continue
        let nLx = 0
        let nLy = 0
        let nLz = 0
        const ySign = y > (c.y0 + c.y1) / 2 ? 1 : -1
        if (outside > 0) {
          nLx = (ox * Math.sign(lx)) / d
          nLy = (oy * ySign) / d
          nLz = (oz * Math.sign(lz)) / d
        } else if (dx >= dy && dx >= dz) nLx = Math.sign(lx) || 1
        else if (dz >= dy) nLz = Math.sign(lz) || 1
        else nLy = ySign
        best = { distance: d, nx: nLx * c.cos + nLz * c.sin, ny: nLy, nz: -nLx * c.sin + nLz * c.cos, top: c.y1 }
      }
    }
  }
  return best
}
