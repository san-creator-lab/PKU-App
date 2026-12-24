/**
 * Set photography for the hidden comic: every picture is staged in the game's
 * own city. Only `scripts/render-flight-art.mjs` loads this file (dev server);
 * the app ships the resulting WebP files.
 */
import { Group, Mesh, PlaneGeometry, QuadraticBezierCurve3, ShaderMaterial, TubeGeometry, Vector3, DoubleSide, type Object3D } from 'three'
import { FlightEngine } from '../engine'
import { BASE, buildLayout, GROUND, nearestSolid, terrainHeight } from '../sim/layout'
import { TAU } from '../sim/math'
import type { BossId, Weather } from '../sim/missions'
import { env, setTimeOfDay } from '../view/env'
import { Sculpt } from '../view/geo'
import type { Expression } from '../view/heroFace'
import { HeroModel, type HeroLook, type PoseName } from '../view/heroModel'
import { boltGeometry } from '../view/landmarks'
import { bossModel, botGeometry, C, duister } from '../view/models'
import { inkShell, paint } from '../view/paint'

type V3 = [number, number, number]

interface HeroShot { look?: HeroLook; pose: PoseName; face?: Expression; at: V3; turn?: number; tilt?: V3; speed?: V3; scale?: number }
interface Shot {
  at: V3
  hour: number
  weather?: Weather
  cam: V3
  aim: V3
  fov?: number
  heroes?: HeroShot[]
  bosses?: Array<{ id: BossId; at: V3; turn?: number; tilt?: V3; size: number; button?: boolean; arms?: number }>
  props?: (s: Sculpt) => void
  bots?: V3[]
  /** Bright see-through things: jets, rainbow, light. */
  glass?: (g: Group) => void
}

const LOOK: HeroLook = { suit: 'suit_classic', helmet: 'helm_klassiek', cape: 'cape_rood' }
const HALF = Math.PI / 2

const world = buildLayout()
/** Nearest open patch of ground, so no house or tree stands in the picture. */
function open(x: number, z: number, reach = 14): V3 {
  for (let r = 0; r < 220; r += 6) {
    for (let i = 0; i < 12; i++) {
      const px = x + Math.cos((i / 12) * TAU) * r
      const pz = z + Math.sin((i / 12) * TAU) * r
      const y = terrainHeight(px, pz)
      if (nearestSolid(world, px, y + 2, pz, reach).distance < reach) continue
      if (world.trees.some((t) => Math.hypot(t.x - px, t.z - pz) < reach)) continue
      return [px, y, pz]
    }
  }
  return [x, terrainHeight(x, z), z]
}

// -- props -------------------------------------------------------------------
function star(s: Sculpt, x: number, y: number, z: number, r: number, mood: 'sip' | 'blij'): void {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU
    s.add(new Sculpt().cone(r * 0.5, r * 0.95, C.white, 0, 0, 0, 5).build(), C.yellow, { at: [x + Math.sin(a) * r * 0.5, y + Math.cos(a) * r * 0.5, z], rot: [0, 0, -a], scale: [1, 1, 0.62] }, 0.35)
  }
  s.ball(r * 0.66, C.yellow, { at: [x, y, z], scale: [1, 1, 0.62] }, 18, 0.35)
  for (const e of [-1, 1]) {
    s.ball(r * 0.13, C.ink, { at: [x + e * r * 0.24, y + r * 0.1, z + r * 0.38], scale: [0.85, 1.25, 0.5] }, 10)
    s.ball(r * 0.045, C.white, { at: [x + e * r * 0.24 + r * 0.03, y + r * 0.17, z + r * 0.44] }, 6, 0.6)
    s.ball(r * 0.09, 0xff8f6b, { at: [x + e * r * 0.42, y - r * 0.1, z + r * 0.31], scale: [1.2, 0.8, 0.4] }, 8)
  }
  for (let i = -3; i <= 3; i++) {
    const f = i / 3
    const bend = (mood === 'blij' ? 1 : -1) * f * f * r * 0.11
    s.ball(r * 0.04, C.ink, { at: [x + f * r * 0.17, y - r * 0.2 + bend - (mood === 'blij' ? r * 0.06 : 0), z + r * 0.41] }, 6)
  }
  if (mood === 'sip') s.ball(r * 0.09, 0x7fd8ff, { at: [x + r * 0.32, y - r * 0.12, z + r * 0.4], scale: [0.8, 1.3, 0.6] }, 8, 0.4)
}

function egg(s: Sculpt, at: V3, r: number, tilt = 0): void {
  s.ball(r, 0xfff3d6, { at, scale: [0.82, 1.08, 0.82], rot: [0, 0, tilt] }, 22)
  for (const [x, y, z, k] of [[0.3, 0.3, 0.66, 0.15], [-0.38, 0.0, 0.66, 0.19], [0.18, -0.4, 0.64, 0.13], [-0.1, 0.62, 0.5, 0.12], [0.55, -0.1, 0.48, 0.12]]) {
    s.ball(r * k, 0x55b8e8, { at: [at[0] + (x * Math.cos(tilt) - y * Math.sin(tilt)) * r, at[1] + (y * Math.cos(tilt) + x * Math.sin(tilt)) * r, at[2] + z * r], scale: [1, 1, 0.5] }, 10)
  }
}

function nest(s: Sculpt, y = 0): void {
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4
    const r = 1.5 + (i % 5) * 0.09
    s.beam([Math.cos(a) * r, y + 0.1 + (i % 6) * 0.13, Math.sin(a) * r], [Math.cos(a + 0.75) * (r + 0.12), y + 0.2 + ((i * 3) % 6) * 0.13, Math.sin(a + 0.75) * (r + 0.12)], 0.09, i % 3 ? 0x8a5a34 : 0xb98249, 5)
  }
  s.tube(1.5, 1.2, 0.3, 0x6d4526, { at: [0, y + 0.18, 0] }, 20)
}

function picnic(s: Sculpt): void {
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) s.box(0.72, 0.06, 0.72, (i + j) % 2 ? C.white : C.red, { at: [i * 0.72, 0.05, j * 0.72] })
  s.box(1.15, 0.66, 0.8, 0xb98249, { at: [-1.45, 0.4, -0.5] }).box(1.22, 0.1, 0.86, 0x8a5a34, { at: [-1.45, 0.74, -0.5] })
  s.add(new Sculpt().ring(0.5, 0.05, C.white, {}, 16).build(), 0x8a5a34, { at: [-1.45, 0.76, -0.5] })
  s.pillar(0.16, 0.13, 0.42, C.blue, 0.5, 0.08, 0.7, 12).pillar(0.16, 0.13, 0.42, C.orange, 0.95, 0.08, 0.55, 12)
  s.ball(0.2, C.red, { at: [-0.35, 0.26, 0.85] }, 12).ball(0.2, C.green, { at: [0, 0.26, 1.05] }, 12)
}

function parasol(s: Sculpt, x: number, z: number, h = 4.2): void {
  s.pillar(0.07, 0.07, h, C.white, x, 0, z, 8)
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU
    s.add(new Sculpt().cone(0.92, 0.95, C.white, 0, 0, 0, 4).build(), i % 2 ? C.white : C.red, { at: [x + Math.cos(a) * 0.98, h - 0.62, z + Math.sin(a) * 0.98], rot: [0, -a, 0], scale: [1.5, 1, 0.62] })
  }
  s.cone(1.5, 0.85, C.red, x, h - 0.3, z, 10)
}

function sunglasses(s: Sculpt, x: number, y: number, z: number, k: number, tilt = 0): void {
  const c = Math.cos(tilt), n = Math.sin(tilt)
  for (const e of [-1, 1]) {
    s.box(0.56 * k, 0.42 * k, 0.1 * k, C.ink, { at: [x + e * 0.34 * k * c, y + e * 0.34 * k * n, z], rot: [0, 0, tilt] })
    s.box(0.12 * k, 0.26 * k, 0.03 * k, 0x5b6a9a, { at: [x + (e * 0.34 - 0.1) * k * c, y + (e * 0.34 - 0.1) * k * n + 0.02 * k, z + 0.055 * k], rot: [0, 0, tilt - 0.4] }, 0.3)
  }
  s.box(0.3 * k, 0.09 * k, 0.1 * k, C.ink, { at: [x, y + 0.08 * k, z], rot: [0, 0, tilt] })
}

function spark(s: Sculpt, path: V3[], r: number, color = 0xfff3a0): void {
  for (let i = 1; i < path.length; i++) {
    s.beam(path[i - 1], path[i], r * (1.2 - i / path.length * 0.5), color, 5, 1.4)
    s.ball(r * 1.15, color, { at: path[i] }, 6, 1.4)
  }
}

function zigzag(a: V3, b: V3, n: number, amp: number, seed = 1): V3[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const f = i / n
    const k = i === 0 || i === n ? 0 : amp
    return [a[0] + (b[0] - a[0]) * f + Math.sin(i * 12.9 * seed) * k, a[1] + (b[1] - a[1]) * f + Math.sin(i * 7.3 * seed + 2) * k, a[2] + (b[2] - a[2]) * f + Math.sin(i * 5.1 * seed + 4) * k * 0.6] as V3
  })
}

function drops(s: Sculpt, n: number, w: number, h: number, d: number, size: number, slant = 0.25): void {
  for (let i = 0; i < n; i++) {
    const f = (k: number): number => ((Math.sin(i * k) * 43758.5) % 1 + 1) % 1
    s.ball(size * (0.7 + f(3.1) * 0.6), i % 3 ? 0x9fe8ff : C.white, { at: [(f(12.9) - 0.5) * w, f(78.2) * h, (f(37.7) - 0.5) * d], scale: [0.6, 1.9, 0.6], rot: [0, 0, slant] }, 6, 0.35)
  }
}

function rainbow(g: Group, at: V3, r: number, width: number): void {
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: 'varying vec2 vP; void main(){ vP = vec2(uv.x * 2. - 1., uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float w;
      void main(){ float r = length(vec2(vP.x, vP.y)); float f = (r - (1. - w)) / w; if (f < 0. || f > 1.) discard;
      vec3 c = f < .2 ? vec3(.545,.36,.965) : f < .4 ? vec3(0.,.66,.91) : f < .6 ? vec3(.18,.8,.44) : f < .8 ? vec3(1.,.84,.04) : vec3(.9,.23,.18);
      gl_FragColor = vec4(c, .86); }`,
    uniforms: { w: { value: width } },
  })
  const m = new Mesh(new PlaneGeometry(r * 2, r), mat)
  m.position.set(at[0], at[1] + r / 2, at[2])
  g.add(m)
}

// -- sets --------------------------------------------------------------------
const quay: V3 = [137, GROUND, 726]
const park = open(720, 230, 17)
const plaza = open(70, 120, 13)
const snow: V3 = [128, terrainHeight(128, -962), -962]
const roof: V3 = [BASE.x, BASE.roof + 0.9, BASE.z]
const isle = open(-1080, -1022, 9)

const SHOTS: Shot[] = [
  // De eerste vonk
  { at: [-690, 0, 300], hour: 15, cam: [46, 9, 74], aim: [-10, 62, 0], fov: 62 },
  { at: [-690, 124, 300], hour: 19, cam: [27, 13, 38], aim: [20.4, 15.2, 25], fov: 36, heroes: [{ pose: 'bonk', face: 'wow', at: [21.4, 14.2, 27], turn: 0.2 }], props: (s) => { spark(s, zigzag([3, 18, 5], [20.6, 15.3, 27.4], 11, 0.8), 0.11); spark(s, zigzag([4, 21, 2], [20.8, 15.5, 27.2], 9, 1.1, 1.7), 0.06) } },
  { at: [-560, 150, 330], hour: 13, cam: [-1.6, 7.6, 4.6], aim: [0.2, -0.4, -0.4], fov: 50, heroes: [{ pose: 'bonk', face: 'wow', at: [0, 1.4, 0], turn: 0.5, tilt: [-0.9, 0, 0.5], speed: [0, 14, 0] }], props: (s) => { for (let i = 0; i < 9; i++) s.add(boltGeometry(), C.yellow, { at: [Math.cos(i * 2.4) * (2 + i * 0.16), -1.5 - (i % 4), Math.sin(i * 2.4) * 2.2], rot: [-1.1, 0, i], scale: 0.4 }, 0.8) } },
  { at: roof, hour: 18.3, cam: [2.2, 1.5, 6.4], aim: [0.1, 2.0, -1], fov: 44, heroes: [{ pose: 'proud', face: 'trots', at: [0, 1.74, 0], turn: 0.25, speed: [3, 0, -6] }] },
  // Vis voor Anker-Bot
  { at: quay, hour: 11, cam: [-7, 5.4, 11], aim: [4, 2.8, -3], fov: 46, bosses: [{ id: 'anker_bot', at: [0, 3.2, 0], size: 3, turn: 0.55, arms: 0.2 }], props: (s) => { s.block(3, 1, 3, 0xb9b2a4, 3.4, -0.6, 2); s.pillar(0.5, 0.6, 1.2, C.ink, 3.4, 0, -4, 12) } },
  { at: [215, 0, 690], hour: 14, cam: [-5, 6.4, 12], aim: [0, 0.8, 0], fov: 44, bosses: [{ id: 'anker_bot', at: [0, 0.4, 0], size: 3.2, turn: -0.3, tilt: [-0.35, 0, 0.32], arms: 1.6 }], props: (s) => { s.ring(4.6, 0.18, C.white, { at: [0, 0.12, 0], rot: [HALF, 0, 0] }, 40, 0.3); s.ring(6.4, 0.12, C.white, { at: [0, 0.08, 0], rot: [HALF, 0, 0] }, 44, 0.3); drops(s, 26, 11, 6, 6, 0.16, 0) } },
  { at: [215, 0, 690], hour: 14.5, cam: [-8, 5, 15], aim: [0.4, 6.2, 0], fov: 50, heroes: [{ pose: 'hover', face: 'focus', at: [3.4, 11, 1], turn: 0.3, tilt: [0.1, 0, -0.25], speed: [2, 8, 0] }], bosses: [{ id: 'anker_bot', at: [0, 1.8, 0], size: 3, turn: -0.2, tilt: [-0.1, 0, -0.14], arms: 1.9 }], props: (s) => { spark2(s, [3.1, 10.8, 1.2], [1.9, 3.5, 1.2]); s.ring(4.4, 0.16, C.white, { at: [0, 0.1, 0], rot: [HALF, 0, 0] }, 40, 0.3); drops(s, 16, 8, 3, 5, 0.14, 0) } },
  { at: [150, 36.6, 790], hour: 17.8, cam: [-9.5, 3.4, 7], aim: [2, 3.6, -1], fov: 48, heroes: [{ pose: 'cheer', face: 'blij', at: [-2.6, 1.6, 2.3], turn: -0.6, speed: [4, 0, -4], scale: 1.1 }], bosses: [{ id: 'anker_bot', at: [2, 3.3, 0], size: 3, turn: -0.8, arms: 0.5 }] },
  // De natte picknick
  { at: park, hour: 13, cam: [2.4, 3.5, 7.6], aim: [0, 1.2, 0], fov: 46, heroes: [{ pose: 'sit', face: 'blij', at: [0.55, 1.05, -0.5], turn: 0.1 }], props: (s) => { picnic(s); parasol(s, 2, -1.9) } },
  { at: park, hour: 13, cam: [-1.8, 2.2, 7.2], aim: [0.3, 1.5, 0], fov: 44, heroes: [{ pose: 'brake', face: 'wow', at: [0.2, 1.3, 0], turn: 0.2, speed: [0, -4, 4] }], props: (s) => { picnic(s); drops(s, 90, 11, 6, 7, 0.11, 0.4) } },
  { at: park, hour: 13.5, cam: [-6.5, 2.4, 11], aim: [0.8, 4.6, -2], fov: 52, heroes: [{ pose: 'punch', face: 'focus', at: [-1.7, 6.3, 1.5], turn: 1.35, tilt: [-0.2, 0, 0.1], speed: [18, 2, 0] }], bosses: [{ id: 'storm_sproeier', at: [6, 3.6, -5], size: 3.4, turn: -0.75, arms: 1.1 }], props: (s) => { drops(s, 40, 13, 8, 7, 0.13, 0.9) }, glass: (g) => { jet(g, [3.6, 4, -2.6], [-7.5, 8.4, 0]); jet(g, [3.6, 3, -2.2], [-7, 1.6, 2.4]) } },
  { at: park, hour: 15, cam: [-1.4, 2.2, 11], aim: [0, 3.4, 0], fov: 50, heroes: [{ pose: 'cheer', face: 'blij', at: [-1.9, 1.5, 1.4], turn: 0.2 }], bosses: [{ id: 'storm_sproeier', at: [2.6, 2.4, -1], size: 2.2, turn: -0.35, arms: 0.9 }], props: (s) => { s.ball(0.42, C.red, { at: [-3.6, 0.42, 2.6] }, 14) }, glass: (g) => rainbow(g, [0, -1.5, -7], 9.6, 0.26) },
  // De wens
  { at: plaza, hour: 21, cam: [-3.6, 3, 9], aim: [0.4, 1.6, 0], fov: 46, heroes: [{ pose: 'hover', face: 'wow', at: [-2.0, 1.9, 1.5], turn: 1.0 }], props: (s) => { crater(s); star(s, 1.7, 1.5, 0, 1.5, 'sip') } },
  { at: plaza, hour: 21, cam: [0.6, 1.9, 5.4], aim: [0.1, 1.55, 0], fov: 40, props: (s) => { crater(s); star(s, 0, 1.6, 0, 1.6, 'sip') } },
  { at: [plaza[0], 120, plaza[2]], hour: 21.5, cam: [-4.5, -4, 8], aim: [0.4, 1.4, 0], fov: 50, heroes: [{ pose: 'boost', face: 'blij', at: [-0.8, 0, 0], turn: 0.5, tilt: [-1.05, 0, 0], speed: [0, 26, 8] }], props: (s) => { star(s, 1.9, 2.9, 0.3, 1.25, 'blij'); for (let i = 0; i < 16; i++) s.rock(0.13 + (i % 3) * 0.06, C.yellow, { at: [-1.6 - i * 0.12 + Math.sin(i * 5) * 0.7, -1.4 - i * 0.55, Math.cos(i * 3) * 0.6], rot: [i, i, 0] }, 0, 1) } },
  { at: roof, hour: 22.5, cam: [-3.2, 1.1, 5.8], aim: [1.2, 3.5, -2], fov: 52, heroes: [{ pose: 'sit', face: 'blij', at: [-0.9, 1.6, 1.2], turn: 2.6 }], props: (s) => { star(s, 5.6, 9.2, -12, 1.7, 'blij') } },
  // Het nest op de piek
  { at: snow, hour: 9.5, cam: [2.2, 3.1, 6.6], aim: [-0.2, 1.3, 0], fov: 44, props: (s) => { rocks(s); nest(s, 0.5); egg(s, [0, 2.0, 0], 1.15, 0.08) } },
  { at: snow, hour: 20, weather: 'storm', cam: [-2.4, 2.4, 7.4], aim: [0.9, 1.7, 0], fov: 48, props: (s) => { rocks(s, -3.4); egg(s, [1.6, 1.5, 0.6], 1.1, -0.9); spark(s, zigzag([7, 13, -16], [2.5, 0.5, -13], 8, 0.9), 0.26); spark(s, zigzag([4.6, 8, -14], [8.5, 2, -13], 5, 0.7, 2), 0.15); for (let i = 0; i < 4; i++) s.beam([-0.4 - i * 0.7, 0.9 + (i % 2) * 0.8, 0.6], [-1.2 - i * 0.8, 1.1 + (i % 2) * 0.8, 0.6], 0.05, C.white, 4, 0.6) } },
  { at: [snow[0] + 70, 210, snow[2] + 70], hour: 10, cam: [-4.6, 1.5, 6.6], aim: [0.5, 0.2, 0], fov: 46, heroes: [{ pose: 'boost', face: 'focus', at: [-0.9, 0.2, 0], turn: 1.45, tilt: [0.25, 0, 0], speed: [22, -8, 0] }], props: (s) => { egg(s, [2.2, -0.5, 0.35], 0.85, 0.7) } },
  { at: snow, hour: 11, cam: [1.4, 2.5, 7.2], aim: [-0.3, 1.6, 0], fov: 44, heroes: [{ pose: 'cheer', face: 'wow', at: [-2.5, 1.7, 0.2], turn: 0.7 }], props: (s) => { rocks(s); nest(s, 0.5); hatch(s, [0.4, 1.9, 0], 1.1) } },
  // Waarom Duister?
  { at: isle, hour: 14, cam: [2.4, 2.2, 7.6], aim: [0.2, 1.9, 0], fov: 44, props: (s) => { duister(s, 0, 1.1, 1.05); s.box(0.5, 0.34, 0.34, C.navy, { at: [-0.55, 2.95, 1.02], rot: [0, 0, 0.5] }).box(0.5, 0.34, 0.34, C.navy, { at: [0.55, 2.95, 1.02], rot: [0, 0, -0.5] }); s.beam([-1, 1.4, 0.3], [-0.7, 2.7, 0.95], 0.17, C.navy, 8).beam([1, 1.4, 0.3], [0.7, 2.7, 0.95], 0.17, C.navy, 8) } },
  { at: isle, hour: 23, weather: 'storm', cam: [-1.2, 2.4, 9.4], aim: [0.8, 2.2, 0], fov: 42, props: (s) => { duister(s, 0, 1.0, 1); s.rock(1.7, C.night, { at: [0, -0.7, 0] }, 1); s.pillar(0.09, 0.12, 3.4, C.ink, 3, 0, -1, 8); s.ball(0.34, 0xffe45c, { at: [3, 3.6, -1] }, 12, 1.3) } },
  { at: isle, hour: 15, cam: [-0.4, 2, 8.4], aim: [0.1, 2, 0], fov: 44, heroes: [{ pose: 'wave', face: 'blij', at: [-1.95, 1.5, 0.7], turn: 0.75 }], props: (s) => { duister(s, 1.9, 1.05, 1.05); s.beam([-1.35, 1.75, 1.3], [-0.55, 1.95, 1.5], 0.13, C.yellow, 8).ball(0.21, C.red, { at: [-0.45, 1.98, 1.52] }, 12); sunglasses(s, 0.2, 2.15, 1.6, 0.95, 0.12) } },
  { at: isle, hour: 18, cam: [-0.6, 1.9, 8], aim: [0, 2.1, 0], fov: 44, heroes: [{ pose: 'proud', face: 'trots', at: [-1.75, 1.5, 0.4], turn: 0.25 }], props: (s) => { duister(s, 1.6, 1.05, 1.1); sunglasses(s, 1.6, 2.94, 0.98, 1.05); s.beam([0.8, 1.3, 0.3], [0.35, 2.1, 0.8], 0.17, C.navy, 8).ball(0.24, C.purple, { at: [0.32, 2.25, 0.85] }, 12).tube(0.08, 0.09, 0.3, C.purple, { at: [0.32, 2.52, 0.85] }, 8) } },
]

function spark2(s: Sculpt, a: V3, b: V3): void {
  s.beam(a, b, 0.09, C.orange, 7)
  s.ring(0.7, 0.09, C.orange, { at: [b[0], b[1], b[2]], rot: [HALF, 0.2, 0] }, 18)
}
function jet(g: Group, a: V3, b: V3): void {
  const mid = new Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 1.5, (a[2] + b[2]) / 2)
  const curve = new QuadraticBezierCurve3(new Vector3(...a), mid, new Vector3(...b))
  for (const [r, color, lift] of [[0.42, 0x55c4f2, 0], [0.2, 0xffffff, 0.3]]) {
    const m = new Mesh(new TubeGeometry(curve, 30, r, 10), paint({ color, glow: 0.25 }))
    m.position.set(0, lift, 0.12)
    g.add(m)
  }
}
function crater(s: Sculpt): void {
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU
    s.rock(0.42 + (i % 4) * 0.13, i % 2 ? 0x8d8aa8 : 0x6f6c8e, { at: [1.6 + Math.cos(a) * 2.5, 0.14, Math.sin(a) * 1.9 - 0.2], rot: [i, i * 2, 0] })
  }
  for (let i = 0; i < 6; i++) s.rock(0.12, C.yellow, { at: [1.6 + Math.cos(i * 2) * 3.4, 0.2 + (i % 3) * 0.5, Math.sin(i * 2) * 2.2 + 0.6], rot: [i, i, 0] }, 0, 0.9)
}
function rocks(s: Sculpt, x = 0): void {
  for (const [dx, y, z, r, c] of [[0, -1.2, 0, 2.3, 0xdfe5f5], [2.4, -1, -1.4, 1.9, 0xb9c0dc], [-2.6, -0.9, -1.8, 2, 0xc9d0e8], [0.6, -0.5, -2.8, 2.2, 0xdfe5f5]]) s.rock(r, c, { at: [x + dx, y, z], rot: [r, r * 2, 0] }, 1)
}
function hatch(s: Sculpt, at: V3, r: number): void {
  const [x, y, z] = at
  s.ball(r, 0xfff3d6, { at: [x, y - 0.12, z], scale: [0.86, 0.72, 0.86] }, 22)
  for (let i = 0; i < 9; i++) s.cone(0.22, 0.42, 0xfff3d6, x + Math.cos((i / 9) * TAU) * r * 0.74, y + 0.3, z + Math.sin((i / 9) * TAU) * r * 0.74, 4)
  s.ball(r * 0.66, C.orange, { at: [x, y + 0.85, z] }, 20)
  s.ball(r * 0.4, 0xffd98a, { at: [x, y + 0.62, z + 0.42] }, 14)
  s.add(new Sculpt().cone(0.2, 0.46, C.white, 0, 0, 0, 5).build(), C.yellow, { at: [x, y + 0.86, z + 0.68], rot: [HALF, 0, 0] })
  for (const e of [-1, 1]) {
    s.ball(0.17, C.white, { at: [x + e * 0.27, y + 1.08, z + 0.57] }, 12, 0.3).ball(0.1, C.ink, { at: [x + e * 0.27, y + 1.1, z + 0.7] }, 10)
    s.box(0.5, 0.12, 0.3, 0xe8791a, { at: [x + e * 0.8, y + 0.75, z], rot: [0, 0, e * 0.7] })
  }
  s.add(new Sculpt().cone(r * 0.72, 0.7, C.white, 0, 0, 0, 9).build(), 0xfff3d6, { at: [x + 0.1, y + 1.42, z - 0.05], rot: [0, 0, -0.25], scale: [1, 0.75, 1] })
}

/** Portal pictures for the home screen: the hero comes flying out of the city. */
const KEY: Record<string, Shot> = {
  'key-wide': {
    at: [-40, 128, 330], hour: 17, cam: [0, -0.7, 7.4], aim: [0.6, 0.5, 0], fov: 50,
    heroes: [{ pose: 'cruise', face: 'blij', at: [1.6, 0.5, 2.2], turn: -0.72, tilt: [-0.22, 0, -0.12], speed: [-16, 2, 13] }],
    bots: [[-7.4, 3.2, -9], [11.5, 5.4, -14], [-9.6, -3.4, -18]],
  },
}

export async function artStudio(w: number, h: number) {
  document.body.innerHTML = ''
  const canvas = document.createElement('canvas')
  canvas.style.cssText = `position:fixed;inset:0;width:${w}px;height:${h}px;z-index:9999`
  document.body.append(canvas)
  const engine = new FlightEngine(canvas, 2, null, LOOK)
  engine.autoTier = false
  await engine.load(() => undefined)
  engine.resize(w, h)
  const inner = engine as unknown as { hero: HeroModel; frame(dt: number): void }
  inner.frame(1 / 60)
  inner.hero.root.visible = inner.hero.loose.visible = false
  const { stage } = engine
  const material = paint({ vertexPaint: true, rim: 0.3, soft: 0.12 })
  const ink = inkShell(0.045)
  let set: Group | null = null
  const shoot = (shot: Shot, width: number, height: number, quality: number): string => {
    set?.removeFromParent()
    set = new Group()
    stage.scene.add(set)
    engine.resize(width, height)
    setTimeOfDay(shot.hour, shot.weather ?? 'helder')
    env.uTime.value = 40 + shot.hour
    const o = new Vector3(...shot.at)
    const local = new Group()
    local.position.copy(o)
    set.add(local)
    const put = (s: Sculpt, parent: Object3D): void => {
      const g = s.build()
      const m = new Mesh(g, material)
      m.castShadow = true
      m.add(new Mesh(g, ink))
      parent.add(m)
    }
    if (shot.props) {
      const s = new Sculpt()
      shot.props(s)
      put(s, local)
    }
    shot.glass?.(local)
    for (const b of shot.bosses ?? []) {
      const m = bossModel(b.id)
      m.group.position.set(...b.at)
      m.group.scale.setScalar(b.size)
      m.group.rotation.set(b.tilt?.[0] ?? 0, b.turn ?? 0, b.tilt?.[2] ?? 0)
      m.flame.visible = false
      m.button.visible = b.button ?? true
      if (b.arms) m.arms.forEach((a) => { a.rotation.z = (a.userData.side as number) * b.arms! })
      local.add(m.group)
    }
    for (const [x, y, z] of shot.bots ?? []) {
      const g = botGeometry()
      const m = new Mesh(g, material)
      m.position.set(x, y, z)
      m.rotation.set(0.1, -x * 0.07, 0)
      m.scale.setScalar(1.15)
      m.add(new Mesh(g, ink))
      local.add(m)
    }
    const heroes = (shot.heroes ?? []).map((x) => {
      const hero = new HeroModel(x.look ?? LOOK)
      hero.root.position.set(o.x + x.at[0], o.y + x.at[1], o.z + x.at[2])
      hero.root.rotation.set(x.tilt?.[0] ?? 0, x.turn ?? 0, x.tilt?.[2] ?? 0)
      hero.setPose(x.pose)
      hero.snap()
      hero.setExpression(x.face ?? 'blij')
      const v = new Vector3(...(x.speed ?? [1.5, 0, -2]))
      set!.add(hero.root, hero.loose)
      for (let i = 0; i < 100; i++) hero.update(1 / 60, { velocity: v, turn: 0, climb: 0, time: 2 + i / 60 })
      return hero
    })
    const cam = stage.camera
    cam.fov = shot.fov ?? 45
    cam.updateProjectionMatrix()
    cam.position.set(o.x + shot.cam[0], o.y + shot.cam[1], o.z + shot.cam[2])
    cam.lookAt(o.x + shot.aim[0], o.y + shot.aim[1], o.z + shot.aim[2])
    cam.updateMatrixWorld()
    stage.aimSun(o)
    Object.assign(stage.post.settings, { speed: 0, focus: 0, cloud: 0, flash: 0, filter: 0 })
    const url = engine.snapshot().toDataURL('image/webp', quality)
    heroes.forEach((x) => x.dispose())
    return url
  }
  return {
    count: SHOTS.length,
    page: (i: number, width: number, height: number, quality: number) => shoot(SHOTS[i], width, height, quality),
    key: (name: string, width: number, height: number, quality: number) => shoot(KEY[name], width, height, quality),
  }
}
