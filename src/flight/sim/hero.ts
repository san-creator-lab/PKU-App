import { CEILING, coastDistance, inlandWater, nearestSolid, terrainHeight, WORLD_RADIUS, type WorldLayout } from './layout'
import { clamp, clamp01, damp, lerp, smoothstep, TAU, v3, wrapAngle, type Vec3 } from './math'

export type Assist = 'veel' | 'normaal' | 'uit'

export interface FlightInput {
  /** -1 left … 1 right */
  steer: number
  /** -1 dive … 1 climb */
  climb: number
  boost: boolean
  brake: boolean
  /** Edge-triggered: barrel roll or loop. */
  trick: boolean
  /** Held: lightning bolts at the locked target. */
  fire: boolean
  /** Edge-triggered: super power. */
  super: boolean
}

export const idleInput = (): FlightInput => ({
  steer: 0, climb: 0, boost: false, brake: false, trick: false, fire: false, super: false,
})

export interface HeroAbilities {
  /** Breakfast: Turbolaarzen. */
  boots: boolean
  /** Lunch: Bliksemschild. */
  shield: boolean
  /** Dinner: Magneethandschoen. */
  magnet: boolean
  /** Snack: extra hartje. */
  extraHeart: boolean
  /** Superdrankjes this week, at least 1. */
  superCharges: number
}

export type HeroEvent =
  | { type: 'bonk'; power: number; shielded: boolean }
  | { type: 'near'; chain: number }
  | { type: 'trick'; name: 'schroef' | 'looping' }
  | { type: 'boost'; on: boolean }
  | { type: 'edge' }
  | { type: 'empty' }

export const SPEED = { cruise: 46, boost: 92, brake: 13 }
export const MAX_PITCH = 1.12
const RADIUS = 1.7

/** Point the assist gently steers towards (next ring, target…). */
export interface Magnet {
  p: Vec3
  strength: number
}

/** Arcade flight model: let go of the stick and the hero levels out. */
export class HeroSim {
  pos: Vec3
  yaw: number
  pitch = 0
  /** Visual bank, radians; positive leans right. */
  bank = 0
  speed = SPEED.cruise * 0.6
  velocity: Vec3 = v3()
  energy = 100
  boosting = false
  braking = false
  /** 0..1 progress of the running trick. */
  trickT = 0
  trick: 'schroef' | 'looping' | null = null
  trickDir = 1
  stun = 0
  shield: number
  invulnerable = 0
  /** Metres above ground or water. */
  altitude = 100
  overWater = false
  /** Skimming low and fast (spray, dust, energy). */
  skim = 0
  nearChain = 0
  /** Extra velocity from gusts and knock-back. */
  push: Vec3 = v3()
  /** Smoothed controls, reused by camera and model. */
  steer = 0
  climb = 0
  /** Distance to the closest wall, for wind sounds and camera shake. */
  wall = Infinity
  events: HeroEvent[] = []

  private exhausted = false
  private nearArmed = 0
  private nearCooldown = 0
  private nearTimer = 0
  private edgeTimer = 0

  constructor(pos: Vec3, yaw: number, readonly abilities: HeroAbilities, public assist: Assist) {
    this.pos = { ...pos }
    this.yaw = yaw
    this.shield = abilities.shield ? 1 : 0
  }

  get forward(): Vec3 {
    const c = Math.cos(this.pitch)
    return v3(Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c)
  }

  addEnergy(v: number): void {
    this.energy = clamp(this.energy + v, 0, 100)
  }

  /** After the finish: glide to a hover instead of flying off into the distance. */
  settle(dt: number, world: WorldLayout): void {
    this.trick = null
    this.stun = 0
    this.boosting = this.braking = false
    this.steer = this.climb = 0
    const k = Math.exp(-2.4 * dt)
    // rise above the tree tops, so the finish shot has a clear view
    const lift = clamp(34 - this.altitude, 0, 10) * 1.8
    this.velocity = v3(this.velocity.x * k, this.velocity.y * k + (lift + (this.speed > 6 ? 5 : 0)) * dt, this.velocity.z * k)
    this.pos = v3(this.pos.x + this.velocity.x * dt, this.pos.y + this.velocity.y * dt, this.pos.z + this.velocity.z * dt)
    const c = nearestSolid(world, this.pos.x, this.pos.y, this.pos.z, 6)
    if (c.distance < 2.4) {
      const push = 2.4 - c.distance
      this.pos = v3(this.pos.x + c.nx * push, this.pos.y + c.ny * push, this.pos.z + c.nz * push)
    }
    this.pos.y = Math.max(this.pos.y, Math.max(0, terrainHeight(this.pos.x, this.pos.z)) + 3)
    this.speed = Math.hypot(this.velocity.x, this.velocity.y, this.velocity.z)
    this.pitch = damp(this.pitch, 0, 4, dt)
    this.bank = damp(this.bank, 0, 4, dt)
  }

  step(dt: number, input: FlightInput, world: WorldLayout, magnet: Magnet | null): void {
    const { pos } = this
    let steer = clamp(input.steer, -1, 1)
    let climb = clamp(input.climb, -1, 1)
    this.stun = Math.max(0, this.stun - dt)
    this.invulnerable = Math.max(0, this.invulnerable - dt)
    this.nearCooldown = Math.max(0, this.nearCooldown - dt)
    if (this.nearTimer > 0) {
      this.nearTimer -= dt
      if (this.nearTimer <= 0) this.nearChain = 0
    }
    if (this.stun > 0) {
      steer *= 0.35
      climb *= 0.35
    }

    // --- tricks -----------------------------------------------------------------
    if (input.trick && !this.trick && this.stun <= 0) {
      this.trick = Math.abs(input.steer) < 0.3 && input.climb > -0.25 ? 'looping' : 'schroef'
      this.trickDir = input.steer < 0 ? -1 : 1
      this.trickT = 0
      this.invulnerable = Math.max(this.invulnerable, 0.55)
      this.events.push({ type: 'trick', name: this.trick })
    }
    if (this.trick) {
      this.trickT += dt / (this.trick === 'schroef' ? 0.62 : 1.05)
      if (this.trickT >= 1) {
        this.trick = null
        this.trickT = 0
        this.addEnergy(6)
      }
    }
    const looping = this.trick === 'looping'

    // --- boost and speed --------------------------------------------------------
    const wantBoost = input.boost && this.stun <= 0 && !this.exhausted && this.energy > 0
    if (wantBoost !== this.boosting) this.events.push({ type: 'boost', on: wantBoost })
    this.boosting = wantBoost
    this.braking = input.brake && !wantBoost
    if (this.boosting) {
      this.energy -= (this.abilities.boots ? 12.5 : 16) * dt
      if (this.energy <= 0) {
        this.energy = 0
        this.exhausted = true
        this.events.push({ type: 'empty' })
      }
    } else {
      this.addEnergy((this.abilities.boots ? 10 : 7) * dt)
      if (this.energy > 14 || !input.boost) this.exhausted = false
    }

    let target = this.boosting ? SPEED.boost : this.braking ? SPEED.brake : SPEED.cruise
    target += -Math.sin(this.pitch) * (this.pitch < 0 ? 30 : 13)
    if (this.stun > 0) target = 16
    const rate = this.speed < target ? (this.boosting ? 2.6 : 1.5) : this.braking ? 2.4 : 0.9
    this.speed = damp(this.speed, target, rate, dt)

    // --- assistance ---------------------------------------------------------------
    const f0 = this.forward
    const help = this.assist === 'veel' ? 1 : this.assist === 'normaal' ? 0.45 : 0
    if (magnet && help > 0 && !looping) {
      const dx = magnet.p.x - pos.x
      const dy = magnet.p.y - pos.y
      const dz = magnet.p.z - pos.z
      const flat = Math.hypot(dx, dz)
      const dist = Math.hypot(flat, dy)
      const off = wrapAngle(Math.atan2(dx, dz) - this.yaw)
      if (dist > 8 && dist < 260 && Math.abs(off) < 0.95) {
        const pull = help * magnet.strength * smoothstep(260, 90, dist)
        // free hands get the most help; a firm stick always wins
        steer += clamp(-off * 2.4, -1, 1) * pull * (1 - 0.75 * Math.abs(input.steer))
        const wanted = Math.atan2(dy, flat)
        climb += clamp((wanted - this.pitch) * 1.7, -1, 1) * pull * (1 - 0.75 * Math.abs(input.climb))
      }
    }
    if (help > 0) {
      const reach = 24 + this.speed * 0.35
      for (const ahead of [0.45, 0.95]) {
        const px = pos.x + f0.x * this.speed * ahead
        const py = pos.y + f0.y * this.speed * ahead
        const pz = pos.z + f0.z * this.speed * ahead
        const c = nearestSolid(world, px, py, pz, reach)
        const margin = this.assist === 'veel' ? 8 : 5
        if (c.distance < margin) {
          const urgency = clamp01((margin - c.distance) / margin) * help * (ahead < 0.6 ? 1 : 0.6)
          const lateral = c.nx * -Math.cos(this.yaw) + c.nz * Math.sin(this.yaw)
          steer += clamp(lateral * 1.8, -1, 1) * urgency
          if (c.top - pos.y < 22) climb += urgency * 0.9
          else if (Math.abs(lateral) < 0.3) steer += urgency * (steer >= 0 ? 0.8 : -0.8)
        }
      }
    }
    steer = clamp(steer, -1, 1)
    climb = clamp(climb, -1, 1)

    // --- the edge of the world ----------------------------------------------------
    const fromCentre = Math.hypot(pos.x, pos.z)
    this.edgeTimer = Math.max(0, this.edgeTimer - dt)
    if (fromCentre > WORLD_RADIUS - 220) {
      const home = wrapAngle(Math.atan2(-pos.x, -pos.z) - this.yaw)
      const k = smoothstep(WORLD_RADIUS - 220, WORLD_RADIUS, fromCentre)
      if (Math.abs(home) > 0.6) steer = lerp(steer, home > 0 ? -1 : 1, k)
      if (k > 0.3 && this.edgeTimer <= 0) {
        this.edgeTimer = 8
        this.events.push({ type: 'edge' })
      }
    }

    // --- attitude -------------------------------------------------------------------
    this.steer = damp(this.steer, steer, 9, dt)
    this.climb = damp(this.climb, climb, 8, dt)
    const agility = this.braking ? 2.2 : lerp(1.72, 1.24, clamp01((this.speed - SPEED.cruise) / 46))
    this.yaw = wrapAngle(this.yaw - this.steer * agility * dt)
    if (looping) {
      this.pitch += (TAU / 1.05) * dt
    } else {
      this.pitch = wrapAngle(this.pitch)
      this.pitch = damp(this.pitch, this.climb * MAX_PITCH, 3.4, dt)
    }
    this.bank = damp(this.bank, this.steer * (this.braking ? 0.45 : 1.02), 6, dt)

    // --- ground effect: flare before touching down ------------------------------------
    const floor = this.floorAt(pos.x, pos.z)
    const lookX = pos.x + f0.x * this.speed * 0.55
    const lookZ = pos.z + f0.z * this.speed * 0.55
    const floorAhead = Math.max(floor, this.floorAt(lookX, lookZ))
    this.altitude = pos.y - floor
    this.overWater = coastDistance(pos.x, pos.z) < 0 || inlandWater(pos.x, pos.z) < 0
    if (!looping) {
      const clearance = pos.y + Math.min(0, Math.sin(this.pitch) * this.speed * 0.5) - floorAhead
      if (clearance < 5.5) {
        const lift = clamp01((5.5 - clearance) / 7)
        this.pitch = Math.max(this.pitch, lerp(this.pitch, 0.1 + lift * 0.75, clamp01(lift * 1.6) * (1 - Math.exp(-11 * dt)) * 2))
      }
      if (pos.y > CEILING - 50) this.pitch = Math.min(this.pitch, lerp(MAX_PITCH, 0, smoothstep(CEILING - 50, CEILING - 6, pos.y)))
    }
    this.skim = damp(this.skim, this.altitude < 9 && this.speed > 34 ? 1 : 0, 5, dt)
    if (this.skim > 0.5) this.addEnergy(6 * dt)

    // --- move ---------------------------------------------------------------------------
    const f = this.forward
    this.push.x = damp(this.push.x, 0, 2.2, dt)
    this.push.y = damp(this.push.y, 0, 2.2, dt)
    this.push.z = damp(this.push.z, 0, 2.2, dt)
    this.velocity = v3(f.x * this.speed + this.push.x, f.y * this.speed + this.push.y, f.z * this.speed + this.push.z)
    pos.x += this.velocity.x * dt
    pos.y += this.velocity.y * dt
    pos.z += this.velocity.z * dt

    this.collide(dt, world)

    const minimum = this.floorAt(pos.x, pos.z) + 1.5
    if (pos.y < minimum) {
      pos.y = minimum
      if (!looping && this.pitch < 0.04) this.pitch = damp(this.pitch, 0.06, 14, dt)
    }
    if (pos.y > CEILING) pos.y = CEILING
  }

  private floorAt(x: number, z: number): number {
    return Math.max(0, terrainHeight(x, z))
  }

  private collide(dt: number, world: WorldLayout): void {
    const { pos } = this
    const c = nearestSolid(world, pos.x, pos.y, pos.z, 26)
    this.wall = c.distance
    if (c.distance < RADIUS) {
      const push = RADIUS - c.distance
      pos.x += c.nx * push
      pos.y += c.ny * push
      pos.z += c.nz * push
      const f = this.forward
      const into = -(f.x * c.nx + f.y * c.ny + f.z * c.nz)
      this.nearArmed = 0
      if (into > 0) {
        const impact = into * this.speed
        // slide along the wall instead of sticking to it
        const k = into * 1.22
        const nx = f.x + c.nx * k
        const ny = f.y + c.ny * k
        const nz = f.z + c.nz * k
        const len = Math.hypot(nx, ny, nz)
        if (len > 0.05) {
          this.yaw = Math.atan2(nx / len, nz / len)
          this.pitch = clamp(Math.asin(clamp(ny / len, -1, 1)), -MAX_PITCH, MAX_PITCH)
        } else {
          this.yaw = Math.atan2(c.nx, c.nz)
        }
        if (this.trick === 'looping') this.trick = null
        if (impact > 17 && this.stun <= 0 && this.invulnerable <= 0) {
          const shielded = this.shield > 0
          if (shielded) {
            this.shield -= 1
            this.speed *= 0.85
            this.invulnerable = 1.4
          } else {
            this.stun = 0.55
            this.speed *= 0.38
            this.invulnerable = 1.2
          }
          this.push = v3(c.nx * 16, c.ny * 16 + 3, c.nz * 16)
          this.events.push({ type: 'bonk', power: clamp01(impact / 80), shielded })
        } else {
          this.speed *= Math.pow(0.55, dt * (1 + into * 3))
        }
      }
      return
    }
    // daring fly-by: pays out once you are past the obstacle
    if (c.distance < 5.2 && this.speed > 40 && this.stun <= 0) {
      this.nearArmed = Math.min(this.nearArmed + dt, 0.5)
    } else if (this.nearArmed > 0.06 && c.distance > 6) {
      if (this.nearCooldown <= 0) {
        this.nearChain += 1
        this.nearTimer = 6
        this.nearCooldown = 0.7
        this.addEnergy(9)
        this.events.push({ type: 'near', chain: this.nearChain })
      }
      this.nearArmed = 0
    } else if (c.distance > 8) this.nearArmed = 0
  }
}
