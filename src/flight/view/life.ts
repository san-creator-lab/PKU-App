import { Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three'
import { BASE, coastDistance, GROUND, inlandWater, terrainHeight } from '../sim/layout'
import { mulberry32, TAU, type Vec3 } from '../sim/math'
import { env } from './env'
import { Sculpt } from './geo'
import { C } from './models'
import { paint } from './paint'

export interface CityLife {
  group: Group
  update(dt: number, hero: Vec3): void
  /** One hot-air balloon for every complete diary day. */
  setBalloons(count: number): void
  dispose(): void
}

interface Car {
  ring: number
  street: number
  axis: 0 | 1
  s: number
  speed: number
  lane: number
}

const m = new Matrix4()
const q = new Quaternion()
const Y = new Vector3(0, 1, 0)
const one = new Vector3(1, 1, 1)
const zero = new Matrix4().makeScale(0, 0, 0)

/** Traffic, balloons and birds: a city that is awake. */
export function createLife(amount: number): CityLife {
  const group = new Group()
  const trash: Array<{ dispose(): void }> = []
  const rnd = mulberry32(31)

  // -- cars --------------------------------------------------------------------
  const carShape = new Sculpt()
    .box(2.6, 1.3, 5.4, 0xffffff, { at: [0, 1.2, 0] })
    .box(2.2, 1.1, 2.9, 0xffffff, { at: [0, 2.3, -0.3] })
    .box(2.24, 0.7, 2.94, 0x9fd6ee, { at: [0, 2.3, -0.3] })
    .box(2.3, 0.4, 0.2, 0xfff1b8, { at: [0, 1.3, 2.68] }, 0.9)
    .box(2.3, 0.4, 0.2, 0xff4d3d, { at: [0, 1.3, -2.68] }, 0.8)
    .box(2.8, 0.7, 1.1, 0x20243c, { at: [0, 0.55, 1.6] })
    .box(2.8, 0.7, 1.1, 0x20243c, { at: [0, 0.55, -1.6] })
    .build()
  const carMaterial = paint({ vertexPaint: true })
  const cars = new InstancedMesh(carShape, carMaterial, amount)
  cars.frustumCulled = false
  cars.castShadow = true
  trash.push(carShape, carMaterial, cars)
  const rings = [446, 500, 547, 601, 655, 709, 763, 817, 871, 925]
  const colors = [C.red, C.blue, C.yellow, C.green, C.paper, C.orange, C.purple]
  const list: Car[] = Array.from({ length: amount }, (_, i) => {
    const down = i % 5 < 2
    return {
      ring: down ? 0 : rings[Math.floor(rnd() * rings.length)],
      street: (Math.floor(rnd() * 8) - 4) * 92 + 46,
      axis: rnd() < 0.5 ? 0 : 1,
      s: rnd() * (down ? 720 : TAU),
      speed: 9 + rnd() * 8,
      lane: rnd() < 0.5 ? -1 : 1,
    }
  })
  const tint = paint({}).uniforms.uColor.value.clone()
  list.forEach((_, i) => cars.setColorAt(i, tint.setHex(colors[i % colors.length])))
  group.add(cars)

  // -- balloons ------------------------------------------------------------------
  const balloonColors: Array<[number, number]> = [[C.red, C.paper], [C.blue, C.yellow], [C.yellow, C.red], [C.green, C.paper], [C.purple, C.yellow], [C.orange, C.blue]]
  const balloons: Mesh[] = []
  const balloonMaterial = paint({ vertexPaint: true, soft: 0.1, surfaceCode: 'glowAmount += uNight * .22;' })
  trash.push(balloonMaterial)
  balloonColors.forEach(([a, b]) => {
    const s = new Sculpt()
    for (let i = 0; i < 8; i++) {
      const slice = new Sculpt().lathe([[0, 12], [5, 11.2], [8.6, 7.8], [9.6, 3], [8, -2.4], [4.4, -7.2], [2.4, -9]], 0xffffff, {}, 24).build()
      // keep one slice of the lathe per colour
      const pos = slice.getAttribute('position')
      const keep: number[] = []
      for (let t = 0; t < pos.count; t += 3) {
        const x = (pos.getX(t) + pos.getX(t + 1) + pos.getX(t + 2)) / 3
        const z = (pos.getZ(t) + pos.getZ(t + 1) + pos.getZ(t + 2)) / 3
        const k = Math.floor(((Math.atan2(z, x) + TAU) % TAU) / (TAU / 8))
        if (k === i) keep.push(t, t + 1, t + 2)
      }
      slice.setIndex(keep)
      s.add(slice, i % 2 ? a : b)
    }
    for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) s.beam([x, -9, z], [x * 0.9, -14, z * 0.9], 0.08, C.ink, 4)
    s.block(3.6, 2.8, 3.6, 0x9b6b45, 0, -16.6, 0).block(3.9, 0.5, 3.9, 0x7a4b32, 0, -14, 0)
    s.cone(0.8, 2, C.yellow, 0, -11.6, 0, 8, 1)
    const g = s.build()
    trash.push(g)
    for (let k = 0; k < 2; k++) {
      const mesh = new Mesh(g, balloonMaterial)
      mesh.castShadow = false
      mesh.visible = false
      balloons.push(mesh)
      group.add(mesh)
    }
  })

  // -- birds: little white ticks that scatter around the coast ----------------------
  const birdShape = new Sculpt()
    .box(1.5, 0.1, 0.5, 0xffffff, { at: [-0.75, 0.2, 0], rot: [0, 0.2, -0.35] })
    .box(1.5, 0.1, 0.5, 0xffffff, { at: [0.75, 0.2, 0], rot: [0, -0.2, 0.35] })
    .box(0.35, 0.3, 1.2, 0xffffff, {})
    .build()
  const birdMaterial = paint({ vertexPaint: true, vertexCode: 'transformed.y += abs(position.x) * sin(uTime * 9. + instanceMatrix[3].x) * .35;' })
  const birdCount = Math.round(amount * 0.4)
  const birds = new InstancedMesh(birdShape, birdMaterial, birdCount)
  birds.frustumCulled = false
  trash.push(birdShape, birdMaterial, birds)
  group.add(birds)
  const flocks = Array.from({ length: 6 }, (_, i) => ({ a: i * 1.05, r: 640 + rnd() * 420, y: 60 + rnd() * 90, w: 0.03 + rnd() * 0.03, scare: 0 }))

  const place = (x: number, z: number, yaw: number, i: number): void => {
    const h = terrainHeight(x, z)
    if (h > 12 || coastDistance(x, z) < 14 || inlandWater(x, z) < 9) {
      cars.setMatrixAt(i, zero)
      return
    }
    cars.setMatrixAt(i, m.compose(new Vector3(x, Math.max(GROUND, h), z), q.setFromAxisAngle(Y, yaw), one))
  }

  return {
    group,
    setBalloons(count) {
      balloons.forEach((b, i) => { b.visible = (i * 7) % balloons.length < count })
    },
    update(dt, hero) {
      const t = env.uTime.value
      list.forEach((c, i) => {
        if (c.ring) {
          c.s += (c.speed / c.ring) * c.lane * dt
          const r = c.ring + c.lane * 2.4
          place(Math.cos(c.s) * r, Math.sin(c.s) * r, c.lane > 0 ? -c.s : -c.s + Math.PI, i)
        } else {
          c.s = (c.s + c.speed * dt) % 720
          const along = (c.s - 360) * c.lane
          const side = c.street + c.lane * 4
          if (Math.hypot(along, side) > 366) cars.setMatrixAt(i, zero)
          else if (c.axis) place(side, along, c.lane > 0 ? 0 : Math.PI, i)
          else place(along, side, (c.lane * Math.PI) / 2, i)
        }
      })
      cars.instanceMatrix.needsUpdate = true

      balloons.forEach((b, i) => {
        if (!b.visible) return
        const a = i * 2.399 + t * 0.008
        const r = 170 + (i % 6) * 62
        b.position.set(BASE.x + Math.cos(a) * r, 128 + (i % 5) * 22 + Math.sin(t * 0.3 + i) * 5, BASE.z + Math.sin(a) * r)
        b.rotation.y = t * 0.1 + i
      })

      let n = 0
      flocks.forEach((f, k) => {
        f.a += f.w * dt * (1 + f.scare * 3)
        const cx = Math.cos(f.a) * f.r
        const cz = Math.sin(f.a) * f.r
        const near = Math.hypot(hero.x - cx, hero.y - f.y, hero.z - cz)
        f.scare += ((near < 60 ? 1 : 0) - f.scare) * Math.min(1, dt * 1.6)
        const per = Math.ceil(birdCount / flocks.length)
        for (let i = 0; i < per && n < birdCount; i++, n++) {
          const spread = 9 + f.scare * 34
          const bx = cx + Math.sin(i * 2.4 + t * 0.4) * spread
          const by = f.y + Math.cos(i * 1.7 + t * 0.6) * (4 + f.scare * 16)
          const bz = cz + Math.cos(i * 3.1 + t * 0.35) * spread
          birds.setMatrixAt(n, m.compose(new Vector3(bx, by, bz), q.setFromAxisAngle(Y, -f.a + k * 0.02), one))
        }
      })
      birds.instanceMatrix.needsUpdate = true
    },
    dispose() {
      trash.forEach((d) => d.dispose())
      group.removeFromParent()
    },
  }
}
