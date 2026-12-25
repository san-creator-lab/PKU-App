import { CircleGeometry, Group, Mesh, ShaderMaterial, TorusGeometry, type BufferGeometry, type Object3D } from 'three'
import type { BossId, PersonKind } from '../sim/missions'
import { TAU } from '../sim/math'
import { env } from './env'
import { Sculpt } from './geo'
import { PAINT_PARS } from './glsl'
import { boltGeometry } from './landmarks'
import { inkShell, paint } from './paint'

export const C = {
  ink: 0x141414, navy: 0x20243c, night: 0x2b3050, purple: 0x8b5cf6, violet: 0x6938cf, yellow: 0xffd60a, red: 0xd92b2a,
  blue: 0x00a8e8, green: 0x2ecc71, paper: 0xfff8dc, orange: 0xff9f1c, steel: 0x8f9ab8, glass: 0x9fd6ee, white: 0xffffff,
}
const H = Math.PI / 2

/** Yellow robot eyes in a dark visor: the family face of Dr. Duister's machines. */
function face(s: Sculpt, y: number, z: number, w: number, color: number = C.yellow): void {
  s.box(w, w * 0.42, w * 0.18, C.navy, { at: [0, y, z] })
  for (const x of [-1, 1]) {
    s.ball(w * 0.13, color, { at: [x * w * 0.22, y, z + w * 0.08], scale: [1, 1.05, 0.5], rot: [0, 0, x * 0.3] }, 10, 0.55)
    s.box(w * 0.36, w * 0.09, w * 0.08, C.navy, { at: [x * w * 0.22, y + w * 0.12, z + w * 0.12], rot: [0, 0, x * 0.42] })
  }
}

function button(s: Sculpt, y: number, r: number): void {
  s.pillar(r * 0.7, r * 0.8, r * 0.7, C.steel, 0, y, 0, 14)
  s.pillar(r, r, r * 0.55, C.red, 0, y + r * 0.6, 0, 18, 0.25)
}

/** Small Kortsluit-bot: a round drone with a propeller and the red button. */
export function botGeometry(): BufferGeometry {
  const s = new Sculpt()
  s.ball(1.5, C.purple, { scale: [1, 0.94, 1] }, 18)
  s.ball(1.44, C.night, { at: [0, -0.16, 0], scale: [1, 0.86, 1] }, 16)
  face(s, 0.12, 1.16, 1.9)
  button(s, 1.2, 0.52)
  for (const x of [-1, 1]) {
    s.beam([x * 1.3, 0.1, 0], [x * 2.1, 0.35, 0], 0.16, C.steel, 6)
    s.ring(0.72, 0.13, C.navy, { at: [x * 2.35, 0.45, 0], rot: [H, 0, 0] }, 16)
    s.ball(0.2, C.yellow, { at: [x * 2.35, 0.45, 0] }, 8, 0.6)
    s.beam([x * 0.7, -1.1, 0.4], [x * 0.95, -1.75, 0.7], 0.13, C.steel, 6)
    s.cone(0.24, 0.5, C.orange, x * 0.95, -2.2, 0.7, 6)
  }
  return s.build()
}

export function rotorGeometry(): BufferGeometry {
  const s = new Sculpt()
  for (const x of [-1, 1]) {
    s.box(1.3, 0.05, 0.16, C.paper, { at: [x * 2.35, 0.52, 0] })
    s.box(0.16, 0.05, 1.3, C.paper, { at: [x * 2.35, 0.52, 0] })
  }
  return s.build()
}

export function lampGeometry(): BufferGeometry {
  return new Sculpt()
    .rock(2.6, C.white, { scale: [0.8, 1.35, 0.8] }, 0, 0)
    .ring(4.4, 0.42, C.white, { rot: [H, 0, 0] }, 28)
    .ring(3.4, 0.24, C.white, {}, 28)
    .build()
}

export function personModel(kind: PersonKind): Sculpt {
  const s = new Sculpt()
  if (kind === 'kat') {
    s.ball(0.9, 0xff9f4a, { scale: [0.9, 0.95, 1.2] }, 16)
    s.ball(0.78, 0xffab5e, { at: [0, 1.0, 0.7] }, 16)
    s.ball(0.32, C.paper, { at: [0, 0.8, 1.32], scale: [1.2, 0.8, 0.7] }, 10)
    for (const x of [-1, 1]) {
      s.cone(0.28, 0.56, 0xff9f4a, x * 0.46, 1.5, 0.6, 5)
      s.ball(0.2, C.white, { at: [x * 0.32, 1.14, 1.32] }, 10, 0.4).ball(0.11, C.ink, { at: [x * 0.32, 1.14, 1.48] }, 8)
    }
    s.beam([0, 0.2, -0.9], [0, 1.2, -1.6], 0.16, 0xd9742a, 8)
    s.ball(0.09, 0xd9476a, { at: [0, 0.94, 1.52] }, 6)
    return s
  }
  const coat = kind === 'zeiler' ? C.white : C.red
  const hat = kind === 'zeiler' ? C.blue : C.yellow
  s.ball(0.72, coat, { scale: [1, 1.25, 0.85] }, 14)
  s.ball(0.66, 0xf7cda8, { at: [0, 1.35, 0] }, 16)
  s.ball(0.68, hat, { at: [0, 1.6, -0.06], scale: [1.02, 0.72, 1.02] }, 14)
  s.ball(0.16, C.paper, { at: [0, 2.14, 0] }, 8)
  for (const x of [-1, 1]) {
    s.beam([x * 0.6, 0.5, 0], [x * 1.15, 1.7, 0.1], 0.2, coat, 8).ball(0.24, 0xf7cda8, { at: [x * 1.18, 1.85, 0.1] }, 8)
    s.ball(0.09, C.ink, { at: [x * 0.22, 1.4, 0.62] }, 6)
  }
  s.box(0.34, 0.07, 0.06, 0x7a1f1f, { at: [0, 1.12, 0.62] })
  if (kind === 'zeiler') {
    s.ring(1.25, 0.42, C.red, { at: [0, -0.3, 0], rot: [H, 0, 0] }, 24)
    for (let i = 0; i < 4; i++) s.ball(0.46, C.paper, { at: [Math.cos((i / 4) * TAU) * 1.25, -0.3, Math.sin((i / 4) * TAU) * 1.25], scale: [1, 0.98, 1] }, 10)
  } else {
    s.beam([1.5, -0.8, 0.2], [1.5, 3.0, 0.2], 0.08, 0x7a4b32, 6).box(1.1, 0.7, 0.05, C.orange, { at: [2.05, 2.6, 0.2] })
    s.ball(0.5, C.blue, { at: [0, 0.3, -0.7], scale: [1, 1.2, 0.7] }, 10)
  }
  return s
}

/** A tree tall enough for a daring cat. */
export function catTree(): Sculpt {
  return new Sculpt()
    .pillar(0.7, 1.1, 9, 0x7a4b32, 0, -15, 0, 8)
    .rock(5.2, 0x4fae52, { at: [0, -5.4, 0] }, 1)
    .rock(3.6, 0x6cc85a, { at: [2.6, -3.9, 1.2] }, 1)
    .rock(3.2, 0x5ab954, { at: [-2.7, -4.2, -1] }, 1)
}

/** Getaway vehicles for the three chases. */
export function thiefModel(missionId: string): Sculpt {
  const s = new Sculpt()
  if (missionId === 's2-29') {
    duister(s, 0, 0.6, 0.9)
    s.box(3.2, 0.7, 3, C.navy, { at: [0, -1.1, 0] })
    s.box(3.2, 3.4, 0.6, C.violet, { at: [0, 0.6, -1.4], rot: [-0.12, 0, 0] })
    for (const x of [-1, 1]) s.box(0.5, 0.5, 2.4, C.violet, { at: [x * 1.6, 0, 0] })
  } else {
    s.ball(1.5, C.violet, { scale: [1, 0.95, 1.05] }, 18)
    face(s, 0.15, 1.24, 1.9, 0xff6a5a)
    button(s, 1.25, 0.5)
    if (missionId === 's2-8') {
      s.box(4.4, 2.6, 2.6, C.red, { at: [0, -2.9, -0.4] })
      for (let i = -3; i <= 3; i++) s.box(0.16, 2.62, 2.7, 0xa81d1c, { at: [i * 0.62, -2.9, -0.4] })
      s.beam([-1, -1.1, 0], [-1.6, -1.7, 0], 0.16, C.steel, 6).beam([1, -1.1, 0], [1.6, -1.7, 0], 0.16, C.steel, 6)
    } else {
      s.rock(1.7, C.yellow, { at: [0, -2.3, -0.3] }, 0, 0.7)
      s.beam([-1, -0.9, 0], [-0.9, -1.9, 0.6], 0.18, C.steel, 6).beam([1, -0.9, 0], [0.9, -1.9, 0.6], 0.18, C.steel, 6)
    }
  }
  for (const x of [-1, 1]) {
    s.tube(0.62, 0.62, 2.8, C.steel, { at: [x * 2.2, 0.1, -0.8], rot: [H, 0, 0] }, 14)
    s.ball(0.62, C.red, { at: [x * 2.2, 0.1, 0.6] }, 12)
    s.tube(0.44, 0.72, 0.6, C.navy, { at: [x * 2.2, 0.1, -2.4], rot: [H, 0, 0] }, 12)
  }
  return s
}

/** Dr. Duister himself: wild hair, green goggles, purple scarf. */
export function duister(s: Sculpt, x: number, y: number, k: number): void {
  s.ball(0.9 * k, C.navy, { at: [x, y, 0], scale: [1, 1.1, 0.8] }, 16)
  s.ring(0.62 * k, 0.24 * k, C.purple, { at: [x, y + 0.82 * k, 0], rot: [H, 0, 0] }, 16)
  s.ball(0.78 * k, 0xf0c39c, { at: [x, y + 1.62 * k, 0.05], scale: [0.88, 1.05, 0.92] }, 18)
  for (const [hx, hy, hz, rz, rx] of [[0, 0.72, -0.1, 0, 0], [0.42, 0.62, -0.1, -0.6, 0], [-0.42, 0.62, -0.1, 0.6, 0], [0.7, 0.3, -0.2, -1.1, 0], [-0.7, 0.3, -0.2, 1.1, 0], [0.2, 0.6, 0.3, -0.3, 0.6], [-0.24, 0.6, 0.3, 0.3, 0.6]]) {
    s.add(new Sculpt().cone(0.34 * k, 0.95 * k, C.ink, 0, 0, 0, 6).build(), C.navy, { at: [x + hx * k, y + (1.62 + hy) * k, hz * k], rot: [rx, 0, rz] })
  }
  for (const g of [-1, 1]) {
    s.ring(0.25 * k, 0.07 * k, C.ink, { at: [x + g * 0.3 * k, y + 1.7 * k, 0.72 * k] }, 16)
    s.ball(0.23 * k, 0x9cff57, { at: [x + g * 0.3 * k, y + 1.7 * k, 0.68 * k], scale: [1, 1, 0.4] }, 12, 0.7)
  }
  s.box(0.56 * k, 0.16 * k, 0.1 * k, C.white, { at: [x, y + 1.22 * k, 0.72 * k], rot: [0, 0, 0.06] })
  s.cone(0.12 * k, 0.4 * k, 0xe2b088, x, y + 1.36 * k, 0.78 * k, 5)
}

export interface BossModel {
  group: Group
  /** Raised and flashing while the boss is vulnerable. */
  button: Mesh
  arms: Object3D[]
  /** Swinging anchor or flail, pivot in the centre. */
  flail: Object3D | null
  flame: Mesh
  dispose(): void
}

/** Six giants, unit radius; scaled to the size the simulation asks for. */
export function bossModel(id: BossId): BossModel {
  const group = new Group()
  const material = paint({ vertexPaint: true, rim: 0.35, soft: 0.12 })
  const hot = paint({ vertexPaint: true })
  const ink = inkShell(0.05)
  const trash: Array<{ dispose(): void }> = [material, hot, ink]
  const part = (s: Sculpt, parent: Object3D = group, outline = true, mat = material): Mesh => {
    const g = s.build()
    trash.push(g)
    const mesh = new Mesh(g, mat)
    mesh.castShadow = true
    if (outline) mesh.add(new Mesh(g, ink))
    parent.add(mesh)
    return mesh
  }
  const body = new Sculpt()
  const arms: Object3D[] = []
  let flail: Object3D | null = null
  let top = 1.0

  const arm = (side: number, build: (s: Sculpt) => void, y = 0.35, x = 0.95): void => {
    const pivot = new Group()
    pivot.position.set(side * x, y, 0)
    const s = new Sculpt()
    build(s)
    part(s, pivot)
    pivot.userData.side = side
    group.add(pivot)
    arms.push(pivot)
  }

  switch (id) {
    case 'mega_vonk':
      body.ball(0.92, C.purple, { at: [0, 0.18, 0], scale: [1.05, 0.95, 0.9] }, 26)
      body.ball(0.78, C.night, { at: [0, -0.32, 0.03], scale: [1, 0.8, 0.95] }, 22)
      face(body, 0.36, 0.74, 0.95)
      body.add(boltGeometry(), C.yellow, { at: [0, -0.34, 0.74], scale: [0.5, 0.55, 0.12] }, 0.5)
      for (const x of [-1, 1]) for (let i = 0; i < 3; i++) body.ring(0.2, 0.05, 0xe8893a, { at: [x * (0.98 + i * 0.1), 0.4, 0], rot: [0, H, 0] }, 14, 0.2)
      for (const side of [-1, 1]) arm(side, (s) => {
        s.ball(0.3, C.purple, { at: [side * 0.18, 0, 0] }, 14)
        s.beam([side * 0.2, 0, 0], [side * 0.55, -0.55, 0.2], 0.15, C.night, 10)
        s.ring(0.22, 0.07, C.steel, { at: [side * 0.62, -0.74, 0.28], rot: [0.4, 0, 0] }, 14)
        s.ball(0.12, C.yellow, { at: [side * 0.62, -0.74, 0.28] }, 10, 0.9)
      })
      top = 1.02
      break
    case 'anker_bot':
      body.box(1.5, 1.35, 1.1, C.night, { at: [0, 0.05, 0] })
      body.tube(0.78, 0.78, 1.36, C.night, { at: [0, 0.05, 0] }, 24)
      body.box(1.54, 0.16, 1.14, C.blue, { at: [0, -0.42, 0] })
      body.box(1.2, 0.56, 0.14, C.blue, { at: [0, 0.32, 0.56] })
      face(body, 0.32, 0.62, 1.05)
      for (let i = -2; i <= 2; i++) body.ball(0.06, C.steel, { at: [i * 0.3, -0.42, 0.6] }, 8)
      for (const x of [-1, 1]) body.box(0.5, 0.4, 0.6, C.blue, { at: [x * 0.4, -0.86, 0.05] })
      body.tube(0.1, 0.1, 0.5, C.red, { at: [0.55, 0.92, -0.2] }, 10).tube(0.12, 0.12, 0.1, C.paper, { at: [0.55, 1.1, -0.2] }, 10)
      top = 0.76
      for (const side of [-1, 1]) arm(side, (s) => {
        s.beam([0, 0, 0], [side * 0.45, -0.3, 0.2], 0.13, C.blue, 10).ball(0.2, C.yellow, { at: [side * 0.5, -0.36, 0.22] }, 12)
      }, 0.1, 0.8)
      break
    case 'storm_sproeier':
      body.ball(0.98, C.green, { scale: [1, 0.96, 0.92] }, 26)
      body.ball(0.9, 0x1d8f52, { at: [0, -0.2, 0], scale: [1.02, 0.82, 0.94] }, 22)
      face(body, 0.34, 0.8, 1.05)
      body.tube(0.3, 0.3, 0.1, C.navy, { at: [0, -0.24, 0.86], rot: [H - 0.24, 0, 0] }, 20)
      body.tube(0.24, 0.24, 0.12, C.blue, { at: [0, -0.24, 0.88], rot: [H - 0.24, 0, 0] }, 20, 0.2)
      body.box(0.05, 0.2, 0.05, C.yellow, { at: [0.05, -0.2, 0.96], rot: [0, 0, -0.7] })
      for (const x of [-1, 1]) body.box(0.4, 0.36, 0.5, C.navy, { at: [x * 0.36, -0.98, 0.05] })
      body.ball(0.4, 0x7fd8ff, { at: [0, 0.1, -0.86], scale: [1.3, 1.3, 0.8] }, 16, 0.1)
      for (const side of [-1, 1]) arm(side, (s) => {
        s.tube(0.17, 0.17, 0.6, C.blue, { at: [side * 0.3, 0, 0], rot: [0, 0, H] }, 14)
        s.tube(0.26, 0.16, 0.24, C.navy, { at: [side * 0.68, 0, 0], rot: [0, 0, side * -H] }, 14)
        s.ball(0.15, 0x9fe8ff, { at: [side * 0.8, 0, 0] }, 10, 0.4)
      }, 0.1, 0.85)
      top = 0.94
      break
    case 'komeet_krak':
      body.box(1.3, 0.9, 0.95, C.purple, { at: [0, 0, 0] })
      body.ball(0.72, C.violet, { at: [0, -0.35, 0], scale: [1, 0.7, 0.8] }, 18)
      body.box(1.34, 0.12, 1.0, C.orange, { at: [0, -0.18, 0] })
      body.box(0.86, 0.62, 0.8, C.purple, { at: [0, 0.66, 0.08] })
      face(body, 0.68, 0.48, 0.8)
      for (const x of [-1, 1]) {
        body.box(0.56, 0.5, 0.86, C.violet, { at: [x * 0.88, 0.34, 0], rot: [0, 0, x * -0.16] })
        body.box(0.58, 0.1, 0.9, C.orange, { at: [x * 0.9, 0.12, 0], rot: [0, 0, x * -0.16] })
        body.rock(0.13, C.yellow, { at: [x * 0.9, 0.42, 0.46] }, 0, 0.6)
      }
      body.tube(0.3, 0.34, 1.5, C.navy, { at: [0.82, 0.98, 0.1], rot: [H, 0, 0] }, 18)
      body.ring(0.33, 0.07, C.orange, { at: [0.82, 0.98, 0.86] }, 20)
      body.ball(0.24, C.yellow, { at: [0.82, 0.98, 0.76] }, 12, 0.8)
      top = 0.98
      for (const side of [-1, 1]) arm(side, (s) => {
        s.beam([0, 0, 0], [side * 0.26, -0.62, 0.16], 0.17, C.night, 10)
        s.box(0.36, 0.42, 0.42, C.orange, { at: [side * 0.3, -0.74, 0.22] })
        s.box(0.4, 0.3, 0.46, C.purple, { at: [side * 0.3, -1.0, 0.24] })
      }, 0.1, 1.0)
      break
    case 'donder_reus':
      body.ball(0.86, C.night, { at: [0, 0.05, 0], scale: [1.05, 0.95, 0.8] }, 22)
      body.ball(0.6, C.navy, { at: [0, -0.62, 0], scale: [1, 0.7, 0.8] }, 18)
      body.ball(0.46, C.navy, { at: [0, 0.78, 0.12], scale: [0.95, 1, 0.95] }, 18)
      face(body, 0.8, 0.46, 0.7)
      for (const x of [-1, 1]) body.add(boltGeometry(), C.orange, { at: [x * 0.24, 0.12, 0.68], scale: [0.34, 0.42, 0.1] }, 0.6)
      for (const x of [-1, 1]) for (const [ox, oy, oz, r] of [[0, 0, 0, 0.42], [0.3, 0.1, 0.1, 0.32], [-0.2, 0.2, -0.1, 0.34], [0.12, 0.26, 0.12, 0.3], [0.1, -0.1, 0.24, 0.28]]) {
        body.ball(r, 0x4a4f72, { at: [x * (0.92 + ox), 0.52 + oy, oz] }, 14)
      }
      for (const x of [-1, 1]) body.box(0.4, 0.34, 0.6, C.orange, { at: [x * 0.34, -1.12, 0.08] })
      top = 1.16
      for (const side of [-1, 1]) arm(side, (s) => {
        s.beam([0, 0, 0], [side * 0.3, -0.5, 0.2], 0.2, C.purple, 10)
        s.box(0.5, 0.5, 0.54, C.navy, { at: [side * 0.36, -0.78, 0.3] })
        s.box(0.54, 0.12, 0.58, C.orange, { at: [side * 0.36, -0.56, 0.28] })
        for (let i = -1; i <= 2; i++) s.ball(0.1, C.purple, { at: [side * 0.36 + (i - 0.5) * 0.14, -0.9, 0.58] }, 8)
      }, 0.3, 0.98)
      break
    case 'dr_duister':
      body.ball(1.06, C.navy, { at: [0, -0.4, 0], scale: [1.12, 0.56, 1] }, 26)
      body.ring(1.02, 0.1, C.steel, { at: [0, -0.16, 0], rot: [H, 0, 0], scale: [1.1, 1, 1] }, 30)
      for (const [x, z] of [[-0.62, 0.78], [0.62, 0.78]]) body.box(0.36, 0.26, 0.2, C.yellow, { at: [x, -0.42, z] }, 0.6)
      for (const x of [-1, 1]) body.tube(0.22, 0.28, 0.5, C.steel, { at: [x * 1.16, -0.4, -0.2], rot: [H, 0, 0] }, 14)
      duister(body, 0, -0.1, 0.42)
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + Math.PI / 4
        body.beam([Math.cos(a) * 0.98, -0.12, Math.sin(a) * 0.9], [Math.cos(a) * 0.36, 1.0, Math.sin(a) * 0.36], 0.05, C.steel, 6)
      }
      body.tube(0.42, 0.42, 0.1, C.steel, { at: [0, 1.02, 0] }, 18)
      body.box(1.1, 0.06, 0.9, C.purple, { at: [0, 0.32, -0.92], rot: [0.5, 0, 0.1] })
      top = 1.06
      for (const side of [-1, 1]) arm(side, (s) => {
        s.beam([0, 0, 0], [side * 0.5, -0.36, 0.3], 0.08, C.steel, 8)
        s.ring(0.2, 0.06, C.purple, { at: [side * 0.6, -0.42, 0.42] }, 14)
        s.ball(0.1, 0xff6fae, { at: [side * 0.6, -0.42, 0.42] }, 8, 0.9)
      }, -0.3, 1.0)
      break
  }
  part(body)

  const b = new Sculpt()
  b.pillar(0.2, 0.24, 0.24, C.steel, 0, 0, 0, 16)
  b.pillar(0.36, 0.36, 0.2, C.red, 0, 0.22, 0, 22, 0.15)
  b.pillar(0.3, 0.34, 0.06, 0xff6a5a, 0, 0.4, 0, 22, 0.15)
  const buttonMesh = part(b)
  buttonMesh.position.y = top - 0.1
  buttonMesh.userData.y = top - 0.1

  if (id === 'anker_bot' || id === 'komeet_krak') {
    const holder = new Group()
    const s = new Sculpt()
    for (let i = 1; i < 16; i++) s.ring(0.016, 0.006, C.steel, { at: [i / 16.5, 0, 0], rot: [i % 2 ? H : 0, 0, 0], scale: [1.7, 1, 1] }, 8)
    if (id === 'anker_bot') {
      s.box(0.02, 0.17, 0.02, C.yellow, { at: [1, -0.06, 0] })
      s.ring(0.03, 0.01, C.yellow, { at: [1, 0.05, 0] }, 12)
      s.box(0.02, 0.02, 0.1, C.yellow, { at: [1, 0.0, 0] })
      s.add(new TorusGeometry(0.07, 0.014, 8, 16, Math.PI), C.blue, { at: [1, -0.08, 0], rot: [Math.PI, H, 0] })
    } else {
      s.rock(0.07, C.orange, { at: [1, 0, 0] }, 1, 0.7).rock(0.05, C.yellow, { at: [1.02, 0.02, 0.02] }, 1, 1)
    }
    part(s, holder, false)
    holder.visible = false
    flail = holder
  }

  const flames = new Sculpt()
  for (const x of [-0.36, 0.36]) {
    flames.add(new Sculpt().cone(0.2, 0.9, C.white, 0, 0, 0, 10).build(), C.orange, { at: [x, 0, 0], rot: [Math.PI, 0, 0] }, 0.9)
    flames.add(new Sculpt().cone(0.12, 0.6, C.white, 0, 0, 0, 10).build(), C.yellow, { at: [x, 0.02, 0.06], rot: [Math.PI, 0, 0] }, 1.1)
  }
  const flame = part(flames, group, false, hot)
  flame.position.y = id === 'dr_duister' ? -0.85 : -1.1

  return {
    group, button: buttonMesh, arms, flail, flame,
    dispose() {
      trash.forEach((t) => t.dispose())
      group.removeFromParent()
      flail?.removeFromParent()
    },
  }
}

export function cellGeometry(): BufferGeometry {
  return new Sculpt()
    .tube(1.5, 1.5, 3.2, C.green, {}, 16, 0.15)
    .tube(1.62, 1.62, 0.6, C.navy, { at: [0, 1.7, 0] }, 16)
    .tube(1.62, 1.62, 0.6, C.navy, { at: [0, -1.7, 0] }, 16)
    .tube(0.6, 0.6, 0.6, C.steel, { at: [0, 2.2, 0] }, 12)
    .add(boltGeometry(), C.yellow, { at: [0, 0, 1.5], scale: [2, 2.5, 0.3] }, 0.7)
    .add(boltGeometry(), C.yellow, { at: [0, 0, -1.5], rot: [0, Math.PI, 0], scale: [2, 2.5, 0.3] }, 0.7)
    .build()
}

/** Golden comic page that floats and turns. */
export function pageGeometry(): BufferGeometry {
  const s = new Sculpt()
  s.box(4.6, 6.2, 0.36, C.yellow, {}, 0.2)
  for (const z of [-1, 1]) {
    s.box(4.1, 5.7, 0.1, C.paper, { at: [0, 0, z * 0.2] }, 0.1)
    s.box(1.8, 2.3, 0.1, C.blue, { at: [-1.0, 1.5, z * 0.27] })
    s.box(1.8, 2.3, 0.1, C.red, { at: [1.0, 1.5, z * 0.27] })
    s.box(3.8, 2.5, 0.1, C.purple, { at: [0, -1.4, z * 0.27] })
    s.add(boltGeometry(), C.yellow, { at: [0, -1.4, z * 0.32], scale: [1.7, 2.2, 0.1] }, 0.4)
  }
  return s.build()
}

/** Swirling energy film inside the next ring. */
export function gateFilm(): { geometry: BufferGeometry; material: ShaderMaterial } {
  return {
    geometry: new CircleGeometry(1, 40),
    material: new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: 2,
      uniforms: { ...env, uPower: { value: 1 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 vP;
        uniform float uPower;
        ${PAINT_PARS}
        void main() {
          float r = length(vP);
          float a = atan(vP.y, vP.x);
          float ray = step(.5, fract((a / 6.28318) * 10. + r * .6 - uTime * .35));
          float edge = smoothstep(.55, 1., r);
          float alpha = (edge * .42 + ray * .16 * smoothstep(.15, .9, r)) * uPower;
          gl_FragColor = vec4(mix(vec3(1., .84, .04), vec3(1.), ray * .5), alpha);
        }`,
    }),
  }
}
