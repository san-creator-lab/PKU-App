import { BossRun, type BossState } from './boss'
import { HeroSim, idleInput, type Assist, type FlightInput, type HeroAbilities, type HeroEvent, type Magnet } from './hero'
import { nearestSolid, terrainHeight, type WorldLayout } from './layout'
import { clamp, dist3, mulberry32, Path, TAU, v3, wrapAngle, type Vec3 } from './math'
import { PAGES, type MissionDef, type PersonKind } from './missions'

export interface Gate {
  p: Vec3
  yaw: number
  pitch: number
  r: number
  state: 'later' | 'next' | 'done' | 'missed'
}
export interface Spark {
  p: Vec3
  taken: boolean
  golden: boolean
  /** Pulled towards the hero by the magnet. */
  pulled: boolean
}
export interface Lamp {
  p: Vec3
  on: boolean
}
export interface Person {
  id: number
  kind: PersonKind
  p: Vec3
  home: Vec3
  state: 'wait' | 'carried' | 'safe'
}
export interface PhotoSpot {
  p: Vec3
  title: string
  near: number
  far: number
  done: boolean
}
export interface Bot {
  id: number
  p: Vec3
  home: Vec3
  v: Vec3
  hp: number
  state: 'spawn' | 'live' | 'dead'
  t: number
  seed: number
  cooldown: number
  /** Runner of a chase. */
  thief: boolean
  yaw: number
}
export interface Bolt {
  id: number
  p: Vec3
  prev: Vec3
  dir: Vec3
  target: number
  life: number
}
export interface Blob {
  id: number
  p: Vec3
  v: Vec3
  r: number
  life: number
  near: boolean
}
/** Vertical strike: ring on the floor first, flash later. */
export interface Strike {
  id: number
  p: Vec3
  r: number
  delay: number
  total: number
  live: number
}
export interface Page {
  id: number
  p: Vec3
  taken: boolean
}

export type GameEvent =
  | HeroEvent
  | { type: 'gate'; index: number; total: number; clean: boolean }
  | { type: 'gateMiss' }
  | { type: 'lap'; lap: number; laps: number }
  | { type: 'spark'; combo: number; golden: boolean; p: Vec3 }
  | { type: 'comboLost' }
  | { type: 'lamp'; done: number; total: number; p: Vec3 }
  | { type: 'pickup'; carried: number; kind: PersonKind }
  | { type: 'deliver'; safe: number; total: number }
  | { type: 'photo'; done: number; total: number; title: string }
  | { type: 'fire'; p: Vec3 }
  | { type: 'hit'; p: Vec3; kill: boolean; punch: boolean }
  | { type: 'wave'; wave: number; waves: number }
  | { type: 'ouch'; hearts: number; shielded: boolean }
  | { type: 'recharge' }
  | { type: 'super'; p: Vec3; left: number }
  | { type: 'strike'; p: Vec3 }
  | { type: 'thiefReady' }
  | { type: 'caught'; p: Vec3 }
  | { type: 'bossCell'; left: number; p: Vec3 }
  | { type: 'bossOpen' }
  | { type: 'bossClosed' }
  | { type: 'bossHit'; phase: number; phases: number; p: Vec3 }
  | { type: 'bossDown'; p: Vec3 }
  | { type: 'page'; id: number }
  | { type: 'dodge' }
  | { type: 'radio'; text: string }
  | { type: 'finish'; result: MissionResult }

export interface MissionResult {
  id: string
  time: number
  stars: [boolean, boolean, boolean]
  sparks: number
  sparkTotal: number
  bestCombo: number
  hits: number
  style: number
  tricks: number
  nears: number
}

export type Phase = 'ready' | 'countdown' | 'fly' | 'done' | 'free'

export const HEARTS = 3
const GATE_WINDOW = 3
const BOLT_SPEED = 190

let uid = 1
const nextId = (): number => uid++

/** Everything that happens in the air, independent of how it is drawn. */
export class FlightGame {
  hero: HeroSim
  phase: Phase
  countdown = 3
  time = 0
  events: GameEvent[] = []

  gates: Gate[] = []
  sparks: Spark[] = []
  lamps: Lamp[] = []
  people: Person[] = []
  drop: Vec3 | null = null
  photos: PhotoSpot[] = []
  bots: Bot[] = []
  bolts: Bolt[] = []
  blobs: Blob[] = []
  strikes: Strike[] = []
  pages: Page[] = []
  boss: BossState | null = null

  /** Where the arrow points; also fed to the steering help. */
  guide: Vec3 | null = null
  /** Bot or boss cell under the reticle. */
  lock: Vec3 | null = null
  lockId = -1
  progress = 0
  total = 0
  combo = 0
  bestCombo = 0
  hearts: number
  maxHearts: number
  hits = 0
  superCharges: number
  superT = 0
  style = 0
  tricks = 0
  nears = 0
  penalty = 0
  /** 0..1 for grabbing the thief or taking the photo. */
  meter = 0
  photoFrame: PhotoSpot | null = null
  wave = 0
  lap = 1
  result: MissionResult | null = null
  /** Course centre line, used by the thief, the autopilot and the city map. */
  course: Path | null = null

  private fireT = 0
  private sparkIndex = 0
  private thiefD = 0
  private bossRun: BossRun | null = null
  private rnd: () => number
  private waveDelay = 0
  private comboT = 0

  constructor(
    readonly world: WorldLayout,
    readonly mission: MissionDef | null,
    readonly abilities: HeroAbilities,
    assist: Assist,
    options: { start?: Vec3; yaw?: number; pagesFound?: readonly number[] } = {},
  ) {
    this.rnd = mulberry32(mission ? mission.index * 997 + mission.id.length * 31 : 5)
    this.maxHearts = HEARTS + (abilities.extraHeart ? 1 : 0)
    this.hearts = this.maxHearts
    this.superCharges = Math.min(3, Math.max(1, abilities.superCharges))
    if (mission) {
      const aim = mission.path?.[0] ?? mission.points?.[0] ?? mission.people?.spots[0] ?? mission.photos?.[0].p ?? mission.swarm?.anchor ?? mission.boss?.anchor ?? v3()
      let start = mission.start
      let yaw = Math.atan2(aim.x - start.x, aim.z - start.z)
      if (mission.kind === 'jacht') {
        // drop in right behind the thief
        const path = new Path(mission.path!, mission.closed ?? false)
        const t = path.tangent(4)
        start = path.at(4)
        yaw = Math.atan2(t.x, t.z)
      }
      this.hero = new HeroSim(start, yaw, abilities, assist)
      this.phase = 'ready'
      this.setup(mission)
    } else {
      this.hero = new HeroSim(options.start ?? v3(-140, 90, 600), options.yaw ?? Math.PI, abilities, assist)
      this.phase = 'free'
      const found = new Set(options.pagesFound ?? [])
      this.pages = PAGES.map((page) => ({ id: page.id, p: { ...page.p }, taken: found.has(page.id) }))
      this.total = this.pages.length
      this.progress = this.pages.filter((page) => page.taken).length
    }
    this.updateGuide()
  }

  private setup(m: MissionDef): void {
    if (m.path) this.course = new Path(m.path, m.closed ?? false)
    switch (m.kind) {
      case 'race': {
        const path = this.course!
        const count = m.gates ?? 12
        const laps = m.laps ?? 1
        for (let lap = 0; lap < laps; lap++) {
          for (let i = 0; i < count; i++) {
            const d = m.closed ? (i / count) * path.length : (i / (count - 1)) * path.length
            const at = path.at(d)
            const t = path.tangent(d)
            this.gates.push({ p: at, yaw: Math.atan2(t.x, t.z), pitch: Math.asin(clamp(t.y, -1, 1)), r: m.gateRadius ?? 12, state: 'later' })
          }
        }
        // golden sparks hang between the rings: worth a detour
        for (let i = 0; i < count - (m.closed ? 0 : 1); i++) {
          const span = path.length / (m.closed ? count : count - 1)
          for (const f of [0.34, 0.5, 0.66]) {
            this.sparks.push({ p: path.at((i + f) * span), taken: false, golden: false, pulled: false })
          }
        }
        this.gates[0].state = 'next'
        this.total = this.gates.length
        break
      }
      case 'stroom': {
        const path = this.course!
        const count = 100
        for (let i = 0; i < count; i++) {
          const d = 30 + (i / (count - 1)) * (path.length - 40)
          const at = path.at(d)
          const t = path.tangent(d)
          // a gentle weave around the centre line, like notes on a staff
          const w = Math.sin(i * 0.42) * 5.5
          this.sparks.push({ p: v3(at.x - t.z * w, at.y + Math.cos(i * 0.3) * 3, at.z + t.x * w), taken: false, golden: i % 10 === 9, pulled: false })
        }
        this.total = count
        break
      }
      case 'lampen':
        this.lamps = (m.points ?? []).map((q) => ({ p: { ...q }, on: false }))
        this.total = this.lamps.length
        break
      case 'redding':
        this.people = m.people!.spots.map((q) => ({ id: nextId(), kind: m.people!.kind, p: { ...q }, home: { ...q }, state: 'wait' }))
        this.drop = { ...m.people!.drop }
        this.total = this.people.length
        break
      case 'foto':
        this.photos = m.photos!.map((q) => ({ ...q, p: { ...q.p }, done: false }))
        this.total = this.photos.length
        break
      case 'jacht': {
        const at = this.course!.at(74)
        this.thiefD = 74
        this.bots.push({ id: nextId(), p: at, home: at, v: v3(), hp: 1, state: 'live', t: 0, seed: 0.3, cooldown: 3, thief: true, yaw: 0 })
        this.total = 1
        break
      }
      case 'zwerm':
        this.total = m.swarm!.waves.reduce((a, b) => a + b, 0)
        break
      case 'baas':
        this.bossRun = new BossRun(m.boss!, this)
        this.boss = this.bossRun.state
        this.total = this.boss.phases
        break
    }
  }

  /** Skip the briefing and start 3-2-1. */
  begin(): void {
    if (this.phase === 'ready') {
      this.phase = 'countdown'
      this.countdown = 3
    }
  }

  step(dt: number, raw: FlightInput): void {
    this.events = []
    const { hero } = this
    hero.events = []
    if (this.phase === 'ready' || this.phase === 'countdown') {
      // hover on the spot, looking at the course
      hero.speed = 0
      hero.velocity = v3()
      if (this.phase === 'countdown') {
        this.countdown -= dt
        if (this.countdown <= 0) {
          this.phase = 'fly'
          hero.speed = raw.boost ? 70 : 40
        }
      }
      return
    }
    if (this.phase === 'done') {
      this.superT = Math.max(0, this.superT - dt)
      hero.settle(dt, this.world)
      return
    }
    const input = raw
    const magnet: Magnet | null = this.guide && this.phase === 'fly'
      ? { p: this.guide, strength: this.mission?.kind === 'race' || this.mission?.kind === 'stroom' ? 1 : this.mission?.kind === 'jacht' ? 0.8 : 0.42 }
      : null
    hero.step(dt, input, this.world, magnet)
    this.superT = Math.max(0, this.superT - dt)

    if (this.phase === 'fly') this.time += dt
    if (this.comboT > 0) {
      this.comboT -= dt
      if (this.comboT <= 0 && this.combo > 0) {
        if (this.combo >= 5) this.events.push({ type: 'comboLost' })
        this.combo = 0
      }
    }

    this.updateSparks(dt)
    if (this.phase === 'fly') this.updateMission(dt, input)
    else if (this.phase === 'free') this.updateFree()
    this.updateCombat(dt, input)
    this.collectHeroEvents()
    this.updateGuide()
  }

  private collectHeroEvents(): void {
    for (const e of this.hero.events) {
      if (e.type === 'near') {
        this.nears += 1
        this.style += 50 * Math.min(5, e.chain)
      } else if (e.type === 'trick') {
        this.tricks += 1
        this.style += 40
      }
      this.events.push(e)
    }
  }

  // ------------------------------------------------------------------- sparks
  private updateSparks(dt: number): void {
    const { hero } = this
    const reach = hero.abilities.magnet ? 17 : 9
    const grab = 4.4
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i]
      if (s.taken) continue
      const d = dist3(s.p, hero.pos)
      if (d < reach || s.pulled) {
        s.pulled = d < reach * 2.4
        const k = 1 - Math.exp(-(hero.abilities.magnet ? 11 : 8) * dt)
        s.p.x += (hero.pos.x - s.p.x) * k + hero.velocity.x * dt * (s.pulled ? 1 : 0)
        s.p.y += (hero.pos.y - s.p.y) * k + hero.velocity.y * dt * (s.pulled ? 1 : 0)
        s.p.z += (hero.pos.z - s.p.z) * k + hero.velocity.z * dt * (s.pulled ? 1 : 0)
      }
      if (dist3(s.p, hero.pos) < grab) {
        s.taken = true
        this.combo += 1
        this.comboT = 2.6
        this.bestCombo = Math.max(this.bestCombo, this.combo)
        this.style += (s.golden ? 30 : 10) * Math.min(5, 1 + Math.floor(this.combo / 10))
        hero.addEnergy(s.golden ? 8 : 2.2)
        if (this.mission?.kind === 'stroom') this.progress += 1
        this.events.push({ type: 'spark', combo: this.combo, golden: s.golden, p: { ...s.p } })
      }
    }
  }

  // ------------------------------------------------------------------ missions
  private updateMission(dt: number, input: FlightInput): void {
    const m = this.mission!
    const { hero } = this
    switch (m.kind) {
      case 'race':
        this.updateGates()
        break
      case 'stroom': {
        const last = this.sparks.length - 1
        // the trail is "flown" once the hero passes the final spark
        const path = this.course!
        const at = path.project(hero.pos, this.thiefD, 260)
        if (at.offset < 130) this.thiefD = Math.max(this.thiefD, at.distance)
        while (this.sparkIndex < last && 30 + (this.sparkIndex / last) * (path.length - 40) < this.thiefD) this.sparkIndex += 1
        if (this.thiefD > path.length - 16) this.finish()
        break
      }
      case 'lampen':
        for (const lamp of this.lamps) {
          if (lamp.on || dist3(lamp.p, hero.pos) > (hero.abilities.magnet ? 17 : 14)) continue
          lamp.on = true
          this.progress += 1
          hero.addEnergy(18)
          this.style += 100
          this.events.push({ type: 'lamp', done: this.progress, total: this.total, p: lamp.p })
        }
        if (this.progress >= this.total) this.finish()
        break
      case 'redding':
        this.updateRescue(dt)
        break
      case 'foto':
        this.updatePhotos(dt)
        break
      case 'jacht':
        this.updateChase(dt, input)
        break
      case 'zwerm':
        this.updateSwarm(dt)
        break
      case 'baas':
        this.bossRun!.update(dt)
        this.progress = this.boss!.phase
        if (this.boss!.state === 'down' && this.boss!.t > 2.4) this.finish()
        break
    }
  }

  private updateGates(): void {
    const { hero } = this
    const index = this.gates.findIndex((g) => g.state === 'next')
    if (index < 0) return
    for (let i = index; i < Math.min(this.gates.length, index + GATE_WINDOW); i++) {
      const g = this.gates[i]
      if (this.passed(g, hero)) {
        for (let k = index; k < i; k++) {
          this.gates[k].state = 'missed'
          this.penalty += 3
          this.time += 3
          this.events.push({ type: 'gateMiss' })
        }
        const clean = dist3(g.p, hero.pos) < g.r * 0.42
        g.state = 'done'
        this.progress = i + 1
        hero.addEnergy(clean ? 18 : 12)
        this.style += clean ? 60 : 25
        this.events.push({ type: 'gate', index: i, total: this.total, clean })
        const perLap = this.mission!.gates ?? 12
        if (this.mission!.laps && i + 1 < this.total && (i + 1) % perLap === 0) {
          this.lap = (i + 1) / perLap + 1
          this.events.push({ type: 'lap', lap: this.lap, laps: this.mission!.laps })
          this.sparks.forEach((s, n) => {
            s.taken = false
            s.pulled = false
            const count = this.mission!.gates ?? 12
            const span = this.course!.length / count
            s.p = this.course!.at((Math.floor(n / 3) + [0.34, 0.5, 0.66][n % 3]) * span)
          })
        }
        if (i + 1 >= this.gates.length) this.finish()
        else this.gates[i + 1].state = 'next'
        return
      }
    }
  }

  private passed(g: Gate, hero: HeroSim): boolean {
    const c = Math.cos(g.pitch)
    const nx = Math.sin(g.yaw) * c
    const ny = Math.sin(g.pitch)
    const nz = Math.cos(g.yaw) * c
    const dx = hero.pos.x - g.p.x
    const dy = hero.pos.y - g.p.y
    const dz = hero.pos.z - g.p.z
    const along = dx * nx + dy * ny + dz * nz
    const v = Math.abs(hero.velocity.x * nx + hero.velocity.y * ny + hero.velocity.z * nz) / 60 + 1.4
    if (Math.abs(along) > v) return false
    return Math.hypot(dx - nx * along, dy - ny * along, dz - nz * along) < g.r + 1.2
  }

  private updateRescue(dt: number): void {
    const { hero } = this
    const carried = this.people.filter((q) => q.state === 'carried')
    for (const person of this.people) {
      if (person.state === 'wait' && carried.length < 3 && dist3(person.p, hero.pos) < 13) {
        person.state = 'carried'
        carried.push(person)
        this.style += 80
        this.events.push({ type: 'pickup', carried: carried.length, kind: person.kind })
      }
    }
    // riders hang below and behind the hero
    const f = hero.forward
    carried.forEach((person, i) => {
      const side = i === 0 ? 0 : i === 1 ? -1.6 : 1.6
      const tx = hero.pos.x - f.x * (1.2 + (i ? 0.8 : 0)) - Math.cos(hero.yaw) * side
      const ty = hero.pos.y - 2.6
      const tz = hero.pos.z - f.z * (1.2 + (i ? 0.8 : 0)) + Math.sin(hero.yaw) * side
      const k = 1 - Math.exp(-14 * dt)
      person.p.x += hero.velocity.x * dt + (tx - person.p.x) * k
      person.p.y += hero.velocity.y * dt + (ty - person.p.y) * k
      person.p.z += hero.velocity.z * dt + (tz - person.p.z) * k
    })
    if (carried.length && this.drop) {
      const d = Math.hypot(hero.pos.x - this.drop.x, hero.pos.z - this.drop.z)
      if (d < 17 && Math.abs(hero.pos.y - this.drop.y) < 30) {
        carried.forEach((person) => {
          person.state = 'safe'
          const a = this.progress * 1.26
          person.p = v3(this.drop!.x + Math.cos(a) * 5, Math.max(terrainHeight(this.drop!.x, this.drop!.z), 0) + 1.2, this.drop!.z + Math.sin(a) * 5)
          this.progress += 1
          this.style += 120
        })
        hero.addEnergy(30)
        this.events.push({ type: 'deliver', safe: this.progress, total: this.total })
        if (this.progress >= this.total) this.finish()
      }
    }
  }

  private updatePhotos(dt: number): void {
    const { hero } = this
    const f = hero.forward
    let best: PhotoSpot | null = null
    let bestScore = 0.9
    for (const spot of this.photos) {
      if (spot.done) continue
      const dx = spot.p.x - hero.pos.x
      const dy = spot.p.y - hero.pos.y
      const dz = spot.p.z - hero.pos.z
      const d = Math.hypot(dx, dy, dz)
      if (d > spot.far * 0.85 || d < spot.near * 0.4) continue
      const dot = (dx * f.x + dy * f.y + dz * f.z) / d
      if (dot > bestScore) {
        best = spot
        bestScore = dot
      }
    }
    if (best !== this.photoFrame) {
      this.photoFrame = best
      this.meter = 0
    }
    if (!best) {
      this.meter = Math.max(0, this.meter - dt * 2)
      return
    }
    this.meter += dt / 0.9
    if (this.meter >= 1) {
      best.done = true
      this.meter = 0
      this.photoFrame = null
      this.progress += 1
      this.style += 150
      hero.addEnergy(25)
      this.events.push({ type: 'photo', done: this.progress, total: this.total, title: best.title })
      if (this.progress >= this.total) this.finish()
    }
  }

  private updateChase(dt: number, input: FlightInput): void {
    const { hero } = this
    const thief = this.bots[0]
    if (thief.state !== 'live') return
    const path = this.course!
    const gap = dist3(thief.p, hero.pos)
    // rubber band: exciting for beginners and for aces
    const base = 39 + Math.sin(this.time * 0.8) * 5
    const speed = clamp(base + (60 - gap) * 0.34, gap > 160 ? 20 : 32, 72)
    this.thiefD += speed * dt
    const at = path.at(this.thiefD)
    const t = path.tangent(this.thiefD)
    const w = Math.sin(this.time * 1.7) * 7
    const next = v3(at.x - t.z * w, at.y + Math.cos(this.time * 1.3) * 4, at.z + t.x * w)
    thief.v = v3((next.x - thief.p.x) / dt, (next.y - thief.p.y) / dt, (next.z - thief.p.z) / dt)
    thief.p = next
    thief.yaw = Math.atan2(t.x, t.z)
    thief.t += dt
    const was = this.meter
    if (gap < 58) this.meter = Math.min(1, this.meter + dt * (gap < 28 ? 0.075 : gap < 44 ? 0.055 : 0.03))
    else if (gap > 95) this.meter = Math.max(0, this.meter - dt * 0.03)
    if (was < 1 && this.meter >= 1) this.events.push({ type: 'thiefReady' })
    if (this.meter >= 1 && gap < (input.boost ? 9 : 5.5)) {
      thief.state = 'dead'
      thief.t = 0
      this.progress = 1
      this.style += 300
      this.events.push({ type: 'caught', p: { ...thief.p } })
      this.finish()
    }
    thief.cooldown -= dt
    if (thief.cooldown <= 0 && gap < 90 && gap > 18) {
      thief.cooldown = 3.4
      this.spawnBlob(thief.p, v3(thief.v.x * 0.45, 2, thief.v.z * 0.45), 2.2, 5)
    }
  }

  private updateSwarm(dt: number): void {
    const m = this.mission!.swarm!
    const alive = this.bots.some((b) => b.state !== 'dead')
    if (!alive) {
      if (this.wave >= m.waves.length) {
        this.finish()
        return
      }
      this.waveDelay -= dt
      if (this.waveDelay > 0) return
      const count = m.waves[this.wave]
      this.wave += 1
      this.waveDelay = 1.1
      this.events.push({ type: 'wave', wave: this.wave, waves: m.waves.length })
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + this.wave
        const r = m.spread * (0.45 + this.rnd() * 0.6)
        const home = v3(m.anchor.x + Math.cos(a) * r, m.anchor.y + (this.rnd() - 0.4) * 34, m.anchor.z + Math.sin(a) * r)
        for (let guard = 0; guard < 12; guard++) {
          const c = nearestSolid(this.world, home.x, home.y, home.z, 12)
          if (c.distance > 9) break
          home.y += 8
        }
        this.bots.push({ id: nextId(), p: v3(home.x, home.y + 40, home.z), home, v: v3(), hp: 1, state: 'spawn', t: -i * 0.12, seed: this.rnd(), cooldown: 2 + this.rnd() * 3, thief: false, yaw: 0 })
      }
    }
  }

  // -------------------------------------------------------------------- combat
  spawnBlob(from: Vec3, v: Vec3, r: number, life: number): void {
    this.blobs.push({ id: nextId(), p: { ...from }, v, r, life, near: false })
  }

  spawnStrike(at: Vec3, r: number, delay: number): void {
    this.strikes.push({ id: nextId(), p: { ...at }, r, delay, total: delay, live: 0.45 })
  }

  private targets(): Array<{ id: number; p: Vec3 }> {
    const list: Array<{ id: number; p: Vec3 }> = []
    for (const b of this.bots) if (b.state === 'live' && !b.thief) list.push({ id: b.id, p: b.p })
    if (this.boss) for (const c of this.boss.cells) if (c.hp > 0 && this.boss.state === 'fight') list.push({ id: c.id, p: c.p })
    return list
  }

  /** Damage a bot or boss cell by id. */
  private damage(id: number, amount: number, punch: boolean): void {
    const bot = this.bots.find((b) => b.id === id)
    if (bot && bot.state === 'live') {
      bot.hp -= amount
      const kill = bot.hp <= 0
      if (kill) {
        bot.state = 'dead'
        bot.t = 0
        if (this.mission?.kind === 'zwerm') this.progress += 1
        this.combo += 1
        this.comboT = 4
        this.bestCombo = Math.max(this.bestCombo, this.combo)
        this.style += punch ? 90 : 60
        this.hero.addEnergy(punch ? 16 : 6)
      }
      this.events.push({ type: 'hit', p: { ...bot.p }, kill, punch })
      return
    }
    this.bossRun?.hitCell(id, amount)
  }

  private updateCombat(dt: number, input: FlightInput): void {
    const { hero } = this
    const f = hero.forward
    const active = this.phase === 'fly' || this.phase === 'free'
    const targets = active ? this.targets() : []

    // lock on to what the hero is looking at
    let best = Infinity
    this.lock = null
    this.lockId = -1
    for (const t of targets) {
      const dx = t.p.x - hero.pos.x
      const dy = t.p.y - hero.pos.y
      const dz = t.p.z - hero.pos.z
      const d = Math.hypot(dx, dy, dz)
      if (d > 185) continue
      const dot = (dx * f.x + dy * f.y + dz * f.z) / (d || 1)
      if (dot < 0.62) continue
      const score = d * (2.1 - dot)
      if (score < best) {
        best = score
        this.lock = t.p
        this.lockId = t.id
      }
    }

    this.fireT = Math.max(0, this.fireT - dt)
    if (input.fire && active && this.fireT <= 0 && hero.stun <= 0) {
      this.fireT = 0.24
      const muzzle = v3(hero.pos.x + f.x * 3, hero.pos.y + f.y * 3, hero.pos.z + f.z * 3)
      this.bolts.push({ id: nextId(), p: muzzle, prev: { ...muzzle }, dir: { ...f }, target: this.lockId, life: 1.3 })
      this.events.push({ type: 'fire', p: { ...muzzle } })
    }
    for (const b of this.bolts) {
      b.life -= dt
      b.prev = { ...b.p }
      const target = targets.find((t) => t.id === b.target)
      if (target) {
        const dx = target.p.x - b.p.x
        const dy = target.p.y - b.p.y
        const dz = target.p.z - b.p.z
        const d = Math.hypot(dx, dy, dz) || 1
        const k = 1 - Math.exp(-13 * dt)
        b.dir = v3(b.dir.x + (dx / d - b.dir.x) * k, b.dir.y + (dy / d - b.dir.y) * k, b.dir.z + (dz / d - b.dir.z) * k)
        const len = Math.hypot(b.dir.x, b.dir.y, b.dir.z) || 1
        b.dir = v3(b.dir.x / len, b.dir.y / len, b.dir.z / len)
      }
      const v = BOLT_SPEED + hero.speed * 0.6
      b.p.x += b.dir.x * v * dt
      b.p.y += b.dir.y * v * dt
      b.p.z += b.dir.z * v * dt
      for (const t of targets) {
        if (dist3(t.p, b.p) < 5.6) {
          b.life = 0
          this.damage(t.id, 1, false)
          break
        }
      }
    }
    this.bolts = this.bolts.filter((b) => b.life > 0)

    // super power: a ring of thunder
    if (input.super && active && this.superCharges > 0 && this.superT <= 0 && (targets.length || this.mission?.kind === 'race' || this.phase === 'free')) {
      this.superCharges -= 1
      this.superT = 1.2
      hero.invulnerable = Math.max(hero.invulnerable, 1.6)
      hero.addEnergy(100)
      this.blobs = []
      this.events.push({ type: 'super', p: { ...hero.pos }, left: this.superCharges })
      for (const t of targets) if (dist3(t.p, hero.pos) < 165) this.damage(t.id, 3, false)
    }

    // bots drift, wobble and lob slow static balls
    for (const b of this.bots) {
      b.t += dt
      if (b.thief || b.state === 'dead') continue
      if (b.state === 'spawn') {
        if (b.t > 0) {
          const k = 1 - Math.exp(-4 * dt)
          b.p.y += (b.home.y - b.p.y) * k
          if (b.p.y - b.home.y < 1) b.state = 'live'
        }
        continue
      }
      const tx = b.home.x + Math.sin(b.t * 0.9 + b.seed * 9) * 15
      const ty = b.home.y + Math.sin(b.t * 1.3 + b.seed * 5) * 8
      const tz = b.home.z + Math.cos(b.t * 0.8 + b.seed * 7) * 15
      const k = 1 - Math.exp(-2.2 * dt)
      b.p.x += (tx - b.p.x) * k
      b.p.y += (ty - b.p.y) * k
      b.p.z += (tz - b.p.z) * k
      b.yaw = Math.atan2(hero.pos.x - b.p.x, hero.pos.z - b.p.z)
      const d = dist3(b.p, hero.pos)
      if (hero.boosting && d < 6.5) {
        this.damage(b.id, 5, true)
        continue
      }
      b.cooldown -= dt
      if (b.cooldown <= 0 && d < 170 && d > 26 && this.phase === 'fly') {
        b.cooldown = 4 + b.seed * 3
        this.spawnBlob(b.p, this.aimAt(b.p, 30, 0.5), 2.4, 6)
      }
    }

    // incoming static
    for (const b of this.blobs) {
      b.life -= dt
      b.p.x += b.v.x * dt
      b.p.y += b.v.y * dt
      b.p.z += b.v.z * dt
      const d = dist3(b.p, hero.pos)
      if (d < b.r + 1.6) {
        if (hero.trick || hero.invulnerable > 0) {
          if (!b.near) {
            b.near = true
            if (hero.trick) {
              hero.addEnergy(10)
              this.style += 70
              this.events.push({ type: 'dodge' })
              b.v = v3(-b.v.x * 1.5, 14, -b.v.z * 1.5)
            }
          }
        } else {
          b.life = 0
          this.ouch(b.v)
        }
      }
    }
    this.blobs = this.blobs.filter((b) => b.life > 0)

    for (const s of this.strikes) {
      if (s.delay > 0) {
        s.delay -= dt
        if (s.delay <= 0) this.events.push({ type: 'strike', p: s.p })
        continue
      }
      s.live -= dt
      if (Math.hypot(hero.pos.x - s.p.x, hero.pos.z - s.p.z) < s.r && hero.invulnerable <= 0 && !hero.trick) this.ouch(v3(0, -10, 0))
    }
    this.strikes = this.strikes.filter((s) => s.live > 0)
    if (this.bots.length > 40) this.bots = this.bots.filter((b) => b.state !== 'dead' || b.t < 3)
  }

  /** Velocity for a projectile that leads the hero a little. */
  aimAt(from: Vec3, speed: number, lead: number): Vec3 {
    const { hero } = this
    const d = dist3(from, hero.pos)
    const t = (d / (speed + 20)) * lead
    const dx = hero.pos.x + hero.velocity.x * t - from.x
    const dy = hero.pos.y + hero.velocity.y * t - from.y
    const dz = hero.pos.z + hero.velocity.z * t - from.z
    const len = Math.hypot(dx, dy, dz) || 1
    return v3((dx / len) * speed, (dy / len) * speed, (dz / len) * speed)
  }

  /** The hero gets zapped. Never a game over: at zero hearts we recharge. */
  ouch(from: Vec3): void {
    const { hero } = this
    if (hero.invulnerable > 0 || this.phase !== 'fly') return
    const len = Math.hypot(from.x, from.y, from.z) || 1
    hero.push = v3((from.x / len) * 22, (from.y / len) * 14, (from.z / len) * 22)
    if (hero.shield > 0) {
      hero.shield -= 1
      hero.invulnerable = 1.6
      this.events.push({ type: 'ouch', hearts: this.hearts, shielded: true })
      return
    }
    this.hits += 1
    this.hearts -= 1
    hero.stun = 0.35
    hero.invulnerable = 2
    this.events.push({ type: 'ouch', hearts: this.hearts, shielded: false })
    if (this.hearts <= 0) {
      this.hearts = this.maxHearts
      hero.invulnerable = 4
      hero.energy = 100
      this.blobs = []
      this.strikes = []
      this.bossRun?.breather()
      this.events.push({ type: 'recharge' })
    }
  }

  // ----------------------------------------------------------------- free flight
  private updateFree(): void {
    for (const page of this.pages) {
      if (!page.taken && dist3(page.p, this.hero.pos) < 11) {
        page.taken = true
        this.progress += 1
        this.hero.addEnergy(60)
        this.events.push({ type: 'page', id: page.id })
      }
    }
  }

  // ---------------------------------------------------------------------- guide
  private updateGuide(): void {
    const { hero } = this
    const nearest = <T extends { p: Vec3 }>(list: T[]): Vec3 | null => {
      let best = Infinity
      let out: Vec3 | null = null
      const f = hero.forward
      for (const item of list) {
        const d = dist3(item.p, hero.pos)
        // prefer what lies ahead, so the arrow does not flip back and forth
        const dot = ((item.p.x - hero.pos.x) * f.x + (item.p.z - hero.pos.z) * f.z) / (d || 1)
        const score = d * (1.35 - dot * 0.35)
        if (score < best) {
          best = score
          out = item.p
        }
      }
      return out
    }
    const m = this.mission
    this.guide = null
    if (!m) return
    switch (m.kind) {
      case 'race':
        this.guide = this.gates.find((g) => g.state === 'next')?.p ?? null
        break
      case 'stroom': {
        const path = this.course!
        this.guide = path.at(Math.min(path.length, this.thiefD + 26 + hero.speed * 0.42))
        break
      }
      case 'lampen':
        this.guide = nearest(this.lamps.filter((l) => !l.on))
        break
      case 'redding': {
        const carried = this.people.filter((q) => q.state === 'carried').length
        const waiting = this.people.filter((q) => q.state === 'wait')
        this.guide = carried >= 3 || !waiting.length ? this.drop : nearest(waiting)
        break
      }
      case 'foto':
        this.guide = this.photoFrame?.p ?? nearest(this.photos.filter((q) => !q.done))
        break
      case 'jacht':
        this.guide = this.bots[0].p
        break
      case 'zwerm':
        this.guide = nearest(this.bots.filter((b) => b.state !== 'dead')) ?? m.swarm!.anchor
        break
      case 'baas':
        this.guide = this.bossRun!.guide()
        break
    }
  }

  // --------------------------------------------------------------------- result
  private finish(): void {
    if (this.phase !== 'fly') return
    const m = this.mission!
    this.phase = 'done'
    this.blobs = []
    this.strikes = []
    const t = this.time
    const sparks = this.sparks.filter((s) => s.taken).length
    let two = false
    let three = false
    if (m.kind === 'stroom') {
      two = sparks >= 70
      three = sparks >= 92
    } else {
      const [t2, t3] = m.times ?? [Infinity, Infinity]
      two = t <= t2
      if (m.kind === 'zwerm' || m.kind === 'baas') three = this.hits <= (m.maxHits ?? 2)
      else three = t <= t3
    }
    this.result = {
      id: m.id, time: t, stars: [true, two, three], sparks, sparkTotal: this.sparks.length, bestCombo: this.bestCombo,
      hits: this.hits, style: Math.round(this.style), tricks: this.tricks, nears: this.nears,
    }
    this.events.push({ type: 'finish', result: this.result })
  }

  /** Bots and people keep their distance in tests; used by the autopilot too. */
  headingTo(target: Vec3): { yaw: number; pitch: number; distance: number } {
    const { hero } = this
    const dx = target.x - hero.pos.x
    const dy = target.y - hero.pos.y
    const dz = target.z - hero.pos.z
    const flat = Math.hypot(dx, dz)
    return { yaw: wrapAngle(Math.atan2(dx, dz) - hero.yaw), pitch: Math.atan2(dy, flat), distance: Math.hypot(flat, dy) }
  }
}

/** A competent but not perfect pilot: proves every mission can be finished. */
export function autopilot(game: FlightGame, skill = 0.6): FlightInput {
  const input = idleInput()
  const { hero } = game
  const target = game.guide
  if (!target) return input
  const h = game.headingTo(target)
  input.steer = clamp(-h.yaw * 2.2, -1, 1)
  input.climb = clamp(h.pitch / 1.05, -1, 1)
  const kind = game.mission?.kind
  const aligned = Math.abs(h.yaw) < 0.22
  // too close and too sharp: fly past first, then come around
  if (h.distance < 60 && Math.abs(h.yaw) > 1.1) {
    input.steer *= 0.35
    input.brake = h.distance < 38
  }
  if (kind === 'race' || kind === 'stroom') input.boost = skill > 0.5 && aligned && h.distance > 45 && hero.energy > 30
  else if (kind === 'jacht') input.boost = (game.meter >= 1 || h.distance > 40) && aligned
  else if (kind === 'zwerm' || kind === 'baas') {
    input.fire = game.lockId >= 0
    const open = game.boss?.state === 'open'
    input.boost = (h.distance > 150 || open) && aligned
    if (!open && h.distance < 34) {
      input.steer = input.steer >= 0 ? 0.8 : -0.8
      input.climb = 0.3
    }
  } else input.boost = skill > 0.5 && aligned && h.distance > 110
  return input
}
