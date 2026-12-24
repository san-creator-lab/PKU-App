import { Color, Group, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, TorusGeometry, Vector3, type BufferGeometry } from 'three'
import type { FlightGame } from '../sim/game'
import { terrainHeight } from '../sim/layout'
import { clamp01, damp, TAU } from '../sim/math'
import { Sculpt } from './geo'
import { beam, boltGeometry, coneBeam } from './landmarks'
import { bossModel, botGeometry, C, catTree, cellGeometry, gateFilm, lampGeometry, pageGeometry, personModel, rotorGeometry, thiefModel, type BossModel } from './models'
import { inkShell, paint } from './paint'

const m = new Matrix4()
const q = new Quaternion()
const Y = new Vector3(0, 1, 0)
const ONE = new Vector3(1, 1, 1)
const v = new Vector3()

/** Draws the moving pieces of one mission from the simulation state. */
export class Actors {
  readonly group = new Group()
  private trash: Array<{ dispose(): void }> = []
  private update_: Array<(dt: number, t: number) => void> = []
  private bossView: BossModel | null = null

  constructor(private game: FlightGame) {
    this.buildGates()
    this.buildSparks()
    this.buildLamps()
    this.buildPeople()
    this.buildPhotos()
    this.buildBots()
    this.buildBolts()
    this.buildPages()
    this.buildBoss()
  }

  private keep<T extends { dispose(): void }>(d: T): T {
    this.trash.push(d)
    return d
  }

  // ------------------------------------------------------------------- rings
  private buildGates(): void {
    const { gates } = this.game
    if (!gates.length) return
    const geometry = this.keep(new Sculpt()
      .add(new TorusGeometry(1, 0.055, 10, 44), C.yellow)
      .add(new TorusGeometry(1.075, 0.02, 6, 44), C.red)
      .add(new TorusGeometry(0.925, 0.016, 6, 44), C.white)
      .add(boltGeometry(), C.red, { at: [0, 1.14, 0], scale: [0.26, 0.34, 0.12] }, 0.3)
      .add(boltGeometry(), C.red, { at: [0, -1.14, 0], rot: [0, 0, Math.PI], scale: [0.26, 0.34, 0.12] }, 0.3)
      .build())
    const next = this.keep(paint({ vertexPaint: true, glow: 0.42 }))
    const later = this.keep(paint({ vertexPaint: true, glow: 0.1 }))
    const film = gateFilm()
    this.keep(film.geometry)
    this.keep(film.material)
    const filmMesh = new Mesh(film.geometry, film.material)
    this.group.add(filmMesh)
    const ink = this.keep(inkShell(0.12))
    const meshes = gates.map((g) => {
      const mesh = new Mesh(geometry, later)
      mesh.position.set(g.p.x, g.p.y, g.p.z)
      mesh.rotation.set(-g.pitch, g.yaw, 0, 'YXZ')
      mesh.scale.setScalar(g.r)
      this.group.add(mesh)
      mesh.userData.t = 0
      const shell = new Mesh(geometry, ink)
      mesh.add(shell)
      return mesh
    })
    this.update_.push((dt, t) => {
      const index = gates.findIndex((g) => g.state === 'next')
      filmMesh.visible = false
      gates.forEach((g, i) => {
        const mesh = meshes[i]
        if (g.state === 'done' || g.state === 'missed') {
          mesh.userData.t += dt
          const f = mesh.userData.t / 0.45
          mesh.visible = f < 1 && g.state === 'done'
          mesh.scale.setScalar(g.r * (1 + f * 0.7))
          mesh.rotation.z += dt * 9
          return
        }
        // show a handful ahead so the line through the air reads at a glance
        const ahead = i - index
        mesh.visible = index >= 0 && ahead >= 0 && ahead < 5
        if (!mesh.visible) return
        if (ahead === 0) {
          mesh.material = next
          mesh.rotation.z = Math.sin(t * 1.5) * 0.12
          mesh.scale.setScalar(g.r * (1 + Math.sin(t * 6) * 0.025))
          filmMesh.visible = true
          filmMesh.position.copy(mesh.position)
          filmMesh.quaternion.copy(mesh.quaternion)
          filmMesh.scale.setScalar(g.r * 0.95)
          film.material.uniforms.uPower.value = 1
        } else {
          mesh.material = later
          mesh.scale.setScalar(g.r * (1 - ahead * 0.02))
        }
      })
    })
  }

  // ------------------------------------------------------------------ sparks
  private buildSparks(): void {
    const { sparks } = this.game
    if (!sparks.length) return
    const make = (golden: boolean): InstancedMesh => {
      const g = this.keep(new Sculpt()
        .add(boltGeometry(), golden ? 0xffc21a : C.yellow, { scale: golden ? [3.2, 4.2, 0.9] : [2.0, 2.8, 0.6] }, golden ? 0.55 : 0.4)
        .build())
      const mesh = new InstancedMesh(g, this.keep(paint({ vertexPaint: true })), sparks.length)
      const shell = new InstancedMesh(g, this.keep(inkInstanced(golden ? 0.3 : 0.24)), sparks.length)
      shell.instanceMatrix = mesh.instanceMatrix
      mesh.frustumCulled = shell.frustumCulled = false
      this.group.add(mesh, shell)
      return mesh
    }
    const plain = make(false)
    const gold = sparks.some((s) => s.golden) ? make(true) : null
    const zero = new Matrix4().makeScale(0, 0, 0)
    this.update_.push((_dt, t) => {
      sparks.forEach((s, i) => {
        const mesh = s.golden ? gold! : plain
        if (s.taken) {
          mesh.setMatrixAt(i, zero)
          return
        }
        q.setFromAxisAngle(Y, t * 3 + i * 0.5)
        v.set(s.p.x, s.p.y + Math.sin(t * 2.6 + i * 0.6) * 0.35, s.p.z)
        mesh.setMatrixAt(i, m.compose(v, q, ONE))
        ;(s.golden ? plain : gold)?.setMatrixAt(i, zero)
      })
      plain.instanceMatrix.needsUpdate = true
      if (gold) gold.instanceMatrix.needsUpdate = true
    })
  }

  private shaft(color: number, height: number, radius: number, strength = 0.42): Mesh {
    const mesh = new Mesh(this.keep(coneBeam(height, radius)), this.keep(beam(color, strength)))
    mesh.rotation.x = -Math.PI / 2
    return mesh
  }

  // ------------------------------------------------------------------- lamps
  private buildLamps(): void {
    const { lamps } = this.game
    if (!lamps.length) return
    const g = this.keep(lampGeometry())
    const off = this.keep(paint({ vertexPaint: true, color: 0x8f9ab8, rim: 0.5, glow: 0.1 }))
    const on = this.keep(paint({ vertexPaint: true, color: 0xffd34a, glow: 0.7 }))
    lamps.forEach((lamp, i) => {
      const mesh = new Mesh(g, off)
      mesh.position.set(lamp.p.x, lamp.p.y, lamp.p.z)
      mesh.scale.setScalar(1.5)
      const shaft = this.shaft(0x7fe9ff, 90, 3.4)
      shaft.position.copy(mesh.position)
      this.group.add(mesh, shaft)
      let pop = 0
      this.update_.push((dt, t) => {
        mesh.rotation.y = t * (lamp.on ? 2.6 : 0.8) + i
        if (lamp.on) {
          mesh.material = on
          shaft.visible = false
          pop = damp(pop, 1, 7, dt)
          mesh.scale.setScalar(1.5 + Math.sin(Math.min(1, pop) * Math.PI) * 1.2 + 0.25)
        } else mesh.position.y = lamp.p.y + Math.sin(t * 1.6 + i) * 0.8
      })
    })
  }

  // ------------------------------------------------------------------ people
  private buildPeople(): void {
    const { people, drop } = this.game
    if (!people.length) return
    const material = this.keep(paint({ vertexPaint: true, rim: 0.3, soft: 0.2 }))
    const ink = this.keep(inkShell(0.05))
    const g = this.keep(personModel(people[0].kind).build())
    const tree = people[0].kind === 'kat' ? this.keep(catTree().build()) : null
    for (const person of people) {
      const mesh = new Mesh(g, material)
      mesh.add(new Mesh(g, ink))
      mesh.castShadow = true
      const shaft = this.shaft(0xff9f1c, 110, 3.6)
      shaft.position.set(person.home.x, person.home.y + 2, person.home.z)
      this.group.add(mesh, shaft)
      if (tree) {
        const trunk = new Mesh(tree, material)
        trunk.position.set(person.home.x, person.home.y, person.home.z)
        trunk.castShadow = true
        this.group.add(trunk)
      }
      this.update_.push((_dt, t) => {
        shaft.visible = person.state === 'wait'
        const water = person.kind === 'zeiler' && person.state === 'wait'
        mesh.position.set(person.p.x, person.p.y + (water ? Math.sin(t * 1.6 + person.id) * 0.5 - 1.6 : 0), person.p.z)
        const size = person.state === 'wait' ? 1.7 : person.state === 'carried' ? 0.8 : 1.15
        mesh.scale.setScalar(size)
        if (person.state === 'carried') mesh.rotation.set(0, this.game.hero.yaw, Math.sin(t * 9 + person.id) * 0.2)
        else {
          const look = Math.atan2(this.game.hero.pos.x - person.p.x, this.game.hero.pos.z - person.p.z)
          mesh.rotation.set(0, look, Math.sin(t * 5 + person.id) * 0.12)
          if (person.state === 'safe') mesh.position.y += Math.abs(Math.sin(t * 6 + person.id)) * 1.1
        }
      })
    }
    if (drop) {
      const floor = Math.max(0, terrainHeight(drop.x, drop.z))
      const shaft = this.shaft(0x2ecc71, 170, 11, 0.55)
      shaft.position.set(drop.x, floor, drop.z)
      const ringGeometry = this.keep(new TorusGeometry(11, 0.7, 8, 40))
      const ring = new Mesh(ringGeometry, this.keep(paint({ color: C.green, glow: 0.6 })))
      ring.rotation.x = Math.PI / 2
      this.group.add(shaft, ring)
      this.update_.push((_dt, t) => {
        const carrying = people.some((p) => p.state === 'carried')
        shaft.visible = carrying || people.some((p) => p.state === 'safe')
        ring.position.set(drop.x, floor + 1.5 + ((t * 9) % 18), drop.z)
        ring.visible = carrying
        ring.scale.setScalar(1 + Math.sin(t * 4) * 0.05)
      })
    }
  }

  private buildPhotos(): void {
    for (const spot of this.game.photos) {
      const shaft = this.shaft(0xff6fae, 150, 4)
      shaft.position.set(spot.p.x, spot.p.y + 10, spot.p.z)
      this.group.add(shaft)
      this.update_.push(() => { shaft.visible = !spot.done })
    }
  }

  // -------------------------------------------------------------------- bots
  private buildBots(): void {
    const kind = this.game.mission?.kind
    if (kind === 'jacht') {
      const g = this.keep(thiefModel(this.game.mission!.id).build())
      const mesh = new Mesh(g, this.keep(paint({ vertexPaint: true, rim: 0.35 })))
      mesh.add(new Mesh(g, this.keep(inkShell(0.05))))
      mesh.castShadow = true
      mesh.scale.setScalar(1.35)
      const jet = new Mesh(
        this.keep(new Sculpt()
          .add(new Sculpt().cone(0.6, 3.4, C.white, 0, 0, 0, 8).build(), C.orange, { at: [-2.2, 0.1, -2.6], rot: [-Math.PI / 2, 0, 0] }, 1)
          .add(new Sculpt().cone(0.6, 3.4, C.white, 0, 0, 0, 8).build(), C.orange, { at: [2.2, 0.1, -2.6], rot: [-Math.PI / 2, 0, 0] }, 1)
          .build()),
        this.keep(paint({ vertexPaint: true })),
      )
      mesh.add(jet)
      this.group.add(mesh)
      this.update_.push((dt, t) => {
        const b = this.game.bots[0]
        mesh.position.set(b.p.x, b.p.y, b.p.z)
        if (b.state === 'dead') {
          mesh.rotation.x += dt * 5
          mesh.rotation.z += dt * 7
          mesh.scale.multiplyScalar(Math.exp(-0.6 * dt))
          jet.visible = false
          return
        }
        const dy = clamp01(Math.abs(b.v.y) / 40) * Math.sign(b.v.y)
        mesh.rotation.set(-dy * 0.5, b.yaw, Math.sin(t * 1.7) * 0.25, 'YXZ')
        jet.scale.set(1, 1, 0.8 + Math.sin(t * 37) * 0.25)
      })
      return
    }
    if (kind !== 'zwerm') return
    const max = 28
    const bodyG = this.keep(botGeometry())
    const body = new InstancedMesh(bodyG, this.keep(paint({ vertexPaint: true, rim: 0.35 })), max)
    const shell = new InstancedMesh(bodyG, this.keep(inkInstanced(0.13)), max)
    shell.instanceMatrix = body.instanceMatrix
    const rotorG = this.keep(rotorGeometry())
    const rotor = new InstancedMesh(rotorG, this.keep(paint({ vertexPaint: true })), max)
    for (const mesh of [body, shell, rotor]) {
      mesh.frustumCulled = false
      this.group.add(mesh)
    }
    body.castShadow = true
    const spin = new Quaternion()
    const zero = new Matrix4().makeScale(0, 0, 0)
    this.update_.push((_dt, t) => {
      const live = this.game.bots.slice(-max)
      for (let i = 0; i < max; i++) {
        const b = live[i]
        if (!b || (b.state === 'dead' && b.t > 1.1) || (b.state === 'spawn' && b.t < 0)) {
          body.setMatrixAt(i, zero)
          rotor.setMatrixAt(i, zero)
          continue
        }
        const s = b.state === 'dead' ? 1.5 * (1 - b.t / 1.1) : 1.5
        q.setFromAxisAngle(Y, b.yaw)
        if (b.state === 'dead') q.multiply(spin.setFromAxisAngle(new Vector3(1, 0.3, 0.6).normalize(), b.t * 14))
        else q.multiply(spin.setFromAxisAngle(new Vector3(0, 0, 1), Math.sin(t * 2.4 + b.seed * 9) * 0.22))
        v.set(b.p.x, b.p.y - (b.state === 'dead' ? b.t * b.t * 26 : 0), b.p.z)
        body.setMatrixAt(i, m.compose(v, q, new Vector3(s, s, s)))
        rotor.setMatrixAt(i, m)
      }
      body.instanceMatrix.needsUpdate = true
      rotor.instanceMatrix.needsUpdate = true
    })
  }

  // ------------------------------------------------------ bolts, blobs, strikes
  private buildBolts(): void {
    if (!['zwerm', 'baas', 'jacht'].includes(this.game.mission?.kind ?? '')) return
    const max = 14
    const boltG = this.keep(new Sculpt().add(boltGeometry(), C.yellow, { rot: [Math.PI / 2, 0, 0], scale: [2.2, 6, 0.8] }, 0.9).build())
    const bolts = new InstancedMesh(boltG, this.keep(paint({ vertexPaint: true })), max)
    const boltInk = new InstancedMesh(boltG, this.keep(inkInstanced(0.2)), max)
    boltInk.instanceMatrix = bolts.instanceMatrix
    const blobMax = 64
    const blobG = this.keep(new Sculpt().rock(1, 0xc06bff, {}, 1, 0.45).rock(0.74, 0xffffff, { at: [0.2, 0.24, 0.24] }, 1, 0.6).build())
    const blobs = new InstancedMesh(blobG, this.keep(paint({ vertexPaint: true })), blobMax)
    const blobInk = new InstancedMesh(blobG, this.keep(inkInstanced(0.2)), blobMax)
    blobInk.instanceMatrix = blobs.instanceMatrix
    for (const mesh of [bolts, boltInk, blobs, blobInk]) {
      mesh.frustumCulled = false
      this.group.add(mesh)
    }
    const zero = new Matrix4().makeScale(0, 0, 0)
    const forward = new Vector3(0, 0, 1)
    this.update_.push((_dt, t) => {
      for (let i = 0; i < max; i++) {
        const b = this.game.bolts[i]
        if (!b) bolts.setMatrixAt(i, zero)
        else bolts.setMatrixAt(i, m.compose(v.set(b.p.x, b.p.y, b.p.z), q.setFromUnitVectors(forward, new Vector3(b.dir.x, b.dir.y, b.dir.z)), ONE))
      }
      bolts.instanceMatrix.needsUpdate = true
      for (let i = 0; i < blobMax; i++) {
        const b = this.game.blobs[i]
        if (!b) blobs.setMatrixAt(i, zero)
        else {
          const s = b.r * (1 + Math.sin(t * 16 + b.id) * 0.12)
          blobs.setMatrixAt(i, m.compose(v.set(b.p.x, b.p.y, b.p.z), q.setFromAxisAngle(Y, t * 5 + b.id), new Vector3(s, s, s)))
        }
      }
      blobs.instanceMatrix.needsUpdate = true
    })

    if (this.game.mission?.kind !== 'baas') return
    // telegraphed lightning columns: a filling disc first, then the strike
    const pool = Array.from({ length: 8 }, () => {
      const warn = new Mesh(this.keep(coneCylinder(1, 500)), this.keep(strikeMaterial()))
      warn.visible = false
      warn.renderOrder = 4
      this.group.add(warn)
      return warn
    })
    this.update_.push(() => {
      pool.forEach((mesh, i) => {
        const s = this.game.strikes[i]
        mesh.visible = Boolean(s)
        if (!s) return
        mesh.position.set(s.p.x, s.p.y, s.p.z)
        mesh.scale.set(s.r, 1, s.r)
        const u = (mesh.material as ShaderMaterial).uniforms
        u.uCharge.value = 1 - Math.max(0, s.delay) / s.total
        u.uLive.value = s.delay <= 0 ? s.live / 0.45 : 0
      })
    })
  }

  private buildPages(): void {
    const { pages } = this.game
    if (!pages.length) return
    const g = this.keep(pageGeometry())
    const material = this.keep(paint({ vertexPaint: true, glow: 0.12 }))
    const ink = this.keep(inkShell(0.06))
    pages.forEach((page, i) => {
      if (page.taken) return
      const mesh = new Mesh(g, material)
      mesh.add(new Mesh(g, ink))
      const shaft = this.shaft(0xffd60a, 60, 2.4, 0.3)
      shaft.position.set(page.p.x, page.p.y + 4, page.p.z)
      this.group.add(mesh, shaft)
      this.update_.push((_dt, t) => {
        mesh.visible = shaft.visible = !page.taken
        mesh.position.set(page.p.x, page.p.y + Math.sin(t * 1.4 + i) * 0.7, page.p.z)
        mesh.rotation.y = t * 1.2 + i
      })
    })
  }

  // -------------------------------------------------------------------- boss
  private buildBoss(): void {
    const boss = this.game.boss
    if (!boss) return
    const model = bossModel(boss.id)
    this.bossView = model
    model.group.scale.setScalar(boss.size)
    this.group.add(model.group)
    if (model.flail) this.group.add(model.flail)
    const cellG = this.keep(cellGeometry())
    const cellMaterial = this.keep(paint({ vertexPaint: true, glow: 0.12, rim: 0.4 }))
    const cellInk = this.keep(inkShell(0.07))
    const cells = Array.from({ length: 7 }, () => {
      const mesh = new Mesh(cellG, cellMaterial)
      mesh.add(new Mesh(cellG, cellInk))
      mesh.scale.setScalar(1.35)
      this.group.add(mesh)
      return mesh
    })
    const tetherMaterial = this.keep(beam(0x9cff57, 0.5))
    const tether = cells.map(() => {
      const mesh = new Mesh(this.keep(coneBeam(1, 0.5)), tetherMaterial)
      this.group.add(mesh)
      return mesh
    })
    const shaft = this.shaft(0xff5a4d, 120, 9, 0.7)
    this.group.add(shaft)
    let open = 0
    this.update_.push((dt, t) => {
      const { group, button, arms, flame, flail } = model
      group.position.set(boss.p.x, boss.p.y, boss.p.z)
      const angry = boss.tell
      const stagger = boss.state === 'stagger' || boss.state === 'down'
      group.rotation.set(
        stagger ? Math.sin(t * 9) * 0.35 : -angry * 0.16 + Math.sin(t * 1.4) * 0.05,
        stagger ? group.rotation.y + dt * 8 : dampAngle(group.rotation.y, boss.yaw, 3.4, dt),
        stagger ? Math.sin(t * 11) * 0.4 : Math.sin(t * 1.1) * 0.06,
        'YXZ',
      )
      const squash = 1 + Math.sin(t * 2.2) * 0.018
      const fade = boss.state === 'down' ? Math.max(0.01, 1 - Math.max(0, boss.t - 1.4) * 0.9) : 1
      group.scale.set(boss.size * fade, boss.size * squash * fade, boss.size * fade)
      open = damp(open, boss.state === 'open' ? 1 : 0, 6, dt)
      button.position.y = button.userData.y + open * (0.18 + Math.abs(Math.sin(t * 5)) * 0.14)
      button.scale.setScalar(1 + open * (0.45 + Math.sin(t * 12) * 0.08))
      arms.forEach((a) => {
        const side = a.userData.side as number
        a.rotation.set(-angry * 1.5 + Math.sin(t * 1.8 + side) * 0.15 - open * 0.3, 0, side * (0.12 + angry * 0.5 + open * 0.9 + Math.sin(t * 1.3) * 0.08))
      })
      flame.scale.set(1, 0.8 + Math.sin(t * 33) * 0.22, 1)
      shaft.visible = open > 0.3
      shaft.position.set(boss.p.x, boss.p.y + boss.size * 1.1, boss.p.z)
      if (flail) {
        flail.visible = boss.arm.reach > 4
        flail.position.set(boss.p.x, boss.p.y + boss.arm.y, boss.p.z)
        flail.rotation.y = -boss.arm.angle
        flail.scale.setScalar(boss.arm.reach)
      }
      cells.forEach((mesh, i) => {
        const c = boss.cells[i]
        const live = Boolean(c && c.hp > 0 && (boss.state === 'fight' || boss.state === 'enter'))
        mesh.visible = live
        tether[i].visible = live
        if (!live) return
        mesh.position.set(c.p.x, c.p.y, c.p.z)
        mesh.rotation.set(Math.sin(t * 1.5 + i) * 0.25, t * 1.5 + i, 0)
        mesh.scale.setScalar(1.35 * (c.hp < c.maxHp ? 1 + Math.sin(t * 24) * 0.09 : 1))
        const line = tether[i]
        line.position.copy(mesh.position)
        line.lookAt(boss.p.x, boss.p.y, boss.p.z)
        line.scale.set(1, 1, Math.hypot(c.p.x - boss.p.x, c.p.y - boss.p.y, c.p.z - boss.p.z))
      })
    })
  }

  update(dt: number, t: number): void {
    for (const u of this.update_) u(dt, t)
  }

  dispose(): void {
    this.trash.forEach((d) => d.dispose())
    this.bossView?.dispose()
    this.group.traverse((o) => { if ((o as InstancedMesh).isInstancedMesh) (o as InstancedMesh).dispose() })
    this.group.removeFromParent()
  }
}

function dampAngle(from: number, to: number, k: number, dt: number): number {
  let d = (to - from) % TAU
  if (d > Math.PI) d -= TAU
  if (d < -Math.PI) d += TAU
  return from + d * (1 - Math.exp(-k * dt))
}

/** Ink outline for instanced props (width in local units). */
export function inkInstanced(width: number): ShaderMaterial {
  return new ShaderMaterial({
    side: 1,
    uniforms: { uWidth: { value: width }, uInk: { value: new Color(C.ink) } },
    vertexShader: 'uniform float uWidth; void main(){ gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position + normal * uWidth, 1.); }',
    fragmentShader: 'uniform vec3 uInk; void main(){ gl_FragColor = vec4(uInk, 1.); }',
  })
}

function coneCylinder(radius: number, height: number): BufferGeometry {
  const g = new Sculpt().tube(radius, radius, height, C.white, {}, 28).build()
  return g
}

function strikeMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    uniforms: { uCharge: { value: 0 }, uLive: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: /* glsl */ `
      varying vec3 vP;
      uniform float uCharge, uLive;
      void main() {
        float band = step(.5, fract(vP.y * .05 - uCharge * 3.));
        float near = smoothstep(60., 0., abs(vP.y));
        vec3 warn = mix(vec3(1., .30, .25), vec3(1., .84, .04), band);
        float a = (.10 + .22 * uCharge) * (.35 + near * .65) + band * .08;
        vec3 col = mix(warn, vec3(1., 1., .85), uLive);
        gl_FragColor = vec4(col, max(a, uLive * .85));
      }`,
  })
}
