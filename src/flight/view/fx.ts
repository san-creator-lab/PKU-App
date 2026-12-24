import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'
import { clamp01, TAU, type Vec3 } from '../sim/math'
import { paint } from './paint'

interface Bit {
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  life: number; max: number
  size: number; grow: number
  drag: number; gravity: number
  spin: number
  color: number
  active: boolean
}

const m = new Matrix4()
const q = new Quaternion()
const axis = new Vector3(0.4, 1, 0.3).normalize()
const color = new Color()

/** Fixed pool of chunky comic bits: sparks, puffs, confetti, droplets. */
class Bits {
  readonly mesh: InstancedMesh
  private bits: Bit[]
  private cursor = 0

  constructor(count: number, detail: number, glow: number, scale: [number, number, number], private geometry = new IcosahedronGeometry(1, detail)) {
    geometry.scale(...scale)
    this.mesh = new InstancedMesh(geometry, paint({ glow }), count)
    this.mesh.frustumCulled = false
    this.bits = Array.from({ length: count }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0, grow: 0, drag: 1, gravity: 0, spin: 0, color: 0, active: false }))
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, m.makeScale(0, 0, 0))
      this.mesh.setColorAt(i, color.setHex(0xffffff))
    }
  }

  emit(p: Vec3, v: Vec3, life: number, size: number, hex: number, o: Partial<Pick<Bit, 'grow' | 'drag' | 'gravity' | 'spin'>> = {}): void {
    const b = this.bits[this.cursor]
    this.mesh.setColorAt(this.cursor, color.setHex(hex))
    this.mesh.instanceColor!.needsUpdate = true
    this.cursor = (this.cursor + 1) % this.bits.length
    Object.assign(b, { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, life, max: life, size, grow: 0, drag: 1.5, gravity: 0, spin: 6, active: true }, o)
  }

  update(dt: number, camera: Vector3): void {
    this.bits.forEach((b, i) => {
      if (!b.active) return
      b.life -= dt
      if (b.life <= 0) {
        b.active = false
        this.mesh.setMatrixAt(i, m.makeScale(0, 0, 0))
        return
      }
      const k = Math.exp(-b.drag * dt)
      b.vx *= k
      b.vy = b.vy * k - b.gravity * dt
      b.vz *= k
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.z += b.vz * dt
      const f = b.life / b.max
      // bits that sweep past the lens would cover the whole screen
      const near = clamp01((Math.hypot(b.x - camera.x, b.y - camera.y, b.z - camera.z) - 3) / 9)
      const s = (b.size + b.grow * (1 - f)) * Math.min(1, f * 2.4) * near
      q.setFromAxisAngle(axis, b.life * b.spin + i)
      m.compose(new Vector3(b.x, b.y, b.z), q, new Vector3(s, s, s))
      this.mesh.setMatrixAt(i, m)
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }

  dispose(): void {
    this.geometry.dispose()
    ;(this.mesh.material as ShaderMaterial).dispose()
    this.mesh.dispose()
  }
}

interface Word {
  sprite: Sprite
  t: number
  life: number
  size: number
  vy: number
}

const WORD_STYLE: Record<string, [string, string]> = {
  geel: ['#FFD60A', '#D92B2A'],
  rood: ['#D92B2A', '#FFFFFF'],
  blauw: ['#00A8E8', '#FFFFFF'],
  paars: ['#6938CF', '#FFD60A'],
  wit: ['#FFF8DC', '#D92B2A'],
}

export class Fx {
  readonly group = new Group()
  private sparks: Bits
  private puffs: Bits
  private confetti: Bits
  private drops: Bits
  private words: Word[] = []
  private wordCache = new Map<string, CanvasTexture>()
  private rings: Array<{ mesh: Mesh; t: number; life: number; size: number }> = []
  private ringGeometry = new RingGeometry(0.82, 1, 48)
  private trails: Trail[] = []

  constructor(quality: number) {
    const n = quality > 1 ? 1 : 0.6
    this.sparks = new Bits(Math.round(260 * n), 0, 0.3, [0.5, 1.5, 0.5])
    this.puffs = new Bits(Math.round(150 * n), 1, 0.12, [1, 1, 1])
    this.confetti = new Bits(Math.round(260 * n), 0, 0.35, [1, 0.16, 0.7])
    this.drops = new Bits(Math.round(140 * n), 0, 0.2, [0.7, 1.2, 0.7])
    this.group.add(this.sparks.mesh, this.puffs.mesh, this.confetti.mesh, this.drops.mesh)
  }

  addTrail(hex: number, width: number, length = 34): Trail {
    const t = new Trail(hex, width, length)
    this.trails.push(t)
    this.group.add(t.mesh)
    return t
  }

  spray(p: Vec3, base: Vec3, amount: number): void {
    for (let i = 0; i < amount; i++) {
      this.drops.emit(
        { x: p.x + (Math.random() - 0.5) * 3, y: p.y, z: p.z + (Math.random() - 0.5) * 3 },
        { x: base.x * 0.25 + (Math.random() - 0.5) * 16, y: 6 + Math.random() * 12, z: base.z * 0.25 + (Math.random() - 0.5) * 16 },
        0.55 + Math.random() * 0.3, 0.34 + Math.random() * 0.34, Math.random() < 0.5 ? 0xffffff : 0xa8ecff, { gravity: 26, drag: 0.6 },
      )
    }
  }

  spark(p: Vec3, base: Vec3, hex = 0xffe45c, count = 7, power = 16): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU
      const e = Math.random() * 2 - 1
      const c = Math.sqrt(1 - e * e)
      const s = power * (0.5 + Math.random())
      this.sparks.emit(p, { x: base.x + Math.cos(a) * c * s, y: base.y + e * s, z: base.z + Math.sin(a) * c * s }, 0.3 + Math.random() * 0.3, 0.32 + Math.random() * 0.3, hex, { drag: 2.4 })
    }
  }

  puff(p: Vec3, base: Vec3, hex: number, count: number, size: number, power = 8): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU
      const s = power * (0.4 + Math.random())
      this.puffs.emit(
        { x: p.x + (Math.random() - 0.5) * size, y: p.y + (Math.random() - 0.5) * size, z: p.z + (Math.random() - 0.5) * size },
        { x: base.x + Math.cos(a) * s, y: base.y + (Math.random() - 0.3) * s, z: base.z + Math.sin(a) * s },
        0.45 + Math.random() * 0.45, size * 0.45, hex, { grow: size * 0.9, drag: 3, spin: 1 },
      )
    }
  }

  explode(p: Vec3, size: number, hot = 0xffd60a): void {
    this.puff(p, { x: 0, y: 4, z: 0 }, 0xffffff, 8, size, size * 5)
    this.puff(p, { x: 0, y: 4, z: 0 }, 0xff9f1c, 7, size * 0.8, size * 4)
    this.puff(p, { x: 0, y: 6, z: 0 }, 0x4a4f72, 6, size * 0.9, size * 3)
    this.spark(p, { x: 0, y: 6, z: 0 }, hot, 22, size * 12)
    this.shock(p, size * 5, 0.5, hot)
  }

  burst(p: Vec3, count: number, power = 26): void {
    const colors = [0xffd60a, 0xd92b2a, 0x00a8e8, 0x2ecc71, 0x8b5cf6, 0xffffff]
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU
      const e = Math.random()
      const s = power * (0.35 + Math.random() * 0.8)
      this.confetti.emit(p, { x: Math.cos(a) * s * (1 - e * 0.5), y: e * s * 1.1 + 4, z: Math.sin(a) * s * (1 - e * 0.5) }, 1.4 + Math.random() * 1.3, 0.5 + Math.random() * 0.45, colors[i % colors.length], { gravity: 9, drag: 1.5, spin: 9 })
    }
  }

  /** Firework: a sphere of sparks in one bright colour. */
  firework(p: Vec3, hex: number, power = 46): void {
    for (let i = 0; i < 34; i++) {
      const a = i * 2.399
      const y = 1 - (i / 33) * 2
      const c = Math.sqrt(1 - y * y)
      this.sparks.emit(p, { x: Math.cos(a) * c * power, y: y * power, z: Math.sin(a) * c * power }, 1.1 + Math.random() * 0.4, 1.3, i % 5 ? hex : 0xffffff, { drag: 1.7, gravity: 8 })
    }
    this.shock(p, power * 0.45, 0.4, hex)
  }

  shock(p: Vec3, size: number, life: number, hex: number): void {
    let slot = this.rings.find((r) => r.t >= r.life)
    if (!slot) {
      if (this.rings.length > 14) slot = this.rings[0]
      else {
        const mesh = new Mesh(this.ringGeometry, new ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          uniforms: { uTint: { value: new Color() }, uFade: { value: 1 } },
          vertexShader: 'varying float vR; void main(){ vR = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
          fragmentShader: 'varying float vR; uniform vec3 uTint; uniform float uFade; void main(){ float ink = step(vR, .85) + step(.975, vR); gl_FragColor = vec4(mix(uTint, vec3(.08), ink), uFade); }',
        }))
        this.group.add(mesh)
        slot = { mesh, t: 0, life, size }
        this.rings.push(slot)
      }
    }
    slot.t = 0
    slot.life = life
    slot.size = size
    slot.mesh.position.set(p.x, p.y, p.z)
    ;(slot.mesh.material as ShaderMaterial).uniforms.uTint.value.setHex(hex)
    slot.mesh.visible = true
  }

  private wordTexture(text: string, style: string): CanvasTexture {
    const key = `${style}:${text}`
    const cached = this.wordCache.get(key)
    if (cached) return cached
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 320
    const ctx = canvas.getContext('2d')!
    const [bg, fg] = WORD_STYLE[style] ?? WORD_STYLE.geel
    ctx.translate(256, 160)
    // jagged comic burst
    const spikes = 15
    const shape = (grow: number): void => {
      ctx.beginPath()
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i / (spikes * 2)) * TAU
        const wob = 0.86 + 0.14 * Math.sin(i * 2.7)
        const r = (i % 2 ? 0.7 : 1) * wob
        ctx.lineTo(Math.cos(a) * (236 + grow) * r, Math.sin(a) * (146 + grow) * r)
      }
      ctx.closePath()
    }
    shape(12)
    ctx.fillStyle = '#141414'
    ctx.fill()
    shape(0)
    ctx.fillStyle = bg
    ctx.fill()
    ctx.rotate(-0.1)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    let size = 128
    ctx.font = `italic 900 ${size}px "Barlow Condensed", Nunito, sans-serif`
    const width = ctx.measureText(text).width
    if (width > 350) size = Math.floor((size * 350) / width)
    ctx.font = `italic 900 ${size}px "Barlow Condensed", Nunito, sans-serif`
    ctx.lineJoin = 'round'
    ctx.lineWidth = 20
    ctx.strokeStyle = '#141414'
    ctx.strokeText(text, 0, 6)
    ctx.fillStyle = fg
    ctx.fillText(text, 0, 6)
    const texture = new CanvasTexture(canvas)
    this.wordCache.set(key, texture)
    return texture
  }

  /** A comic sound word, hanging in the world where it happened. */
  word(text: string, p: Vec3, size: number, style: keyof typeof WORD_STYLE | string = 'geel', life = 0.85): void {
    if (this.words.length > 9) {
      const old = this.words.shift()!
      old.sprite.removeFromParent()
      old.sprite.material.dispose()
    }
    const sprite = new Sprite(new SpriteMaterial({ map: this.wordTexture(text, style), depthTest: false, transparent: true, toneMapped: false }))
    sprite.position.set(p.x, p.y, p.z)
    sprite.renderOrder = 50
    sprite.material.rotation = (Math.random() - 0.5) * 0.3
    this.group.add(sprite)
    this.words.push({ sprite, t: 0, life, size, vy: 3 })
  }

  update(dt: number, camera: PerspectiveCamera, drift: Vec3): void {
    this.sparks.update(dt, camera.position)
    this.puffs.update(dt, camera.position)
    this.confetti.update(dt, camera.position)
    this.drops.update(dt, camera.position)
    for (const r of this.rings) {
      if (r.t >= r.life) {
        r.mesh.visible = false
        continue
      }
      r.t += dt
      const f = clamp01(r.t / r.life)
      const s = r.size * (1 - (1 - f) ** 3)
      r.mesh.scale.setScalar(Math.max(0.01, s))
      r.mesh.quaternion.copy(camera.quaternion)
      ;(r.mesh.material as ShaderMaterial).uniforms.uFade.value = 1 - f * f
    }
    this.words = this.words.filter((w) => {
      w.t += dt
      if (w.t >= w.life) {
        w.sprite.removeFromParent()
        w.sprite.material.dispose()
        return false
      }
      const f = w.t / w.life
      // overshoot in, hold, snap out
      const pop = f < 0.16 ? (f / 0.16) * 1.22 : f < 0.26 ? 1.22 - ((f - 0.16) / 0.1) * 0.22 : f > 0.8 ? 1 - (f - 0.8) / 0.2 : 1
      const d = camera.position.distanceTo(w.sprite.position)
      const s = w.size * pop * Math.max(1, d / 34)
      w.sprite.scale.set(s, s * 0.625, 1)
      w.sprite.position.x += drift.x * dt * 0.82
      w.sprite.position.y += (drift.y * 0.82 + w.vy) * dt
      w.sprite.position.z += drift.z * dt * 0.82
      return true
    })
  }

  clear(): void {
    for (const w of this.words) {
      w.sprite.removeFromParent()
      w.sprite.material.dispose()
    }
    this.words = []
    this.trails.forEach((t) => t.reset())
  }

  dispose(): void {
    this.clear()
    ;[this.sparks, this.puffs, this.confetti, this.drops].forEach((b) => b.dispose())
    this.wordCache.forEach((t) => t.dispose())
    this.rings.forEach((r) => (r.mesh.material as ShaderMaterial).dispose())
    this.ringGeometry.dispose()
    this.trails.forEach((t) => t.dispose())
  }
}

/** Camera-facing ribbon behind fast things. */
export class Trail {
  readonly mesh: Mesh
  private points: Float32Array
  private count = 0
  private alpha: Float32Array
  /** 0..1 target strength. */
  power = 0
  private shown = 0

  constructor(hex: number, private width: number, private length: number) {
    this.points = new Float32Array(length * 3)
    this.alpha = new Float32Array(length)
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(length * 6), 3))
    const uv = new Float32Array(length * 4)
    const index: number[] = []
    for (let i = 0; i < length; i++) {
      uv.set([i / (length - 1), 0, i / (length - 1), 1], i * 4)
      if (i < length - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
    }
    g.setAttribute('uv', new BufferAttribute(uv, 2))
    g.setAttribute('power', new BufferAttribute(new Float32Array(length * 2), 1))
    g.setIndex(index)
    this.mesh = new Mesh(g, new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { uTint: { value: new Color(hex) } },
      vertexShader: 'attribute float power; varying vec2 vUv; varying float vP; varying float vZ; void main(){ vUv = uv; vP = power; vec4 mv = modelViewMatrix * vec4(position,1.); vZ = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec2 vUv; varying float vP; varying float vZ; uniform vec3 uTint; void main(){ float e = 1. - abs(vUv.y - .5) * 2.; float a = step(.12, e) * (1. - vUv.x) * vP * smoothstep(2.5, 9., vZ) * .72; gl_FragColor = vec4(mix(uTint, vec3(1., .97, .82), step(.7, e) * .75), a); }',
    }))
    this.mesh.frustumCulled = false
  }

  setColor(hex: number): void {
    ;(this.mesh.material as ShaderMaterial).uniforms.uTint.value.setHex(hex)
  }

  reset(): void {
    this.count = 0
    this.shown = 0
  }

  push(p: Vec3, camera: Vector3, dt: number): void {
    this.shown += (this.power - this.shown) * (1 - Math.exp(-8 * dt))
    const { points, length } = this
    if (this.count === 0) {
      for (let i = 0; i < length; i++) points.set([p.x, p.y, p.z], i * 3)
      this.count = 1
    }
    points.copyWithin(3, 0, (length - 1) * 3)
    points.set([p.x, p.y, p.z], 0)
    this.alpha.copyWithin(1, 0, length - 1)
    this.alpha[0] = this.shown
    const pos = this.mesh.geometry.getAttribute('position') as BufferAttribute
    const pow = this.mesh.geometry.getAttribute('power') as BufferAttribute
    for (let i = 0; i < length; i++) {
      const o = i * 3
      const n = Math.min(length - 1, i + 1) * 3
      const v = Math.max(0, i - 1) * 3
      const dx = points[v] - points[n]
      const dy = points[v + 1] - points[n + 1]
      const dz = points[v + 2] - points[n + 2]
      const cx = camera.x - points[o]
      const cy = camera.y - points[o + 1]
      const cz = camera.z - points[o + 2]
      let sx = dy * cz - dz * cy
      let sy = dz * cx - dx * cz
      let sz = dx * cy - dy * cx
      const l = Math.hypot(sx, sy, sz) || 1
      const w = (this.width * (1 - (i / length) * 0.7)) / l
      sx *= w; sy *= w; sz *= w
      pos.setXYZ(i * 2, points[o] + sx, points[o + 1] + sy, points[o + 2] + sz)
      pos.setXYZ(i * 2 + 1, points[o] - sx, points[o + 1] - sy, points[o + 2] - sz)
      pow.setX(i * 2, this.alpha[i])
      pow.setX(i * 2 + 1, this.alpha[i])
    }
    pos.needsUpdate = true
    pow.needsUpdate = true
    this.mesh.visible = this.shown > 0.02 || this.alpha[length - 1] > 0.02
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    ;(this.mesh.material as ShaderMaterial).dispose()
  }
}
