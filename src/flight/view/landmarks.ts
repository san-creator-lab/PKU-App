import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  TorusGeometry,
  Vector3,
} from 'three'
import { BASE, BRIDGE, CHANNEL, districtById, GROUND, ISLE_SHAPES, terrainHeight } from '../sim/layout'
import { mulberry32, TAU } from '../sim/math'
import { env } from './env'
import { Sculpt } from './geo'
import { PAINT_PARS } from './glsl'
import { paint } from './paint'

export interface CityPanelInfo {
  heroName: string
  streak: number
  stamps: number
  starTotal: number
}

export interface Landmarks {
  group: Group
  update(dt: number): void
  /** Personal messages on the billboards and the airship. */
  setPanels(info: CityPanelInfo): void
  /** Four stamp beams above the hero base: one per logged moment of today. */
  setBeams(done: [boolean, boolean, boolean, boolean]): void
  /** Raise or lower the storm around Dr. Duister's tower (0..1). */
  setTowerStorm(v: number): void
  dispose(): void
}

const INK = 0x20243c
const PAPER = 0xfff8dc
const YELLOW = 0xffd60a
const RED = 0xd92b2a
const BLUE = 0x00a8e8
const GREEN = 0x2ecc71
const PURPLE = 0x8b5cf6

export function createLandmarks(): Landmarks {
  const group = new Group()
  const disposables: Array<{ dispose(): void }> = []
  const surface = paint({ vertexPaint: true, surfaceCode: 'glowAmount *= .35 + .65 * uNight;' })
  const glowing = paint({ vertexPaint: true })
  disposables.push(surface, glowing)
  const spinners: Array<(t: number, dt: number) => void> = []

  const add = (s: Sculpt, material = surface, parent: Object3D = group, shadow = true): Mesh => {
    const geometry = s.build()
    const mesh = new Mesh(geometry, material)
    mesh.castShadow = shadow
    mesh.receiveShadow = shadow
    parent.add(mesh)
    disposables.push(geometry)
    return mesh
  }

  // ---------------------------------------------------------------- Stroomhuis
  {
    const s = new Sculpt()
    s.block(120, 30, 62, 0xb5493a, -800, GROUND, 210)
    s.block(124, 3, 66, PAPER, -800, GROUND + 30, 210)
    for (let i = 0; i < 9; i++) {
      s.block(7, 20, 1.4, 0x9fd6ee, -848 + i * 12, GROUND + 5, 241.4, 0, 0.7)
      s.block(3, 30, 2.4, 0x8e382c, -854 + i * 12, GROUND, 241.4)
    }
    s.block(30, 14, 3, YELLOW, -800, GROUND + 28, 243)
    s.block(24, 9, 1, RED, -800, GROUND + 30.5, 244.6)
    for (const x of [-842, -812, -782]) {
      s.pillar(5, 7.5, 94, 0xc9583f, x, GROUND, 172, 18)
      for (const y of [58, 74, 90]) s.tube(5.7, 6, 6, PAPER, { at: [x, y, 172] }, 18)
      s.tube(4.2, 4.2, 1, INK, { at: [x, 97, 172] }, 18)
    }
    const cooling: Array<[number, number]> = [[34, 0], [28, 20], [23, 45], [22, 58], [25, 80], [23.6, 80], [20.6, 58]]
    s.lathe(cooling, 0xe9e2d0, { at: [-900, GROUND, 320] }, 32)
    s.lathe(cooling, 0xe9e2d0, { at: [-816, GROUND, 360] }, 32)
    for (const [x, z] of [[-900, 320], [-816, 360]]) {
      s.ring(25.2, 1.2, RED, { at: [x, GROUND + 78, z], rot: [Math.PI / 2, 0, 0] })
      s.ring(23.2, 1, RED, { at: [x, GROUND + 66, z], rot: [Math.PI / 2, 0, 0] })
    }
    // coil tower
    s.pillar(5, 10, 104, 0x4a5684, -690, GROUND, 300, 12)
    for (let i = 0; i < 12; i++) s.ring(9.6 - i * 0.35, 1.1, i % 2 ? 0xe8893a : 0xffb347, { at: [-690, 18 + i * 7.4, 300], rot: [Math.PI / 2, 0, 0] }, 28)
    s.ring(17, 3.6, 0xdfe5f5, { at: [-690, 116, 300], rot: [Math.PI / 2, 0, 0] }, 36)
    s.ball(9, 0xf6f8ff, { at: [-690, 124, 300], scale: [1, 0.8, 1] }, 20)
    s.pillar(26, 30, 5, 0x6d7599, -690, GROUND, 300, 24)
    // pylons marching into the city
    for (let i = 0; i < 4; i++) {
      const x = -610 + i * 58
      const z = 250 - i * 46
      for (const [ox, oz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) s.beam([x + ox, GROUND, z + oz], [x + ox * 0.2, 46, z + oz * 0.2], 0.7, 0x5c668f, 5)
      s.block(26, 1.6, 1.6, 0x5c668f, x, 34, z)
      s.block(20, 1.6, 1.6, 0x5c668f, x, 41, z)
      if (i < 3) {
        for (const o of [-12, 0, 12]) {
          let prev: [number, number, number] = [x + o, 34, z]
          for (let k = 1; k <= 6; k++) {
            const t = k / 6
            const next: [number, number, number] = [x + o + 58 * t, 34 - Math.sin(t * Math.PI) * 5, z - 46 * t]
            s.beam(prev, next, 0.22, INK, 4)
            prev = next
          }
        }
      }
    }
    add(s)

    // orb with lightning arcs
    const orb = new Sculpt().ball(6, 0xffe45c, { at: [0, 0, 0] }, 18, 1.4)
    const orbMesh = add(orb, glowing, group, false)
    orbMesh.position.set(-690, 142, 300)
    const arcs = lightningMaterial(0xfff3a0)
    disposables.push(arcs)
    for (let i = 0; i < 5; i++) {
      const g = new PlaneGeometry(44, 9)
      g.translate(22, 0, 0)
      disposables.push(g)
      const arc = new Mesh(g, arcs)
      arc.position.copy(orbMesh.position)
      group.add(arc)
      const phase = i * 1.7
      spinners.push((t) => {
        const beat = Math.floor(t * 5 + phase)
        arc.rotation.set(Math.sin(beat * 12.9) * 0.9, beat * 2.4 + i, Math.sin(beat * 4.1) * 0.7)
        arc.visible = Math.sin(beat * 7.7) > -0.2
      })
    }
    spinners.push((t) => orbMesh.scale.setScalar(1 + Math.sin(t * 9) * 0.07))
  }

  // Dutch windmills on the dyke, wind turbines at sea
  {
    const spots: Array<[number, number, number]> = [[-985, 60, 0.4], [-975, 160, 0.7], [-560, 660, -0.6], [560, -560, 2.4], [980, -60, 1.8]]
    const body = new Sculpt()
      .pillar(5.2, 8.2, 16, 0x8a5a3c, 0, 0, 0, 8)
      .pillar(4.2, 5.4, 9, 0x3f6e58, 0, 16, 0, 8)
      .ring(9.4, 0.7, PAPER, { at: [0, 9, 0], rot: [Math.PI / 2, 0, 0] }, 20)
      .add(new TorusGeometry(4.4, 0.6, 6, 16), PAPER, { at: [0, 25, 0], rot: [Math.PI / 2, 0, 0] })
      .cone(4.8, 5, 0x5b3a2a, 0, 25, 0, 8)
      .block(2.6, 4.6, 0.5, 0x2c5a48, 0, 0, 8.2)
      .block(1.8, 2.2, 0.5, 0x9fd6ee, 0, 12, 6.2, 0, 0.8)
    const bodyGeometry = body.build()
    const blades = new Sculpt()
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU
      const c = Math.cos(a)
      const n = Math.sin(a)
      blades.beam([0, 0, 0], [c * 17, n * 17, 0], 0.35, 0x6b4430, 5)
      for (let k = 3; k < 17; k += 2) {
        blades.beam([c * k, n * k, 0], [c * k - n * 3.4, n * k + c * 3.4, 0], 0.16, PAPER, 4)
      }
      blades.box(13.5, 3, 0.12, i % 2 ? RED : PAPER, { at: [c * 10 - n * 1.9, n * 10 + c * 1.9, 0.1], rot: [0, 0, a] })
    }
    blades.ball(1.2, YELLOW, { at: [0, 0, 0.4] }, 10)
    const bladeGeometry = blades.build()
    disposables.push(bodyGeometry, bladeGeometry)
    spots.forEach(([x, z, r], i) => {
      const mill = new Mesh(bodyGeometry, surface)
      mill.position.set(x, terrainHeight(x, z) - 0.4, z)
      mill.rotation.y = r
      mill.scale.setScalar(1.25)
      mill.castShadow = mill.receiveShadow = true
      const rotor = new Mesh(bladeGeometry, surface)
      rotor.position.set(0, 25.5, 6)
      rotor.castShadow = true
      mill.add(rotor)
      group.add(mill)
      spinners.push((_t, dt) => { rotor.rotation.z -= dt * (0.8 + i * 0.09) })
    })
    const mast = new Sculpt().pillar(1.1, 2.4, 78, 0xffffff, 0, 0, 0, 12).box(3.4, 3.4, 9, 0xffffff, { at: [0, 78, 0] }).build()
    const rotorG = new Sculpt().ball(2, RED, { at: [0, 0, 1] }, 12)
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU
      rotorG.box(34, 2.4, 0.6, 0xffffff, { at: [Math.cos(a) * 18, Math.sin(a) * 18, 0.4], rot: [0, 0, a] })
      rotorG.box(6, 2.5, 0.7, RED, { at: [Math.cos(a) * 32, Math.sin(a) * 32, 0.4], rot: [0, 0, a] })
    }
    const rotorGeometry = rotorG.build()
    disposables.push(mast, rotorGeometry)
    for (let i = 0; i < 7; i++) {
      const x = -1230 - (i % 2) * 110
      const z = -60 + i * 104
      const pole = new Mesh(mast, surface)
      pole.position.set(x, -1, z)
      pole.rotation.y = -Math.PI / 2 + 0.2
      const rotor = new Mesh(rotorGeometry, surface)
      rotor.position.set(0, 78, 5)
      pole.add(rotor)
      group.add(pole)
      spinners.push((_t, dt) => { rotor.rotation.z -= dt * 1.1 })
    }
  }

  // ----------------------------------------------------------------- Havenbrug
  {
    const s = new Sculpt()
    const { z, x0, x1, deck, pylon } = BRIDGE
    s.box(x1 - x0, 3.4, 20, 0xc8503c, { at: [CHANNEL.x, deck - 1, z] })
    s.box(x1 - x0, 0.6, 15, 0x7c7f98, { at: [CHANNEL.x, deck + 1, z] })
    for (let i = 0; i < 26; i++) s.box(6, 0.2, 0.5, PAPER, { at: [x0 + 10 + i * 16, deck + 1.5, z] })
    for (const px of [x0 + 80, x1 - 80]) {
      for (const o of [-11, 11]) {
        s.block(7, pylon, 5, RED, px, 0, z + o)
        s.block(9, 4, 7, PAPER, px, pylon, z + o)
        s.ball(2.2, 0xffe08a, { at: [px, pylon + 6, z + o] }, 10, 1.2)
      }
      for (const y of [deck + 26, deck + 54, pylon - 8]) s.box(6, 4.5, 22, RED, { at: [px, y, z] })
      s.block(18, 12, 34, 0xb9b2a4, px, -4, z)
    }
    for (const o of [-9.5, 9.5]) {
      const cable = (ax: number, ay: number, bx: number, by: number, sag: number): void => {
        let prev: [number, number, number] = [ax, ay, z + o]
        const n = 14
        for (let i = 1; i <= n; i++) {
          const t = i / n
          const p: [number, number, number] = [ax + (bx - ax) * t, ay + (by - ay) * t - Math.sin(t * Math.PI) * sag, z + o]
          s.beam(prev, p, 0.65, YELLOW, 6)
          if (i < n) s.beam(p, [p[0], deck, z + o], 0.2, 0xf6e6a8, 4)
          prev = p
        }
      }
      cable(x0 + 80, pylon + 2, x1 - 80, pylon + 2, 74)
      cable(x0, deck, x0 + 80, pylon + 2, 12)
      cable(x1 - 80, pylon + 2, x1, deck, 12)
      s.box(x1 - x0, 1.2, 0.5, PAPER, { at: [CHANNEL.x, deck + 3, z + o] })
    }
    for (const [x, w] of [[x0 - 30, 80], [x1 + 30, 80]]) {
      s.box(w, 3.4, 20, 0xc8503c, { at: [x, deck - 1 - 15, z], rot: [0, 0, x < CHANNEL.x ? 0.4 : -0.4] })
    }
    add(s)

    // gantry cranes
    const crane = new Sculpt()
    for (const [ox, oz] of [[-8, -10], [8, -10], [-8, 10], [8, 10]]) crane.block(2, 44, 2, BLUE, ox, 0, oz)
    crane.box(20, 2.6, 2.6, BLUE, { at: [0, 26, 10] }).box(20, 2.6, 2.6, BLUE, { at: [0, 26, -10] })
    crane.box(18, 3, 22, 0x0086ba, { at: [0, 44, 0] })
    crane.box(5, 4, 92, BLUE, { at: [0, 48, 20] })
    crane.block(3, 18, 3, BLUE, 0, 50, -2)
    crane.beam([0, 67, -2], [0, 50, 62], 0.4, INK, 4).beam([0, 67, -2], [0, 50, -24], 0.4, INK, 4)
    crane.block(7, 6, 6, YELLOW, 0, 37, 30)
    crane.beam([0, 37, 30], [0, 18, 30], 0.3, INK, 4)
    crane.block(12, 5.4, 5.6, RED, 0, 12, 30)
    crane.block(6, 5, 6, PAPER, 0, 50, -20)
    const craneGeometry = crane.build()
    disposables.push(craneGeometry)
    for (const side of [-1, 1]) {
      for (const cz of [680, 880, 960]) {
        const c = new Mesh(craneGeometry, surface)
        c.position.set(CHANNEL.x + side * (CHANNEL.half + 17), GROUND - 0.5, cz)
        c.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2
        c.castShadow = c.receiveShadow = true
        group.add(c)
      }
    }

    // ships
    const ship = (hull: number, stripe: number, seed: number): Sculpt => {
      const r = mulberry32(seed)
      const h = new Sculpt()
      h.box(22, 11, 96, hull, { at: [0, 4, 0] })
      h.box(22.4, 2, 96.4, stripe, { at: [0, 7.4, 0] })
      h.box(15.6, 11, 15.6, hull, { at: [0, 4, 48], rot: [0, Math.PI / 4, 0] })
      h.block(18, 12, 12, PAPER, 0, 9, -38)
      h.block(20, 3.4, 9, 0x9fd6ee, 0, 17, -37, 0, 0.6)
      h.pillar(2.4, 3, 9, RED, 0, 21, -41, 12)
      const boxes = [RED, BLUE, YELLOW, GREEN, 0xff9f1c, PAPER]
      for (let i = 0; i < 5; i++) for (let j = -1; j <= 1; j++) for (let k = 0; k < 1 + Math.floor(r() * 3); k++) {
        h.box(6.2, 5, 12, boxes[Math.floor(r() * 6)], { at: [j * 6.6, 12 + k * 5.2, -22 + i * 13] })
      }
      return h
    }
    const boats: Array<[number, number, number, number, number]> = [[INK, RED, 230, 700, 0.05], [0xb5493a, PAPER, 330, 960, Math.PI], [0x1c6e8c, YELLOW, 60, 1330, 1.2]]
    boats.forEach(([hull, stripe, x, bz, r], i) => {
      const b = add(ship(hull, stripe, 5 + i))
      b.position.set(x, 0, bz)
      b.rotation.y = r
      spinners.push((t) => {
        b.position.y = Math.sin(t * 0.7 + i) * 0.5
        b.rotation.z = Math.sin(t * 0.5 + i * 2) * 0.012
      })
    })

    // lighthouse
    const lx = CHANNEL.x + 190
    const l = new Sculpt()
    l.pillar(12, 14, 6, 0xb9b2a4, lx, -1, 1010, 20)
    for (let i = 0; i < 6; i++) l.pillar(6.2 - i * 0.45, 6.65 - i * 0.45, 9, i % 2 ? PAPER : RED, lx, 5 + i * 9, 1010, 18)
    l.tube(5.4, 5.4, 1.2, INK, { at: [lx, 59.5, 1010] }, 18)
    l.pillar(3, 3, 6, 0xffeeb0, lx, 60, 1010, 14, 1.3)
    l.cone(4.4, 5, RED, lx, 66, 1010, 14)
    add(l)
    const beamMaterial = beam(0xfff1b0, 0.34)
    disposables.push(beamMaterial)
    const lightBeam = new Object3D()
    lightBeam.position.set(lx, 63, 1010)
    for (const r of [0, Math.PI]) {
      const g = coneBeam(260, 26)
      disposables.push(g)
      const cone = new Mesh(g, beamMaterial)
      cone.rotation.set(0, r, 0)
      lightBeam.add(cone)
    }
    group.add(lightBeam)
    spinners.push((t) => {
      lightBeam.rotation.y = t * 0.5
      lightBeam.visible = env.uNight.value > 0.3
    })
  }

  // ----------------------------------------------------------------- Parkweide
  {
    const fx = 700
    const fz = 60
    const legs = new Sculpt()
    for (const o of [-9, 9]) {
      legs.beam([fx - 22, GROUND, fz + o], [fx, 48, fz + o * 0.7], 1.3, PAPER, 8)
      legs.beam([fx + 22, GROUND, fz + o], [fx, 48, fz + o * 0.7], 1.3, PAPER, 8)
    }
    legs.tube(2.4, 2.4, 16, RED, { at: [fx, 48, fz], rot: [Math.PI / 2, 0, 0] })
    legs.block(40, 3, 24, 0xe9cf9a, fx, GROUND - 0.4, fz)
    add(legs)
    const wheel = new Sculpt()
    for (const o of [-5, 5]) wheel.ring(38, 0.9, YELLOW, { at: [0, 0, o] }, 48, 0.5)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU
      const x = Math.cos(a) * 38
      const y = Math.sin(a) * 38
      for (const o of [-5, 5]) wheel.beam([0, 0, o], [x, y, o], 0.32, PAPER, 4)
      wheel.beam([x, y, -5], [x, y, 5], 0.5, RED, 5)
      wheel.ball(0.9, i % 2 ? 0xff8fb1 : 0x9fe8ff, { at: [x * 1.02, y * 1.02, 5.6] }, 8, 1.3)
    }
    const wheelMesh = add(wheel)
    wheelMesh.position.set(fx, 48, fz)
    const cabinColors = [RED, BLUE, YELLOW, GREEN, PURPLE, 0xff9f1c]
    const cabins: Mesh[] = []
    for (let i = 0; i < 16; i++) {
      const cabin = add(new Sculpt().block(4.4, 3.2, 5, cabinColors[i % 6], 0, -4.6, 0).block(4.8, 0.8, 5.4, PAPER, 0, -1.6, 0).block(0.4, 2.4, 0.4, INK, 1.9, -1.8, 2).block(0.4, 2.4, 0.4, INK, -1.9, -1.8, -2))
      cabins.push(cabin)
    }
    spinners.push((t) => {
      const spin = t * 0.12
      wheelMesh.rotation.z = spin
      cabins.forEach((c, i) => {
        const a = (i / 16) * TAU + spin
        c.position.set(fx + Math.cos(a) * 38, 48 + Math.sin(a) * 38, fz)
      })
    })

    const g = new Sculpt()
    // greenhouse dome
    g.ball(39, 0xaee6f2, { at: [910, GROUND, 80], scale: [1, 0.72, 1] }, 24, 0.12)
    for (let i = 0; i < 8; i++) g.add(new TorusGeometry(39.4, 0.7, 5, 32, Math.PI), PAPER, { at: [910, GROUND, 80], rot: [0, (i / 8) * Math.PI, 0], scale: [1, 0.72, 1] })
    g.ring(39.4, 1.4, PAPER, { at: [910, GROUND + 1, 80], rot: [Math.PI / 2, 0, 0] })
    // hedge maze
    const maze = ['#########', '#...#...#', '#.#.#.#.#', '#.#...#.#', '#.#####.#', '#...#...#', '###.#.###', '#.......#', '####.####']
    maze.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '#') g.block(9.6, 6, 8, 0x3f9a52, 602 + i * 9.6, GROUND - 0.5, 268 + j * 8)
    }))
    g.pillar(1, 1, 12, RED, 640, GROUND, 300, 10).ball(3, YELLOW, { at: [640, 16, 300] }, 14, 0.5)
    // bandstand
    g.pillar(11, 12, 2.4, PAPER, 820, GROUND, 180, 10)
    for (let i = 0; i < 8; i++) g.pillar(0.5, 0.5, 9, PAPER, 820 + Math.cos((i / 8) * TAU) * 9, GROUND + 2, 180 + Math.sin((i / 8) * TAU) * 9, 6)
    g.cone(13, 6, RED, 820, GROUND + 11, 180, 10).ball(1.2, YELLOW, { at: [820, GROUND + 18, 180] }, 8)
    // pier with paddle boats
    g.block(6, 1, 30, 0x9b6b45, 850, 2.6, 372)
    for (let i = 0; i < 5; i++) {
      const x = 800 + i * 24
      const bz = 296 + Math.sin(i * 2.2) * 26
      g.block(3.6, 1.6, 6, i % 2 ? RED : BLUE, x, 2.4, bz, i).block(3.6, 0.4, 4, PAPER, x, 6, bz, i).block(0.3, 3, 0.3, INK, x, 3.4, bz, i)
    }
    add(g)
  }

  // -------------------------------------------------------------- Kometenplein
  {
    const s = new Sculpt()
    s.pillar(16, 18, 3, PAPER, 0, GROUND, 0, 24)
    s.pillar(12, 14, 3, 0xe9cf9a, 0, GROUND + 3, 0, 24)
    s.pillar(4.4, 6.4, 40, 0x6f5bd0, 0, GROUND + 6, 0, 12)
    for (let i = 0; i < 6; i++) s.ring(6.4 - i * 0.32, 0.7, YELLOW, { at: [0, 13 + i * 6, 0], rot: [Math.PI / 2, 0, 0] }, 20)
    add(s)
    const comet = new Sculpt()
    comet.rock(7.4, 0xffc93c, {}, 1, 0.5)
    comet.rock(5, 0xfff1a8, { at: [1.6, 0.6, 1.6] }, 1, 0.9)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU
      comet.add(new TorusGeometry(24 + i * 1.6, 1.5 - i * 0.18, 6, 24, 1.1), [RED, 0xff9f1c, YELLOW, PAPER, BLUE][i], { at: [-24 - i * 1.6, 0, 0], rot: [Math.sin(a) * 0.2, 0, 0] }, 0.35)
    }
    const cometMesh = add(comet)
    cometMesh.position.set(0, 58, 0)
    spinners.push((t) => {
      cometMesh.rotation.y = t * 0.35
      cometMesh.position.y = 58 + Math.sin(t * 1.1) * 1.6
    })
  }

  // ---------------------------------------------------------------- Wolkenpiek
  {
    const p = districtById('wolkenpiek')
    const top = terrainHeight(p.x, p.z)
    const s = new Sculpt()
    s.pillar(22, 28, 30, 0x8c86a6, p.x, top - 24, p.z, 20)
    s.pillar(18, 19, 12, PAPER, p.x, top + 5, p.z, 24)
    s.ball(17, 0xdfe5f5, { at: [p.x, top + 16, p.z] }, 24)
    s.ring(17.4, 1, RED, { at: [p.x, top + 17, p.z], rot: [Math.PI / 2, 0, 0] })
    s.tube(3, 4, 20, 0x4a5684, { at: [p.x + 9, top + 30, p.z + 6], rot: [0.5, 0, -0.7] }, 16)
    s.block(5, 6, 1, 0xffe08a, p.x, top + 6, p.z + 18.6, 0, 1)
    // floating islands: stepping stones above the clouds
    for (const [x, y, z, r] of ISLE_SHAPES) {
      s.rock(r, 0x8a7f9e, { at: [x, y - r * 0.62, z], scale: [1, 1.05, 1] }, 1)
      s.tube(r * 0.98, r * 0.86, 5, 0x76c85c, { at: [x, y - 1.4, z] }, 14)
      s.cone(3.6, 11, 0x3aa068, x + r * 0.3, y + 1, z - r * 0.2, 8)
      s.cone(2.8, 8, 0x4cb878, x - r * 0.35, y + 1, z + r * 0.3, 8)
      s.rock(3.6, 0x9fe8ff, { at: [x - r * 0.1, y + 4, z - r * 0.4], scale: [0.6, 1.7, 0.6] }, 0, 0.9)
      s.rock(2.4, 0xc9a6ff, { at: [x + r * 0.1, y + 3, z - r * 0.5], scale: [0.6, 1.5, 0.6] }, 0, 0.9)
    }
    add(s)
    // cable car
    const from = new Vector3(20, 26, -470)
    const to = new Vector3(p.x - 6, top + 4, p.z + 24)
    const line = new Sculpt()
    line.beam([from.x - 2.4, from.y, from.z], [to.x - 2.4, to.y, to.z], 0.3, INK, 4)
    line.beam([from.x + 2.4, from.y, from.z], [to.x + 2.4, to.y, to.z], 0.3, INK, 4)
    line.block(20, 22, 14, 0xb5493a, from.x, GROUND, from.z).block(22, 3, 16, PAPER, from.x, 24, from.z)
    add(line)
    const cabin = new Sculpt().block(5.4, 5, 7, RED, 0, -9, 0).block(5.6, 1.8, 7.2, 0x9fd6ee, 0, -6.6, 0, 0, 0.7).block(5.8, 0.7, 7.4, PAPER, 0, -4, 0).block(0.4, 4.4, 0.4, INK, 0, -4, 0).build()
    disposables.push(cabin)
    for (let i = 0; i < 4; i++) {
      const c = new Mesh(cabin, surface)
      group.add(c)
      const lane = i % 2 ? 1 : -1
      spinners.push((t) => {
        const u = (t * 0.022 + i / 4) % 1
        const k = lane > 0 ? u : 1 - u
        c.position.lerpVectors(from, to, k)
        c.position.x += lane * 2.4
      })
    }
  }

  // ---------------------------------------------------- Toren van Dr. Duister
  const storm = new Group()
  {
    const p = districtById('toren_duister')
    const y = terrainHeight(p.x, p.z) - 6
    const s = new Sculpt()
    s.lathe([[40, 0], [27, 12], [22, 60], [18, 118], [24, 150], [26, 156], [17, 160], [14, 200], [19, 226], [22, 232], [10, 236]], 0x3a2f5c, { at: [p.x, y, p.z] }, 9)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU
      const cx = p.x + Math.cos(a) * 24
      const cz = p.z + Math.sin(a) * 24
      s.add(new TorusGeometry(26, 2.6, 6, 14, 1.7), 0x2a2146, { at: [cx, y + 158, cz], rot: [0, -a, 0] })
      s.cone(3.4, 26, 0x2a2146, cx * 1 + Math.cos(a) * 4, y + 150, cz + Math.sin(a) * 4, 6)
      for (let k = 0; k < 4; k++) s.block(2.6, 6, 1.2, 0xc06bff, p.x + Math.cos(a + 0.4) * (24 - k * 2.4), y + 34 + k * 30, p.z + Math.sin(a + 0.4) * (24 - k * 2.4), -a - 0.4 + Math.PI / 2, 1.1)
    }
    s.ball(10, 0xff4d6a, { at: [p.x, y + 246, p.z] }, 18, 1.1)
    s.ring(17, 1.8, 0x5b4a8a, { at: [p.x, y + 246, p.z], rot: [Math.PI / 2, 0, 0] }, 28)
    const r = mulberry32(9)
    for (let i = 0; i < 40; i++) {
      const a = r() * TAU
      const d = 60 + r() * 130
      const rx = p.x + Math.cos(a) * d
      const rz = p.z + Math.sin(a) * d
      s.rock(4 + r() * 12, 0x4a3d6e, { at: [rx, terrainHeight(rx, rz), rz], scale: [1, 1.2 + r() * 1.6, 1], rot: [r(), r() * 3, r()] })
    }
    add(s)

    storm.position.set(p.x, y + 330, p.z)
    const vortex = new Mesh(
      new PlaneGeometry(760, 760).rotateX(Math.PI / 2),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        uniforms: { ...env, uPower: { value: 1 } },
        vertexShader: 'varying vec2 vP; varying vec3 vWorld; void main(){ vP = position.xz / 380.; vec4 w = modelMatrix * vec4(position,1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: /* glsl */ `
          varying vec2 vP; varying vec3 vWorld;
          uniform float uPower;
          ${PAINT_PARS}
          void main() {
            float r = length(vP);
            float a = atan(vP.y, vP.x) + 2.6 / (r + .25) + uTime * .22;
            float n = texture2D(uNoise, vec2(a / 6.28318 * 2., r * .9 - uTime * .02)).r * .6 + texture2D(uNoise, vec2(a / 6.28318 * 4., r * 2.1)).r * .4;
            float body = smoothstep(.98, .62, r + n * .24);
            vec3 c = mix(vec3(.20, .15, .36), vec3(.46, .36, .72), step(.52, n));
            c = mix(c, vec3(.12, .09, .24), smoothstep(.34, .05, r));
            c = mix(c, vec3(.74, .62, .98), step(.66, n) * .5);
            c += uFlash * .6 + step(.985, sin(uTime * 1.7 + floor(a * 2.)) * step(.5, n)) * vec3(.7, .5, 1.);
            gl_FragColor = vec4(applyFog(c, vWorld, cameraPosition), step(.42, body) * uPower);
          }`,
      }),
    )
    storm.add(vortex)
    disposables.push(vortex.geometry, vortex.material)
    group.add(storm)
    spinners.push((_t, dt) => { vortex.rotation.y += dt * 0.04 })
  }

  // --------------------------------------------------------- De Basis (hero HQ)
  const beams: Mesh[] = []
  {
    const s = new Sculpt()
    const { x, z, roof } = BASE
    s.block(44, roof - 8, 44, 0x2a3358, x, 0, z)
    s.block(48, 6, 48, YELLOW, x, roof - 10, z)
    s.block(46, 4, 46, PAPER, x, roof - 4, z)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU
      for (let k = 0; k < 5; k++) for (let j = -2; j <= 2; j++) {
        const u = j * 8
        const w = [Math.sin(a) * 22.2 + Math.cos(a) * u, Math.cos(a) * 22.2 - Math.sin(a) * u]
        s.block(4.6, 6, 0.6, (j + k) % 3 ? 0x9fd6ee : 0xffe08a, x + w[0], 6 + k * 9, z + w[1], a, 0.8)
      }
      // giant bolt on every side
      s.add(boltGeometry(), RED, { at: [x + Math.sin(a) * 23.4, 32, z + Math.cos(a) * 23.4], rot: [0, a, 0], scale: [14, 14, 1.6] }, 0.35)
      s.add(boltGeometry(), PAPER, { at: [x + Math.sin(a) * 22.9, 32, z + Math.cos(a) * 22.9], rot: [0, a, 0], scale: [17, 17, 1.4] })
    }
    // landing pad
    s.pillar(15, 15, 0.8, 0x2a3358, x - 4, roof, z - 4, 32)
    s.pillar(13, 13, 0.9, YELLOW, x - 4, roof, z - 4, 32)
    s.pillar(11.4, 11.4, 1.0, 0x3a4678, x - 4, roof, z - 4, 32)
    s.add(boltGeometry(), RED, { at: [x - 4, roof + 1.0, z - 4], rot: [-Math.PI / 2, 0, 0], scale: [14, 18, 0.3] })
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU
      s.ball(0.5, 0xffe08a, { at: [x - 4 + Math.cos(a) * 14.4, roof + 1.1, z - 4 + Math.sin(a) * 14.4] }, 8, 1.4)
    }
    s.pillar(1.4, 2.6, 22, RED, x + 14, roof, z + 14, 10)
    s.ring(4.6, 0.5, YELLOW, { at: [x + 14, roof + 17, z + 14], rot: [1.1, 0, 0] })
    s.ball(1.8, 0xff5a4d, { at: [x + 14, roof + 24, z + 14] }, 12, 1.4)
    s.block(9, 6, 7, 0x3a4678, x - 14, roof, z + 15).block(9.6, 0.8, 7.6, PAPER, x - 14, roof + 6, z + 15)
    s.block(3, 4.6, 0.4, 0xffe08a, x - 14, roof, z + 11.4, 0, 0.8)
    add(s)

    const colors = [0xffd60a, 0x00a8e8, 0x2ecc71, 0xff6a5a]
    colors.forEach((color, i) => {
      const material = beam(color, 0.3)
      const g = coneBeam(900, 20)
      disposables.push(material, g)
      const mesh = new Mesh(g, material)
      mesh.position.set(x - 4 + (i - 1.5) * 10, roof + 1, z - 19 - Math.abs(i - 1.5) * -2)
      mesh.visible = false
      group.add(mesh)
      beams.push(mesh)
      spinners.push((t) => {
        // straight up with a slow searchlight sway
        mesh.rotation.set(-Math.PI / 2 + Math.sin(t * 0.3 + i) * 0.12, 0, Math.cos(t * 0.24 + i * 2) * 0.12, 'ZXY')
      })
    })
  }

  // ------------------------------------------------- personal billboards + airship
  const boards: Array<{ canvas: HTMLCanvasElement; texture: CanvasTexture; kind: number }> = []
  const boardMesh = (w: number, h: number, kind: number): Mesh => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = Math.round((512 * h) / w)
    const texture = new CanvasTexture(canvas)
    texture.anisotropy = 4
    const material = new MeshBasicMaterial({ map: texture, toneMapped: false })
    const geometry = new PlaneGeometry(w, h)
    disposables.push(texture, material, geometry)
    boards.push({ canvas, texture, kind })
    return new Mesh(geometry, material)
  }
  const signSpots: Array<[number, number, number, number, number]> = [
    [0, 30, 340, 0, 0],
    [-346, 34, 0, -Math.PI / 2, 1],
    [346, 34, 0, Math.PI / 2, 2],
  ]
  for (const [x, y, z, r, kind] of signSpots) {
    const frame = add(new Sculpt().box(38, 21, 1.6, INK, {}).block(1.6, 24, 1.6, INK, -15, -31, 0).block(1.6, 24, 1.6, INK, 15, -31, 0).box(36, 1.2, 2.4, YELLOW, { at: [0, 11, 0.3] }, 0.5))
    frame.position.set(x, y, z)
    frame.rotation.y = r
    for (const flip of [0, Math.PI]) {
      const face = boardMesh(35, 18, kind)
      face.rotation.y = flip
      face.position.z = flip ? -0.9 : 0.9
      frame.add(face)
    }
  }
  const ship = new Group()
  {
    const s = new Sculpt()
    s.ball(1, YELLOW, { scale: [15, 15, 40] }, 28)
    s.ball(1, RED, { at: [0, 0, 30], scale: [9.6, 9.6, 12] }, 18)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4
      s.box(1.2, 14, 14, RED, { at: [Math.cos(a) * 13, Math.sin(a) * 13, -32], rot: [0, 0, a - Math.PI / 2] })
    }
    s.block(6, 5, 16, PAPER, 0, -20.4, 4).block(6.2, 1.8, 16.2, 0x9fd6ee, 0, -18, 4, 0, 0.8)
    add(s, surface, ship)
    for (const side of [1, -1]) {
      const face = boardMesh(44, 13, 3)
      face.position.set(side * 15.4, 1, 0)
      face.rotation.y = (side * Math.PI) / 2
      ship.add(face)
    }
    group.add(ship)
    spinners.push((t) => {
      const a = t * 0.028 + 2.2
      ship.position.set(Math.cos(a) * 520, 196 + Math.sin(t * 0.3) * 5, Math.sin(a) * 520)
      ship.rotation.y = -a + Math.PI
    })
  }

  const drawBoards = (info: CityPanelInfo): void => {
    const name = info.heroName.trim().slice(0, 12).toUpperCase() || 'HELD'
    const copy: Array<[string, string, string, string]> = [
      [`HOI ${name}!`, 'DE STAD REKENT OP JOU', '#FFD60A', '#141414'],
      [info.streak > 0 ? `${info.streak} ${info.streak === 1 ? 'DAG' : 'DAGEN'}` : 'LOGSTREAK', info.streak > 0 ? 'LOGSTREAK OP RIJ' : 'BEGINT VANDAAG', '#D92B2A', '#FFFFFF'],
      [`${info.stamps} VAN 4`, 'STEMPELS VANDAAG', '#00A8E8', '#141414'],
      [`GO ${name}`, '', '#FFF8DC', '#D92B2A'],
    ]
    for (const b of boards) {
      const [head, sub, bg, fg] = copy[b.kind]
      const ctx = b.canvas.getContext('2d')!
      const { width: w, height: h } = b.canvas
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 0.16
      ctx.fillStyle = fg
      for (let i = 0; i < 20; i++) {
        ctx.beginPath()
        ctx.moveTo(w / 2, h * 0.55)
        ctx.arc(w / 2, h * 0.55, w, (i / 20) * TAU, ((i + 0.5) / 20) * TAU)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = fg
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const size = sub ? h * 0.44 : h * 0.74
      ctx.font = `italic 900 ${size}px "Barlow Condensed", Nunito, sans-serif`
      ctx.fillText(head, w / 2, sub ? h * 0.4 : h * 0.54, w * 0.92)
      if (sub) {
        ctx.font = `italic 900 ${h * 0.17}px "Barlow Condensed", Nunito, sans-serif`
        ctx.fillText(sub, w / 2, h * 0.77, w * 0.9)
      }
      b.texture.needsUpdate = true
    }
  }
  drawBoards({ heroName: 'held', streak: 0, stamps: 0, starTotal: 0 })

  return {
    group,
    update(dt) {
      const t = env.uTime.value
      for (const s of spinners) s(t, dt)
    },
    setPanels: drawBoards,
    setBeams(done) {
      done.forEach((on, i) => { beams[i].visible = on })
    },
    setTowerStorm(v) {
      storm.visible = v > 0.02
      storm.scale.setScalar(0.6 + v * 0.4)
    },
    dispose() {
      disposables.forEach((d) => d.dispose())
    },
  }
}

/** Chunky comic lightning bolt, roughly 1 unit tall, facing +z. */
export function boltGeometry(): ExtrudeGeometry {
  const pts: Array<[number, number]> = [[0.12, 0.5], [-0.32, -0.06], [-0.04, -0.06], [-0.14, -0.5], [0.32, 0.12], [0.04, 0.12]]
  const s = new Shape()
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  const g = new ExtrudeGeometry(s, { depth: 1, bevelEnabled: false })
  g.translate(0, 0, -0.5)
  return g
}

/** Unlit light shaft that fades along its length and at its edges. */
export function beam(color: number, strength: number): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { uTint: { value: new Color(color) }, uStrength: { value: strength } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vD; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vD = cameraPosition - w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vD; uniform vec3 uTint; uniform float uStrength; void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); float near = smoothstep(4., 26., length(vD)); gl_FragColor = vec4(uTint * uStrength * near * edge * pow(1. - vUv.y, 1.4), 1.); }',
  })
}

/** Open cone pointing along +z with uv.y running from source to tip. */
export function coneBeam(length: number, radius: number): CylinderGeometry {
  const g = new CylinderGeometry(radius, 1.2, length, 18, 1, true)
  g.translate(0, length / 2, 0)
  g.rotateX(Math.PI / 2)
  return g
}

/** Animated jagged arc on a strip (uv.x along the arc). */
export function lightningMaterial(color: number): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { ...env, uTint: { value: new Color(color) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec3 uTint;
      ${PAINT_PARS}
      void main() {
        float beat = floor(uTime * 14.);
        float x = vUv.x * 7.;
        float i = floor(x);
        float a = hash21(vec2(i, beat)) - .5;
        float b = hash21(vec2(i + 1., beat)) - .5;
        float y = mix(a, b, fract(x)) * .8 * smoothstep(0., .15, vUv.x);
        float d = abs(vUv.y - .5 - y);
        float w = .13 * (1. - vUv.x * .7);
        float core = smoothstep(w, w * .5, d);
        float ink = smoothstep(w * 2., w * 1.5, d);
        if (ink < .5) discard;
        gl_FragColor = vec4(mix(vec3(.08), uTint * 1.5, core), 1.);
      }`,
  })
}
