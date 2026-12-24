import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three'

const m = new Matrix4()
const q = new Quaternion()
const e = new Euler()
const v = new Vector3()
const c = new Color()

export interface Placement {
  at?: [number, number, number]
  rot?: [number, number, number]
  scale?: number | [number, number, number]
}

/**
 * Collects primitives into one mesh with baked paint, so a complete landmark
 * costs a single draw call.
 */
export class Sculpt {
  private pos: number[] = []
  private nor: number[] = []
  private col: number[] = []
  private glow: number[] = []
  private uvs: number[] = []

  add(geometry: BufferGeometry, color: number, placement: Placement = {}, glow = 0): this {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    const p = g.getAttribute('position')
    const n = g.getAttribute('normal')
    const u = g.getAttribute('uv')
    const s = placement.scale ?? 1
    const scale = typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s)
    m.compose(
      new Vector3(...(placement.at ?? [0, 0, 0])),
      q.setFromEuler(e.set(...(placement.rot ?? [0, 0, 0]))),
      scale,
    )
    const nm = new Matrix4().copy(m).invert().transpose()
    c.setHex(color)
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m)
      this.pos.push(v.x, v.y, v.z)
      v.fromBufferAttribute(n, i).transformDirection(nm)
      this.nor.push(v.x, v.y, v.z)
      this.col.push(c.r, c.g, c.b)
      this.glow.push(glow)
      this.uvs.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0)
    }
    return this
  }

  box(w: number, h: number, d: number, color: number, placement: Placement = {}, glow = 0): this {
    return this.add(new BoxGeometry(w, h, d), color, placement, glow)
  }

  /** Box that stands on its base instead of being centred. */
  block(w: number, h: number, d: number, color: number, x: number, y: number, z: number, rotY = 0, glow = 0): this {
    return this.add(new BoxGeometry(w, h, d), color, { at: [x, y + h / 2, z], rot: [0, rotY, 0] }, glow)
  }

  tube(rTop: number, rBottom: number, h: number, color: number, placement: Placement = {}, sides = 16, glow = 0): this {
    return this.add(new CylinderGeometry(rTop, rBottom, h, sides), color, placement, glow)
  }

  /** Cylinder that stands on its base. */
  pillar(rTop: number, rBottom: number, h: number, color: number, x: number, y: number, z: number, sides = 16, glow = 0): this {
    return this.tube(rTop, rBottom, h, color, { at: [x, y + h / 2, z] }, sides, glow)
  }

  cone(r: number, h: number, color: number, x: number, y: number, z: number, sides = 12, glow = 0): this {
    return this.add(new ConeGeometry(r, h, sides), color, { at: [x, y + h / 2, z] }, glow)
  }

  ball(r: number, color: number, placement: Placement = {}, detail = 18, glow = 0): this {
    return this.add(new SphereGeometry(r, detail, Math.max(8, Math.round(detail * 0.7))), color, placement, glow)
  }

  rock(r: number, color: number, placement: Placement = {}, detail = 0, glow = 0): this {
    return this.add(new IcosahedronGeometry(r, detail), color, placement, glow)
  }

  ring(r: number, thickness: number, color: number, placement: Placement = {}, segments = 40, glow = 0): this {
    return this.add(new TorusGeometry(r, thickness, 8, segments), color, placement, glow)
  }

  lathe(profile: Array<[number, number]>, color: number, placement: Placement = {}, sides = 24, glow = 0): this {
    return this.add(new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), sides), color, placement, glow)
  }

  /** Straight beam between two points. */
  beam(a: [number, number, number], b: [number, number, number], r: number, color: number, sides = 6, glow = 0): this {
    const from = new Vector3(...a)
    const to = new Vector3(...b)
    const dir = to.clone().sub(from)
    const len = dir.length()
    const g = new CylinderGeometry(r, r, len, sides)
    const quat = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize())
    const euler = new Euler().setFromQuaternion(quat)
    const mid = from.add(to).multiplyScalar(0.5)
    return this.add(g, color, { at: [mid.x, mid.y, mid.z], rot: [euler.x, euler.y, euler.z] }, glow)
  }

  build(): BufferGeometry {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3))
    g.setAttribute('paintColor', new BufferAttribute(new Float32Array(this.col), 3))
    g.setAttribute('glow', new BufferAttribute(new Float32Array(this.glow), 1))
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uvs), 2))
    g.computeBoundingSphere()
    return g
  }
}
