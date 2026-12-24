import type { FlightGame } from './game'
import { clamp01, damp, dist3, TAU, v3, type Vec3 } from './math'
import type { BossId, MissionDef } from './missions'

export interface BossCell {
  id: number
  p: Vec3
  hp: number
  maxHp: number
}

export interface BossState {
  id: BossId
  p: Vec3
  yaw: number
  /** 'open' = core exposed, ram it with a boost. */
  state: 'enter' | 'fight' | 'open' | 'stagger' | 'down'
  t: number
  phase: number
  phases: number
  cells: BossCell[]
  /** Seconds the core stays open. */
  openLeft: number
  openTotal: number
  /** 0..1 wind-up of the running attack, for animation. */
  tell: number
  /** Rotating arm (anchor, comet flail): angle and reach, 0 = tucked in. */
  arm: { angle: number; reach: number; y: number }
  size: number
}

interface Behaviour {
  cells: number[]
  cellHp: number
  orbit: number
  tilt: number
  spin: number
  sway: number
  size: number
  attacks: Array<Array<'bollen' | 'ring' | 'zuilen' | 'arm' | 'waaier'>>
  pace: number
}

const BEHAVIOUR: Record<BossId, Behaviour> = {
  mega_vonk: { cells: [3, 4, 5], cellHp: 2, orbit: 24, tilt: 0.25, spin: 0.55, sway: 12, size: 13, pace: 3.4, attacks: [['bollen'], ['bollen', 'bollen'], ['bollen', 'ring']] },
  anker_bot: { cells: [3, 4, 5], cellHp: 2, orbit: 22, tilt: 0.1, spin: 0.4, sway: 8, size: 15, pace: 3.6, attacks: [['arm'], ['arm', 'bollen'], ['arm', 'ring']] },
  storm_sproeier: { cells: [4, 4, 5], cellHp: 2, orbit: 25, tilt: 0.5, spin: 0.7, sway: 26, size: 14, pace: 3.3, attacks: [['waaier'], ['waaier', 'bollen'], ['waaier', 'ring']] },
  komeet_krak: { cells: [4, 5, 6], cellHp: 2, orbit: 27, tilt: 0.35, spin: 0.6, sway: 14, size: 15, pace: 3.2, attacks: [['zuilen'], ['zuilen', 'bollen'], ['zuilen', 'arm']] },
  donder_reus: { cells: [4, 5, 6], cellHp: 3, orbit: 30, tilt: 0.2, spin: 0.45, sway: 16, size: 20, pace: 3.0, attacks: [['zuilen', 'bollen'], ['zuilen', 'ring'], ['zuilen', 'waaier']] },
  dr_duister: { cells: [4, 5, 6], cellHp: 3, orbit: 28, tilt: 0.6, spin: 0.75, sway: 34, size: 14, pace: 2.7, attacks: [['bollen', 'zuilen'], ['ring', 'waaier'], ['zuilen', 'ring', 'bollen']] },
}

let cellId = 1_000_000

/** Shoot the cells, ram the core, three times. Every boss adds its own attacks. */
export class BossRun {
  readonly state: BossState
  private b: Behaviour
  private anchor: Vec3
  private attackT = 2.4
  private attackIndex = 0
  private queue: Array<() => void> = []
  private queueT = 0
  private spin = 0
  private armLive = 0

  constructor(def: NonNullable<MissionDef['boss']>, private game: FlightGame) {
    this.b = BEHAVIOUR[def.id]
    this.anchor = { ...def.anchor }
    this.state = {
      id: def.id, p: v3(def.anchor.x, def.anchor.y + 60, def.anchor.z), yaw: 0, state: 'enter', t: 0, phase: 0, phases: 3,
      cells: [], openLeft: 0, openTotal: 9, tell: 0, arm: { angle: 0, reach: 0, y: 0 }, size: this.b.size,
    }
    this.spawnCells()
  }

  private spawnCells(): void {
    const n = this.b.cells[Math.min(2, this.state.phase)]
    this.state.cells = Array.from({ length: n }, () => ({ id: cellId++, p: v3(), hp: this.b.cellHp, maxHp: this.b.cellHp }))
    this.placeCells()
  }

  private placeCells(): void {
    const s = this.state
    const n = s.cells.length
    s.cells.forEach((c, i) => {
      const a = this.spin + (i / n) * TAU
      const lift = Math.sin(a * 2 + s.phase) * this.b.orbit * this.b.tilt
      c.p = v3(s.p.x + Math.cos(a) * this.b.orbit, s.p.y + lift, s.p.z + Math.sin(a) * this.b.orbit)
    })
  }

  guide(): Vec3 {
    const s = this.state
    if (s.state === 'fight') {
      const live = s.cells.filter((c) => c.hp > 0)
      let best = s.p
      let d = Infinity
      for (const c of live) {
        const q = dist3(c.p, this.game.hero.pos)
        if (q < d) {
          d = q
          best = c.p
        }
      }
      return best
    }
    return s.state === 'open' ? v3(s.p.x, s.p.y + s.size * 0.9, s.p.z) : s.p
  }

  hitCell(id: number, amount: number): void {
    const s = this.state
    const cell = s.cells.find((c) => c.id === id)
    if (!cell || cell.hp <= 0 || s.state !== 'fight') return
    cell.hp -= amount
    const left = s.cells.filter((c) => c.hp > 0).length
    this.game.events.push({ type: 'hit', p: { ...cell.p }, kill: cell.hp <= 0, punch: false })
    if (cell.hp <= 0) this.game.events.push({ type: 'bossCell', left, p: { ...cell.p } })
    if (left === 0) {
      s.state = 'open'
      s.t = 0
      s.openLeft = s.openTotal
      s.arm.reach = 0
      this.queue = []
      this.game.blobs = []
      this.game.strikes = []
      this.game.events.push({ type: 'bossOpen' })
    }
  }

  /** After running out of hearts the boss calms down for a moment. */
  breather(): void {
    this.attackT = 5
    this.queue = []
    this.state.arm.reach = 0
    this.armLive = 0
  }

  update(dt: number): void {
    const s = this.state
    const { hero } = this.game
    s.t += dt
    s.yaw = Math.atan2(hero.pos.x - s.p.x, hero.pos.z - s.p.z)
    this.spin += this.b.spin * dt * (1 + s.phase * 0.18)

    const t = this.game.time
    const sway = s.state === 'open' ? 0.12 : 1
    const target = v3(
      this.anchor.x + Math.sin(t * 0.34) * this.b.sway * sway,
      this.anchor.y + Math.sin(t * 0.8) * 5 * sway,
      this.anchor.z + Math.cos(t * 0.27) * this.b.sway * sway,
    )
    if (s.state === 'down') target.y -= s.t * s.t * 9
    const k = s.state === 'enter' ? 1.8 : 3
    s.p = v3(damp(s.p.x, target.x, k, dt), damp(s.p.y, target.y, k, dt), damp(s.p.z, target.z, k, dt))
    this.placeCells()

    // bumping into the armour just bounces the hero off
    const gap = dist3(s.p, hero.pos)
    if (s.state === 'open' && gap < s.size + 5 && (hero.boosting || hero.speed > 62)) {
      this.strikeCore()
      return
    }
    if (gap < s.size + 1.5 && s.state !== 'down') {
      const nx = (hero.pos.x - s.p.x) / (gap || 1)
      const ny = (hero.pos.y - s.p.y) / (gap || 1)
      const nz = (hero.pos.z - s.p.z) / (gap || 1)
      const push = s.size + 1.5 - gap
      hero.pos.x += nx * push
      hero.pos.y += ny * push
      hero.pos.z += nz * push
      hero.push = v3(nx * 34, ny * 24 + 6, nz * 34)
    }

    if (s.state === 'enter' && s.t > 1.6) {
      s.state = 'fight'
      s.t = 0
    } else if (s.state === 'stagger' && s.t > 1.9) {
      s.state = 'fight'
      s.t = 0
      this.spawnCells()
      this.attackT = 2.2
    } else if (s.state === 'open') {
      s.openLeft -= dt
      if (s.openLeft <= 0) {
        // missed the window: only half of the cells come back
        s.state = 'fight'
        s.t = 0
        this.spawnCells()
        s.cells = s.cells.slice(0, Math.max(2, Math.ceil(s.cells.length / 2)))
        this.placeCells()
        this.game.events.push({ type: 'bossClosed' })
      }
    } else if (s.state === 'fight') this.attack(dt)
    s.tell = s.state === 'fight' ? clamp01(1 - this.attackT / 0.9) : 0
  }

  private strikeCore(): void {
    const s = this.state
    const { hero } = this.game
    s.phase += 1
    const down = s.phase >= s.phases
    const f = hero.forward
    hero.push = v3(-f.x * 52, 20, -f.z * 52)
    hero.speed = 34
    hero.invulnerable = 2.2
    this.game.style += 250
    this.game.events.push({ type: 'bossHit', phase: s.phase, phases: s.phases, p: { ...s.p } })
    s.t = 0
    s.cells = []
    if (down) {
      s.state = 'down'
      this.game.events.push({ type: 'bossDown', p: { ...s.p } })
    } else s.state = 'stagger'
  }

  private attack(dt: number): void {
    const s = this.state
    const g = this.game
    this.queueT -= dt
    while (this.queue.length && this.queueT <= 0) {
      this.queue.shift()!()
      this.queueT += 0.34
    }
    // rotating arm: duck under it or roll through
    if (this.armLive > 0) {
      this.armLive -= dt
      s.arm.reach = damp(s.arm.reach, this.armLive > 0.6 ? 62 : 0, 3, dt)
      s.arm.angle += dt * 1.15
      const { hero } = g
      if (s.arm.reach > 18 && Math.abs(hero.pos.y - (s.p.y + s.arm.y)) < 8) {
        const tipX = s.p.x + Math.cos(s.arm.angle) * s.arm.reach
        const tipZ = s.p.z + Math.sin(s.arm.angle) * s.arm.reach
        if (Math.hypot(hero.pos.x - tipX, hero.pos.z - tipZ) < 10 && !hero.trick) g.ouch(v3(-Math.sin(s.arm.angle), 0.2, Math.cos(s.arm.angle)))
      }
    } else s.arm.reach = damp(s.arm.reach, 0, 4, dt)

    this.attackT -= dt
    if (this.attackT > 0) return
    const set = this.b.attacks[Math.min(2, s.phase)]
    const kind = set[this.attackIndex % set.length]
    this.attackIndex += 1
    this.attackT = this.b.pace - s.phase * 0.25
    this.queueT = 0
    const from = (): Vec3 => v3(s.p.x, s.p.y, s.p.z)
    switch (kind) {
      case 'bollen':
        for (let i = 0; i < 3 + s.phase; i++) {
          this.queue.push(() => {
            if (dist3(s.p, g.hero.pos) < 230) g.spawnBlob(from(), g.aimAt(s.p, 40, 0.75), 3, 6)
          })
        }
        break
      case 'waaier':
        this.queue.push(() => {
          const v = g.aimAt(s.p, 40, 0.4)
          for (let i = -2; i <= 2; i++) {
            const a = i * 0.2
            g.spawnBlob(from(), v3(v.x * Math.cos(a) - v.z * Math.sin(a), v.y, v.x * Math.sin(a) + v.z * Math.cos(a)), 2.8, 5.5)
          }
        })
        break
      case 'ring': {
        const gapAt = Math.atan2(g.hero.pos.z - s.p.z, g.hero.pos.x - s.p.x) + 0.55
        this.queue.push(() => {
          for (let i = 0; i < 18; i++) {
            const a = (i / 18) * TAU
            const off = Math.abs(Math.atan2(Math.sin(a - gapAt), Math.cos(a - gapAt)))
            if (off < 0.42) continue
            const slope = (g.hero.pos.y - s.p.y) / Math.max(40, dist3(s.p, g.hero.pos))
            g.spawnBlob(from(), v3(Math.cos(a) * 36, slope * 36, Math.sin(a) * 36), 2.8, 5)
          }
        })
        break
      }
      case 'zuilen':
        for (let i = 0; i < 3 + s.phase; i++) {
          this.queue.push(() => {
            const h = g.hero
            const lead = 1.15
            g.spawnStrike(v3(h.pos.x + h.velocity.x * lead, h.pos.y, h.pos.z + h.velocity.z * lead), 12, 1.25)
          })
        }
        break
      case 'arm':
        this.armLive = 4.4
        s.arm.y = 0
        s.arm.angle = Math.atan2(g.hero.pos.z - s.p.z, g.hero.pos.x - s.p.x) - 1.9
        break
    }
  }
}
