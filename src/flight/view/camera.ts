import { PerspectiveCamera, Vector3 } from 'three'
import type { HeroSim } from '../sim/hero'
import { nearestSolid, terrainHeight, type WorldLayout } from '../sim/layout'
import { clamp, clamp01, damp, lerp, smoothstep, wrapAngle, type Vec3 } from '../sim/math'

export type CameraMode = 'chase' | 'orbit' | 'fixed'

/** Follow camera with a heartbeat: lags, leans, widens and shakes. */
export class ChaseCamera {
  private pos = new Vector3()
  private aim = new Vector3()
  private yaw = 0
  private pitch = 0
  private roll = 0
  private fov = 62
  private trauma = 0
  private kick = 0
  private ready = false
  /** Settings: reduced motion switches off shake, roll and FOV punch. */
  calm = false
  /** Extra distance, e.g. boss fights. */
  distance = 9.4

  constructor(private camera: PerspectiveCamera) {}

  shake(power: number): void {
    if (!this.calm) this.trauma = clamp01(this.trauma + power)
  }

  punch(power: number): void {
    if (!this.calm) this.kick = Math.max(this.kick, power)
  }

  snap(hero: HeroSim): void {
    this.ready = false
    this.yaw = hero.yaw
    this.pitch = 0
    this.trauma = 0
  }

  /** Blend cleanly out of a cut-scene. */
  adopt(): void {
    this.pos.copy(this.camera.position)
    this.aim.copy(new Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).multiplyScalar(20).add(this.camera.position))
    this.ready = true
  }

  follow(dt: number, hero: HeroSim, p: Vec3, world: WorldLayout, focus: Vec3 | null, time: number): void {
    const speedF = clamp01((hero.speed - 40) / 55)
    // loops: the camera holds still while the hero draws a circle
    const heading = hero.trick === 'looping' ? this.yaw : hero.yaw
    const pitch = hero.trick === 'looping' ? 0 : hero.pitch
    this.yaw = this.yaw + wrapAngle(heading - this.yaw) * (1 - Math.exp(-(hero.braking ? 4.2 : 5.4) * dt))
    this.pitch = damp(this.pitch, pitch * 0.72, 4.6, dt)

    // look slightly into the turn, and towards the boss during a fight
    let lookYaw = this.yaw - hero.steer * 0.12
    if (focus) {
      const off = wrapAngle(Math.atan2(focus.x - p.x, focus.z - p.z) - this.yaw)
      if (Math.abs(off) < 1.2) lookYaw += off * 0.16
    }
    const c = Math.cos(this.pitch)
    const fx = Math.sin(lookYaw) * c
    const fy = Math.sin(this.pitch)
    const fz = Math.cos(lookYaw) * c
    const portrait = smoothstep(1.05, 0.55, this.camera.aspect)
    // step back when something huge fills the view
    const big = focus ? smoothstep(75, 16, Math.hypot(focus.x - p.x, focus.y - p.y, focus.z - p.z)) : 0
    const dist = this.distance * lerp(1, 1.16, speedF) * lerp(1, 1.24, portrait) * (1 + big * 0.75)
    const up = 2.7 + portrait * 0.9 - speedF * 0.5 + big * 3
    const target = new Vector3(p.x - fx * dist, p.y - fy * dist + up, p.z - fz * dist)

    const contact = nearestSolid(world, target.x, target.y, target.z, 6)
    if (contact.distance < 1.6) {
      const push = 1.6 - contact.distance
      target.x += contact.nx * push
      target.y += contact.ny * push
      target.z += contact.nz * push
    }
    const floor = Math.max(0, terrainHeight(target.x, target.z)) + 1.1
    if (target.y < floor) target.y = floor

    const look = new Vector3(p.x + fx * 17, p.y + fy * 17 + 1.5, p.z + fz * 17)
    if (!this.ready) {
      this.pos.copy(target)
      this.aim.copy(look)
      this.ready = true
    }
    // travel with the hero, then ease the rest: no rubber band at high speed
    const vx = hero.velocity.x * dt
    const vy = hero.velocity.y * dt
    const vz = hero.velocity.z * dt
    this.pos.x = damp(this.pos.x + vx * 0.93, target.x, 9, dt)
    this.pos.y = damp(this.pos.y + vy * 0.9, target.y, 8, dt)
    this.pos.z = damp(this.pos.z + vz * 0.93, target.z, 9, dt)
    this.aim.x = damp(this.aim.x + vx, look.x, 13, dt)
    this.aim.y = damp(this.aim.y + vy, look.y, 11, dt)
    this.aim.z = damp(this.aim.z + vz, look.z, 13, dt)

    this.kick = damp(this.kick, 0, 4.5, dt)
    const wide = this.calm ? 68 : lerp(62, 86, speedF * speedF * (3 - 2 * speedF)) + this.kick * 13
    this.fov = damp(this.fov, wide + portrait * 7, 5, dt)
    this.roll = damp(this.roll, this.calm ? 0 : -hero.bank * 0.2, 5, dt)
    this.apply(dt, time)
  }

  private apply(dt: number, time: number): void {
    const { camera } = this
    camera.position.copy(this.pos)
    camera.up.set(0, 1, 0)
    camera.lookAt(this.aim)
    this.trauma = Math.max(0, this.trauma - dt * 1.7)
    const s = this.trauma * this.trauma
    camera.rotateZ(this.roll + Math.sin(time * 47) * 0.045 * s)
    camera.rotateX(Math.sin(time * 61 + 1) * 0.03 * s)
    camera.rotateY(Math.sin(time * 53 + 2) * 0.03 * s)
    if (Math.abs(camera.fov - this.fov) > 0.01) {
      camera.fov = this.fov
      camera.updateProjectionMatrix()
    }
  }

  /** Cinematic shot around a point; `t` drives the angle. */
  orbit(p: Vec3, angle: number, radius: number, height: number, lookUp: number, fov: number, dt: number, ease = 4): void {
    const x = p.x + Math.sin(angle) * radius
    const z = p.z + Math.cos(angle) * radius
    if (!this.ready) {
      this.pos.set(x, p.y + height, z)
      this.aim.set(p.x, p.y + lookUp, p.z)
      this.ready = true
    }
    this.pos.set(damp(this.pos.x, x, ease, dt), damp(this.pos.y, p.y + height, ease, dt), damp(this.pos.z, z, ease, dt))
    this.aim.set(damp(this.aim.x, p.x, ease * 1.6, dt), damp(this.aim.y, p.y + lookUp, ease * 1.6, dt), damp(this.aim.z, p.z, ease * 1.6, dt))
    this.fov = damp(this.fov, fov + clamp((1 - this.camera.aspect) * 22, 0, 16), ease, dt)
    this.roll = damp(this.roll, 0, 5, dt)
    this.apply(dt, 0)
  }
}
