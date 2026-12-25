import { Group, Mesh, Quaternion, Vector3, type Object3D } from 'three'
import { clamp01, damp } from '../sim/math'
import { Sculpt } from './geo'
import type { HeroMotion } from './heroModel'
import { inkShell, paint } from './paint'

export interface Pet {
  group: Group
  /** Follows the hero; happy = small loop of joy. */
  update(dt: number, hero: Object3D, motion: HeroMotion): void
  celebrate(): void
  dispose(): void
}

const INK = 0x141414

/** The four shop pets, all able to keep up with a flying hero. */
export function createPet(id: string): Pet | null {
  const group = new Group()
  const inner = new Group()
  group.add(inner)
  const material = paint({ vertexPaint: true, rim: 0.3 })
  const ink = inkShell(0.014)
  const geometries: Array<{ dispose(): void }> = [material, ink]
  const part = (s: Sculpt, parent: Object3D = inner, outline = true): Mesh => {
    const g = s.build()
    geometries.push(g)
    const mesh = new Mesh(g, material)
    mesh.castShadow = true
    if (outline) mesh.add(new Mesh(g, ink))
    parent.add(mesh)
    return mesh
  }
  const eyes = (s: Sculpt, y: number, z: number, gap: number, r: number, color = INK): void => {
    for (const x of [-gap, gap]) {
      s.ball(r, 0xffffff, { at: [x, y, z] }, 10, 0.3)
      s.ball(r * 0.56, color, { at: [x, y, z + r * 0.62] }, 8)
      s.ball(r * 0.22, 0xffffff, { at: [x + r * 0.2, y + r * 0.25, z + r * 1.08] }, 6, 0.6)
    }
  }
  const flappers: Array<{ mesh: Mesh; side: number }> = []
  let animate: (t: number) => void = () => {}

  if (id === 'pet_robo') {
    const s = new Sculpt()
    s.ball(0.32, 0xdfe5f5, { scale: [1, 0.86, 1.2] }, 18)
    s.ring(0.3, 0.03, 0x00a8e8, { rot: [0, 0, 0], at: [0, 0, 0] }, 22, 0.8)
    s.ball(0.3, 0xf6f8ff, { at: [0, 0.32, 0.34], scale: [1.05, 0.92, 0.95] }, 18)
    s.box(0.42, 0.18, 0.1, 0x20243c, { at: [0, 0.34, 0.58] })
    for (const x of [-0.1, 0.1]) s.ball(0.05, 0x5ce7ff, { at: [x, 0.34, 0.64] }, 10, 1.2)
    s.ball(0.07, INK, { at: [0, 0.22, 0.66] }, 8)
    for (const x of [-1, 1]) s.box(0.12, 0.3, 0.05, 0x00a8e8, { at: [x * 0.3, 0.42, 0.28], rot: [0, 0, -x * 0.5] })
    for (const [x, z] of [[-0.17, 0.2], [0.17, 0.2], [-0.17, -0.22], [0.17, -0.22]]) {
      s.tube(0.07, 0.09, 0.2, 0x8f9ab8, { at: [x, -0.3, z] }, 10)
      s.cone(0.08, 0.2, 0xff9f1c, x, -0.6, z, 8, 1)
    }
    part(s)
    const tail = part(new Sculpt().beam([0, 0, 0], [0, 0.3, -0.14], 0.03, 0x8f9ab8, 6).ball(0.06, 0xd92b2a, { at: [0, 0.32, -0.15] }, 10, 0.9))
    tail.position.set(0, 0.12, -0.34)
    animate = (t) => { tail.rotation.z = Math.sin(t * 14) * 0.5 }
  } else if (id === 'pet_draak') {
    const s = new Sculpt()
    s.ball(0.32, 0x2fbf68, { scale: [0.95, 0.95, 1.15] }, 18)
    s.ball(0.24, 0xfff1a8, { at: [0, -0.08, 0.1], scale: [0.92, 0.95, 1.1] }, 16)
    s.ball(0.27, 0x39cf78, { at: [0, 0.34, 0.32], scale: [1, 0.92, 1.05] }, 18)
    s.ball(0.15, 0x6fe39c, { at: [0, 0.26, 0.55], scale: [1.15, 0.72, 0.9] }, 14)
    for (const x of [-0.05, 0.05]) s.ball(0.018, INK, { at: [x, 0.3, 0.68] }, 6)
    eyes(s, 0.42, 0.5, 0.11, 0.075, 0x7a3a00)
    for (const x of [-1, 1]) s.cone(0.05, 0.18, 0xfff8dc, x * 0.13, 0.54, 0.22, 8)
    for (let i = 0; i < 4; i++) s.cone(0.07, 0.15, 0xff9f1c, 0, 0.5 - i * 0.12, 0.08 - i * 0.14, 5)
    s.beam([0, -0.1, -0.3], [0, -0.02, -0.62], 0.08, 0x2fbf68, 8).beam([0, -0.02, -0.62], [0, 0.16, -0.82], 0.05, 0x2fbf68, 8).cone(0.09, 0.18, 0xff9f1c, 0, 0.14, -0.84, 4)
    part(s)
    for (const side of [-1, 1]) {
      const wing = part(new Sculpt()
        .beam([0, 0, 0], [side * 0.62, 0.2, 0.08], 0.03, 0x1d8f52, 6)
        .box(0.56, 0.02, 0.3, 0xff9f1c, { at: [side * 0.34, 0.08, -0.12], rot: [0, 0, side * 0.3] })
        .box(0.3, 0.02, 0.22, 0xffc05a, { at: [side * 0.5, 0.13, -0.3], rot: [0, side * 0.3, side * 0.3] }))
      wing.position.set(side * 0.2, 0.16, -0.06)
      flappers.push({ mesh: wing, side })
    }
  } else if (id === 'pet_uil') {
    const s = new Sculpt()
    s.ball(0.36, 0x7a5bc7, { scale: [1, 1.12, 0.95] }, 20)
    s.ball(0.27, 0xe9dcff, { at: [0, -0.08, 0.14], scale: [0.95, 1.05, 0.9] }, 16)
    for (let j = 0; j < 3; j++) for (let i = -1; i <= 1; i++) s.box(0.06, 0.04, 0.02, 0x9c7fe0, { at: [i * 0.11 + (j % 2 ? 0.05 : 0), -0.02 - j * 0.1, 0.375 - j * 0.02] })
    for (const x of [-0.14, 0.14]) {
      s.ball(0.155, 0xffd60a, { at: [x, 0.2, 0.25], scale: [1, 1, 0.5] }, 16, 0.3)
      s.ball(0.1, INK, { at: [x, 0.2, 0.3], scale: [1, 1, 0.5] }, 12)
      s.ball(0.035, 0xffffff, { at: [x + 0.03, 0.24, 0.35] }, 8, 0.6)
      s.cone(0.09, 0.2, 0x5a3da8, x * 1.4, 0.36, 0.05, 6)
    }
    s.add(new Sculpt().cone(0.055, 0.14, 0xff9f1c, 0, 0, 0, 6).build(), 0xff9f1c, { at: [0, 0.14, 0.33], rot: [2.6, 0, 0] })
    s.box(0.24, 0.03, 0.26, 0x5a3da8, { at: [0, -0.24, -0.36], rot: [0.5, 0, 0] })
    part(s)
    for (const side of [-1, 1]) {
      const wing = part(new Sculpt()
        .ball(0.3, 0x5a3da8, { at: [side * 0.3, 0, -0.04], scale: [1.1, 0.14, 0.62] }, 14)
        .ball(0.2, 0x7a5bc7, { at: [side * 0.52, 0, -0.12], scale: [1, 0.12, 0.6] }, 12))
      wing.position.set(side * 0.24, 0.06, 0)
      flappers.push({ mesh: wing, side })
    }
  } else if (id === 'pet_kat') {
    const s = new Sculpt()
    s.ball(0.3, 0xff9f4a, { scale: [0.9, 0.86, 1.3] }, 18)
    s.ball(0.27, 0xffab5e, { at: [0, 0.28, 0.36], scale: [1.08, 0.95, 0.95] }, 18)
    s.ball(0.12, 0xfff8dc, { at: [0, 0.2, 0.57], scale: [1.2, 0.75, 0.7] }, 12)
    s.ball(0.03, 0xd9476a, { at: [0, 0.25, 0.66] }, 8)
    eyes(s, 0.34, 0.54, 0.12, 0.07, 0x1d6b3a)
    for (const x of [-1, 1]) {
      s.cone(0.09, 0.2, 0xff9f4a, x * 0.17, 0.46, 0.32, 5)
      s.beam([x * 0.1, 0.21, 0.62], [x * 0.36, 0.25, 0.6], 0.008, INK, 4).beam([x * 0.1, 0.18, 0.62], [x * 0.36, 0.16, 0.6], 0.008, INK, 4)
    }
    for (let i = 0; i < 3; i++) s.box(0.3 - i * 0.03, 0.02, 0.06, 0xd9742a, { at: [0, 0.245, -0.02 - i * 0.12] })
    for (const [x, z] of [[-0.14, 0.24], [0.14, 0.24], [-0.14, -0.26], [0.14, -0.26]]) s.ball(0.09, 0xfff8dc, { at: [x, -0.25, z] }, 10)
    // jetpack
    for (const x of [-0.13, 0.13]) {
      s.tube(0.1, 0.1, 0.42, 0xd92b2a, { at: [x, 0.32, -0.16], rot: [Math.PI / 2, 0, 0] }, 12)
      s.ball(0.1, 0xfff8dc, { at: [x, 0.32, 0.06] }, 10)
      s.tube(0.07, 0.11, 0.08, 0x20243c, { at: [x, 0.32, -0.4], rot: [Math.PI / 2, 0, 0] }, 10)
    }
    part(s)
    const flame = part(new Sculpt()
      .add(new Sculpt().cone(0.09, 0.42, 0xffd60a, 0, 0, 0, 8).build(), 0xffc21a, { at: [-0.13, 0.32, -0.44], rot: [-Math.PI / 2, 0, 0] }, 1.2)
      .add(new Sculpt().cone(0.09, 0.42, 0xffd60a, 0, 0, 0, 8).build(), 0xffc21a, { at: [0.13, 0.32, -0.44], rot: [-Math.PI / 2, 0, 0] }, 1.2), inner, false)
    const tail = part(new Sculpt().beam([0, 0, 0], [0, 0.1, -0.24], 0.045, 0xff9f4a, 8).beam([0, 0.1, -0.24], [0, 0.32, -0.32], 0.04, 0xd9742a, 8))
    tail.position.set(0, 0, -0.36)
    animate = (t) => {
      flame.scale.set(1, 1, 0.8 + Math.sin(t * 40) * 0.25)
      tail.rotation.z = Math.sin(t * 5) * 0.4
    }
  } else {
    return null
  }

  const target = new Vector3()
  const offset = new Vector3()
  const q = new Quaternion()
  const position = new Vector3()
  let started = false
  let joy = 0

  return {
    group,
    celebrate() { joy = 1.2 },
    update(dt, hero, motion) {
      const t = motion.time
      const speed = motion.velocity.length()
      hero.getWorldQuaternion(q)
      const s = hero.scale.x
      offset.set(1.9 + Math.sin(t * 0.7) * 0.25, 0.55 + Math.sin(t * 1.9) * 0.18, -0.5 - clamp01(speed / 90) * 0.9).multiplyScalar(s)
      if (joy > 0) {
        joy -= dt
        const a = joy * 10
        offset.y += Math.sin(a) * 1.1 * s
        offset.z += Math.cos(a) * 1.1 * s
      }
      offset.applyQuaternion(q)
      hero.getWorldPosition(target).add(offset)
      if (!started || position.distanceToSquared(target) > 900) {
        started = true
        position.copy(target)
      }
      // follow in the moving frame so speed never leaves the pet behind
      position.addScaledVector(motion.velocity, dt)
      const k = 5.5
      position.set(damp(position.x, target.x, k, dt), damp(position.y, target.y, k, dt), damp(position.z, target.z, k, dt))
      group.position.copy(position)
      const parent = group.parent
      if (parent) parent.worldToLocal(group.position)
      group.quaternion.slerp(q, 1 - Math.exp(-7 * dt))
      group.scale.setScalar(s * 1.05)
      inner.rotation.set(Math.sin(t * 3.1) * 0.08, 0, Math.sin(t * 1.7) * 0.12)
      const rate = 9 + speed * 0.05
      for (const f of flappers) f.mesh.rotation.z = f.side * (0.25 + Math.sin(t * rate) * 0.7)
      animate(t)
    },
    dispose() {
      geometries.forEach((g) => g.dispose())
      group.removeFromParent()
    },
  }
}
