import {
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type IUniform,
} from 'three'
import { FACE_COLORS } from '@/lib/heroFace'
import { clamp, clamp01, damp, lerp, smoothstep, TAU } from '../sim/math'
import { Sculpt } from './geo'
import { FACE, HeroFace, type Expression } from './heroFace'
import { boltGeometry, lightningMaterial } from './landmarks'
import { inkShell, paint } from './paint'
import { createPet, type Pet } from './pets'

export interface HeroLook {
  suit?: string | null
  helmet?: string | null
  cape?: string | null
  pet?: string | null
  aura?: string | null
}

interface Palette {
  main: number
  shade: number
  legs: number
  accent: number
  emblem: number
  trim: number
}

const PALETTES: Record<string, Palette> = {
  suit_classic: { main: 0xffd60a, shade: 0xe0b300, legs: 0x1d243b, accent: 0xd92b2a, emblem: 0xd92b2a, trim: 0xffd60a },
  suit_blauw: { main: 0x15a6e8, shade: 0x0c79c4, legs: 0x16264f, accent: 0xffd60a, emblem: 0xffffff, trim: 0xffffff },
  suit_rood: { main: 0xe63a2c, shade: 0xb3221c, legs: 0x3a1420, accent: 0xff9f1c, emblem: 0xffd60a, trim: 0xffd60a },
  suit_groen: { main: 0x2fbf68, shade: 0x1d8f52, legs: 0x17392f, accent: 0xff9f1c, emblem: 0xffd60a, trim: 0xfff8dc },
  suit_zwart: { main: 0x3a4364, shade: 0x262d48, legs: 0x161a2c, accent: 0x00c2e8, emblem: 0x5ce7ff, trim: 0x5ce7ff },
  suit_paars: { main: 0x8b5cf6, shade: 0x6938cf, legs: 0x241a4c, accent: 0xff6fae, emblem: 0xffe45c, trim: 0xffe45c },
  suit_goud: { main: 0xffc21a, shade: 0xe08a00, legs: 0x5a3208, accent: 0xfff3b8, emblem: 0xffffff, trim: 0xffffff },
}

const hex = (c: string): number => parseInt(c.slice(1), 16)
const SKIN = hex(FACE_COLORS.skin)
const SKIN_SHADE = hex(FACE_COLORS.skinShade)

/** Joint angles in radians; everything a pose needs. */
export interface Pose {
  /** 0 = upright, PI/2 = lying flat in the flight direction. */
  lean: number
  lift: number
  twist: number
  bend: number
  headX: number
  headY: number
  headZ: number
  /** Right arm / left arm: forward swing, outward swing, elbow, inward twist. */
  ra: [number, number, number, number?]
  la: [number, number, number, number?]
  /** Right leg / left leg: forward swing, outward swing, knee. */
  rl: [number, number, number, number?]
  ll: [number, number, number, number?]
}

const H = Math.PI / 2

export const POSES = {
  stand: { lean: 0, lift: 0, twist: 0.12, bend: 0, headX: 0, headY: -0.1, headZ: 0, ra: [0, 0.16, 0.16], la: [0.25, 0.78, 1.75, 1.35], rl: [0, 0.1, 0], ll: [0, 0.16, 0] },
  wave: { lean: 0, lift: 0, twist: -0.08, bend: 0, headX: 0, headY: 0.05, headZ: -0.1, ra: [0.15, 2.45, 0.7], la: [0.25, 0.78, 1.75, 1.35], rl: [0, 0.1, 0], ll: [0, 0.16, 0] },
  hover: { lean: 0.22, lift: 0, twist: 0, bend: 0.06, headX: -0.18, headY: 0, headZ: 0, ra: [0.25, 0.75, 0.5], la: [0.25, 0.75, 0.5], rl: [-0.5, 0.05, 1.1], ll: [0.18, 0.05, 0.25] },
  cruise: { lean: 1.22, lift: 0, twist: -0.18, bend: -0.12, headX: -1.02, headY: 0, headZ: 0, ra: [-2.9, 0.1, 0.08], la: [0.35, 0.32, 0.12], rl: [0.06, 0.06, 0.1], ll: [-0.22, 0.05, 0.75] },
  boost: { lean: 1.5, lift: 0, twist: 0, bend: -0.1, headX: -1.2, headY: 0, headZ: 0, ra: [-3.02, 0.04, 0], la: [-3.02, 0.04, 0], rl: [0.1, 0.03, 0.04], ll: [0.1, 0.03, 0.04] },
  brake: { lean: -0.32, lift: 0, twist: 0, bend: 0.2, headX: 0.3, headY: 0, headZ: 0, ra: [-0.7, 1.15, 0.5], la: [-0.7, 1.15, 0.5], rl: [-0.9, 0.18, 1.0], ll: [-0.55, 0.18, 0.5] },
  dive: { lean: 1.62, lift: 0, twist: 0, bend: 0, headX: -1.05, headY: 0, headZ: 0, ra: [0.24, 0.2, 0], la: [0.24, 0.2, 0], rl: [0.08, 0.02, 0], ll: [0.08, 0.02, 0] },
  tuck: { lean: 1.2, lift: 0, twist: 0, bend: 0.5, headX: -0.4, headY: 0, headZ: 0, ra: [-1.0, 0.1, 2.1], la: [-1.0, 0.1, 2.1], rl: [-1.9, 0.05, 2.1], ll: [-1.9, 0.05, 2.1] },
  punch: { lean: 1.3, lift: 0, twist: -0.55, bend: -0.1, headX: -1.05, headY: 0.2, headZ: 0, ra: [-3.05, -0.05, 0], la: [-0.4, 0.5, 2.2], rl: [0.15, 0.1, 0.2], ll: [-0.7, 0.1, 1.3] },
  bonk: { lean: 0.5, lift: 0, twist: 0.3, bend: 0.4, headX: 0.2, headY: 0.3, headZ: 0.3, ra: [-1.4, 1.2, 0.8], la: [-0.4, 1.5, 0.3], rl: [-1.1, 0.4, 0.6], ll: [0.3, 0.5, 0.9] },
  cheer: { lean: 0, lift: 0.12, twist: 0, bend: -0.1, headX: -0.2, headY: 0, headZ: 0, ra: [0, 2.6, 0.15], la: [0, 2.6, 0.15], rl: [0, 0.3, 0.1], ll: [-0.7, 0.2, 1.5] },
  proud: { lean: 0, lift: 0, twist: 0, bend: -0.08, headX: -0.12, headY: 0, headZ: 0, ra: [0.25, 0.78, 1.75, 1.35], la: [0.25, 0.78, 1.75, 1.35], rl: [0, 0.2, 0], ll: [0, 0.2, 0] },
  sit: { lean: 0, lift: -0.55, twist: 0, bend: 0.12, headX: -0.08, headY: 0.2, headZ: 0.08, ra: [-0.2, 0.3, 0.3], la: [0.5, 0.35, 0.2], rl: [-1.45, 0.12, 1.4], ll: [-1.45, 0.1, 1.2] },
  land: { lean: 0.3, lift: -0.5, twist: 0, bend: 0.55, headX: -0.4, headY: 0, headZ: 0, ra: [-0.2, 0.2, 0.1], la: [0.5, 1.3, 0.2], rl: [-1.5, 0.2, 1.9], ll: [0.4, 0.15, 1.5] },
  selfie: { lean: 0.1, lift: 0, twist: 0.3, bend: -0.05, headX: -0.05, headY: 0.12, headZ: 0.18, ra: [-1.9, 0.5, 0.2], la: [0.25, 0.78, 1.75, 1.35], rl: [-0.5, 0.05, 1.2], ll: [0.1, 0.08, 0.1] },
} satisfies Record<string, Pose>

export type PoseName = keyof typeof POSES

const COLS = 9
const ROWS = 12

export interface HeroMotion {
  /** World velocity in m/s, drives the cape. */
  velocity: Vector3
  /** -1..1 how hard we are turning; arms and head follow. */
  turn: number
  climb: number
  time: number
}

/** Comic hero built from code: joints, cloth cape, live face and all shop gear. */
export class HeroModel {
  /** Place and rotate this: +z is the flight direction, +y is up. */
  readonly root = new Group()
  /** World-space parts (cape) that must live beside the root. */
  readonly loose = new Group()
  readonly face = new HeroFace()
  pet: Pet | null = null

  private body = new Group()
  private chest = new Group()
  private hips = new Group()
  private head = new Group()
  private skull = new Group()
  private joints: Record<'ra' | 'la' | 'rl' | 'll', { a: Group; b: Group }>
  private feet: Record<'rl' | 'll', Group>
  private pose: Pose = structuredClone(POSES.stand) as Pose
  private poseTarget: Pose = POSES.stand as Pose
  private poseSpeed = 9
  private disposables: Array<{ dispose(): void }> = []
  private gearParts: Object3D[] = []
  private gearDisposables: Array<{ dispose(): void }> = []
  private suit: ShaderMaterial
  private ink: ShaderMaterial
  private anchors: [Object3D, Object3D]
  private cape: Mesh
  private capeMaterial: ShaderMaterial
  private capePos = new Float32Array(COLS * ROWS * 3)
  private capePrev = new Float32Array(COLS * ROWS * 3)
  private capeRest: number[] = []
  private capeInit = false
  private capeNormals: Float32Array
  private origin = new Vector3()
  private lastOrigin = new Vector3()
  private auraUpdate: ((t: number) => void) | null = null
  private expression: Expression = 'blij'
  private blinkAt = 2
  private look: HeroLook = {}
  private uniforms = {
    uFlashAmount: { value: 0 } as IUniform<number>,
  }
  /** 0..1 white-hot charge for super powers. */
  charge = 0

  constructor(look: HeroLook = {}) {
    this.suit = paint({
      vertexPaint: true,
      rim: 0.35,
      soft: 0.22,
      uniforms: this.uniforms,
      fragmentPars: 'uniform float uFlashAmount;',
      surfaceCode: 'base = mix(base, vec3(1., .96, .55), uFlashAmount); glowAmount += uFlashAmount * .8;',
    })
    this.ink = inkShell(0.018)
    this.disposables.push(this.suit, this.ink)

    this.root.add(this.body)
    this.body.add(this.hips)
    this.hips.position.y = 1.08 - 1.45
    this.hips.add(this.chest)
    this.chest.add(this.head)
    this.head.position.y = 0.88

    const limb = (parent: Object3D, x: number, y: number, z: number, length: number): { a: Group; b: Group } => {
      const a = new Group()
      a.position.set(x, y, z)
      a.rotation.order = 'ZXY'
      const b = new Group()
      b.position.y = -length
      a.add(b)
      parent.add(a)
      return { a, b }
    }
    this.joints = {
      ra: limb(this.chest, -0.36, 0.64, 0, 0.36),
      la: limb(this.chest, 0.36, 0.64, 0, 0.36),
      rl: limb(this.hips, -0.17, -0.02, 0, 0.5),
      ll: limb(this.hips, 0.17, -0.02, 0, 0.5),
    }

    this.feet = { rl: new Group(), ll: new Group() }
    for (const side of ['rl', 'll'] as const) {
      this.feet[side].position.y = -0.4
      this.joints[side].b.add(this.feet[side])
    }

    this.anchors = [new Object3D(), new Object3D()]
    this.anchors[0].position.set(-0.36, 0.72, -0.12)
    this.anchors[1].position.set(0.36, 0.72, -0.12)
    this.chest.add(...this.anchors)

    // cape cloth
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(COLS * ROWS * 3), 3))
    this.capeNormals = new Float32Array(COLS * ROWS * 3)
    geometry.setAttribute('normal', new BufferAttribute(this.capeNormals, 3))
    const uv = new Float32Array(COLS * ROWS * 2)
    const index: number[] = []
    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < COLS; i++) {
        uv.set([i / (COLS - 1), j / (ROWS - 1)], (j * COLS + i) * 2)
        if (i < COLS - 1 && j < ROWS - 1) {
          const a = j * COLS + i
          index.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1)
        }
      }
    }
    geometry.setAttribute('uv', new BufferAttribute(uv, 2))
    geometry.setIndex(index)
    this.capeMaterial = paint({
      side: DoubleSide,
      soft: 0.28,
      uniforms: { uCape: { value: 0 }, uCapeA: { value: new Color(0xd92b2a) }, uCapeB: { value: new Color(0xa81d1c) } },
      fragmentPars: 'uniform int uCape; uniform vec3 uCapeA; uniform vec3 uCapeB;',
      surfaceCode: `
        vec2 cu = vUvP;
        float tip = abs(fract(cu.x * 4.) - .5) * 2.;
        if (cu.y > .90 + tip * .10) discard;
        base = uCapeA;
        float fold = smoothstep(.018, .008, abs(fract(cu.x * 4. + .5) - .5) / 4.) * step(.3, cu.y);
        base = mix(base, uCapeB, fold);
        if (uCape == 1) {
          vec2 g = cu * vec2(5., 8.);
          vec2 id = floor(g); vec2 f = fract(g) - .5 - (vec2(hash21(id), hash21(id + 5.)) - .5) * .5;
          float a = atan(f.y, f.x); float r = length(f);
          float st = step(r, (.12 + .10 * hash21(id + 9.)) * (.62 + .38 * cos(a * 5. + hash21(id) * 6.)));
          base = mix(base, vec3(1., .90, .45), st); glowAmount += st * .8;
        } else if (uCape == 2) {
          float w = sin(cu.y * 9. - uTime * 5. + sin(cu.x * 7.) * 1.4);
          vec3 p = mix(vec3(1., .25, .62), vec3(0., .86, 1.), smoothstep(-.25, .25, w));
          base = mix(p, vec3(1., .92, .35), smoothstep(.86, .94, w)); glowAmount += .55;
        }
        float hem = step(.86 + tip * .10, cu.y) + step(cu.x, .025) + step(.975, cu.x);
        base = mix(base, vec3(.078), clamp(hem, 0., 1.));`,
    })
    this.cape = new Mesh(geometry, this.capeMaterial)
    this.cape.frustumCulled = false
    this.cape.castShadow = true
    this.loose.add(this.cape)
    this.disposables.push(geometry, this.capeMaterial, this.face.texture)

    this.setLook(look)
  }

  private mesh(sculpt: Sculpt, parent: Object3D, outline = true): Mesh {
    const g = sculpt.build()
    const mesh = new Mesh(g, this.suit)
    mesh.castShadow = true
    parent.add(mesh)
    this.gearParts.push(mesh)
    this.gearDisposables.push(g)
    if (outline) {
      const shell = new Mesh(g, this.ink)
      mesh.add(shell)
    }
    return mesh
  }

  setLook(look: HeroLook): void {
    this.look = { ...look }
    for (const part of this.gearParts) part.removeFromParent()
    for (const d of this.gearDisposables) d.dispose()
    this.gearParts = []
    this.gearDisposables = []
    this.auraUpdate = null
    if (this.pet) {
      this.pet.dispose()
      this.pet.group.removeFromParent()
      this.pet = null
    }

    const p = PALETTES[look.suit ?? 'suit_classic'] ?? PALETTES.suit_classic
    const capsule = (r: number, len: number): CapsuleGeometry => new CapsuleGeometry(r, len, 6, 14)

    // torso: rounded wedge, belt, collar and emblem
    const torso = new Sculpt()
    torso.lathe([[0.0, -0.06], [0.24, -0.05], [0.27, 0.08], [0.29, 0.3], [0.345, 0.5], [0.35, 0.62], [0.27, 0.74], [0.12, 0.8], [0, 0.81]], p.main, { scale: [1, 1, 0.76] }, 22)
    torso.lathe([[0.268, -0.02], [0.285, 0.0], [0.285, 0.1], [0.268, 0.12]], 0x141414, { scale: [1.02, 1, 0.8] }, 22)
    torso.box(0.15, 0.13, 0.05, 0xffd60a, { at: [0, 0.05, 0.225] }, 0.2)
    torso.ring(0.17, 0.05, p.accent, { at: [0, 0.76, 0.02], rot: [H + 0.16, 0, 0], scale: [1.15, 0.95, 1] }, 20)
    torso.add(boltGeometry(), 0x141414, { at: [0, 0.42, 0.262], rot: [-0.1, 0, -0.1], scale: [0.47, 0.47, 0.05] })
    torso.add(boltGeometry(), p.emblem, { at: [0, 0.42, 0.276], rot: [-0.1, 0, -0.1], scale: [0.385, 0.385, 0.05] }, 0.25)
    torso.tube(0.115, 0.13, 0.22, SKIN_SHADE, { at: [0, 0.86, -0.02] }, 14)
    this.mesh(torso, this.chest)

    const pelvis = new Sculpt().ball(0.265, p.legs, { at: [0, -0.03, 0], scale: [1, 0.72, 0.8] }, 16)
    this.mesh(pelvis, this.hips)

    for (const side of ['ra', 'la'] as const) {
      const upper = new Sculpt()
      upper.add(capsule(0.118, 0.26), p.main, { at: [0, -0.17, 0] })
      this.mesh(upper, this.joints[side].a)
      const lower = new Sculpt()
      lower.add(capsule(0.108, 0.2), p.main, { at: [0, -0.13, 0] })
      lower.tube(0.15, 0.135, 0.17, p.accent, { at: [0, -0.28, 0] }, 14)
      lower.ring(0.142, 0.022, p.trim, { at: [0, -0.2, 0], rot: [H, 0, 0] }, 16)
      lower.ball(0.158, p.accent, { at: [0, -0.45, 0], scale: [1, 1.02, 1.05] }, 14)
      for (let i = 0; i < 4; i++) lower.add(capsule(0.036, 0.05), p.accent, { at: [-0.082 + i * 0.054, -0.55, 0.06], rot: [0.5, 0, 0] })
      lower.add(capsule(0.042, 0.06), p.accent, { at: [side === 'ra' ? 0.12 : -0.12, -0.44, 0.1], rot: [0.7, 0, side === 'ra' ? -0.5 : 0.5] })
      this.mesh(lower, this.joints[side].b)
    }
    for (const side of ['rl', 'll'] as const) {
      const upper = new Sculpt().add(capsule(0.142, 0.34), p.legs, { at: [0, -0.24, 0] })
      this.mesh(upper, this.joints[side].a)
      const lower = new Sculpt()
      lower.add(capsule(0.128, 0.14), p.legs, { at: [0, -0.08, 0] })
      lower.tube(0.172, 0.142, 0.34, p.accent, { at: [0, -0.26, 0] }, 16)
      lower.ring(0.168, 0.028, p.trim, { at: [0, -0.1, 0], rot: [H, 0, 0] }, 18)
      this.mesh(lower, this.joints[side].b)
      const foot = new Sculpt()
      foot.ball(0.158, p.accent, { at: [0, -0.05, 0.05], scale: [0.98, 0.8, 1.42] }, 16)
      foot.ball(0.158, 0x20243c, { at: [0, -0.115, 0.055], scale: [1.0, 0.42, 1.44] }, 16)
      foot.add(boltGeometry(), p.trim, { at: [0, -0.18, 0.05], rot: [H, 0, 0], scale: [0.24, 0.3, 0.02] }, 0.5)
      this.mesh(foot, this.feet[side])
    }

    this.buildHead(look)
    this.buildCape(look)
    this.buildAura(look)
    if (look.pet) {
      this.pet = createPet(look.pet)
      if (this.pet) this.loose.add(this.pet.group)
    }
  }

  private buildHead(look: HeroLook): void {
    const R = 0.44
    const faceScale = (FACE.span / 45) * R * 0.96
    const skin = paint({
      color: SKIN,
      rim: 0.2,
      soft: 0.6,
      uniforms: { uFace: { value: this.face.texture } },
      fragmentPars: 'uniform sampler2D uFace;',
      surfaceCode: `
        if (vLocal.z > 0.) {
          vec4 f = texture2D(uFace, vLocal.xy / ${faceScale.toFixed(4)} + .5);
          base = mix(base, f.rgb / max(f.a, .001), f.a);
          glowAmount += f.a * .10;
        } else if (abs(vLocal.y + .005) < .045) base = vec3(.114, .141, .231);`,
    })
    const skull = new SphereGeometry(R, 34, 26)
    skull.scale(0.96, 1, 0.94)
    const lifted = new Group()
    lifted.position.y = 0.33
    this.head.add(lifted)
    this.gearParts.push(lifted)
    this.skull = lifted
    const head = new Mesh(skull, skin)
    head.castShadow = true
    head.add(new Mesh(skull, this.ink))
    this.skull.add(head)
    this.gearParts.push(head)
    this.gearDisposables.push(skull, skin)

    const small = new Sculpt()
    small.ball(0.085, SKIN, { at: [0.42, -0.06, 0.02], scale: [0.6, 1.1, 0.8] }, 12)
    small.ball(0.085, SKIN, { at: [-0.42, -0.06, 0.02], scale: [0.6, 1.1, 0.8] }, 12)
    this.mesh(small, this.skull)

    const hair = hairGeometry(R)
    const hairMaterial = paint({
      color: hex(FACE_COLORS.hair),
      side: DoubleSide,
      rim: 0.3,
      soft: 0.34,
      surfaceCode: `
        float strand = abs(fract(vUvP.x * 17. + sin(vUvP.y * 3.) * .16) - .5);
        float lineW = smoothstep(.09, .03, strand) * smoothstep(.06, .3, vUvP.y);
        base = mix(base, vec3(.576, .400, .184), lineW * .8);
        // the parting, off centre like in the drawing
        float parting = smoothstep(.022, .006, abs(vLocal.x * .914 - vLocal.z * .407)) * step(-.05, vLocal.z) * step(.3, vLocal.y);
        base = mix(base, vec3(.42, .28, .12), parting * .85);
        base = mix(base, base * vec3(.84, .80, .74), smoothstep(.5, 1., vUvP.y) * .5);
        float sheen = smoothstep(.05, .0, abs(vUvP.y - .34 - sin(vUvP.x * 40.) * .015)) * step(.18, strand);
        base = mix(base, vec3(.98, .88, .64), sheen * .85);
        if (!gl_FrontFacing) base *= .68;`,
    })
    const hairMesh = new Mesh(hair, hairMaterial)
    hairMesh.castShadow = true
    hairMesh.add(new Mesh(hair, this.ink))
    this.skull.add(hairMesh)
    this.gearParts.push(hairMesh)
    this.gearDisposables.push(hair, hairMaterial)

    const helmet = look.helmet ?? 'helm_klassiek'
    this.face.setMask(helmet === 'helm_ninja' ? '#7A1420' : helmet === 'helm_vizier' ? '' : FACE_COLORS.mask)
    if (helmet === 'helm_vizier') {
      // see-through, so the eyes still laugh along
      const s = new Sculpt()
      for (let i = -5; i <= 5; i++) {
        const a = i * 0.2
        s.box(0.108, 0.03, 0.05, 0x20243c, { at: [Math.sin(a) * 0.5, 0.115, Math.cos(a) * 0.5], rot: [0, a, 0] })
        s.box(0.108, 0.03, 0.05, 0x20243c, { at: [Math.sin(a) * 0.5, -0.1, Math.cos(a) * 0.5], rot: [0, a, 0] })
      }
      for (const x of [-1, 1]) s.tube(0.09, 0.09, 0.08, 0xd92b2a, { at: [x * 0.5, 0, 0.12], rot: [0, 0, H] }, 14)
      this.mesh(s, this.skull, false)
      const glass = paint({
        color: 0x00b8f0,
        transparent: true,
        opacity: 0.42,
        rim: 0.8,
        side: DoubleSide,
        surfaceCode: `
          float hi = smoothstep(.03, .02, abs(vLocal.y - .06)) * step(-.3, vLocal.x) * step(vLocal.x, .08);
          base = mix(base, vec3(.9, .98, 1.), hi); alpha = max(alpha, hi * .9);`,
      })
      const pane = new CylinderGeometry(0.505, 0.505, 0.21, 24, 1, true, -1.1, 2.2)
      const mesh = new Mesh(pane, glass)
      mesh.position.y = 0.008
      mesh.renderOrder = 5
      this.skull.add(mesh)
      this.gearParts.push(mesh)
      this.gearDisposables.push(pane, glass)
    } else if (helmet === 'helm_ninja') {
      const s = new Sculpt()
      s.ring(0.478, 0.055, 0xd92b2a, { at: [0, 0.17, -0.02], rot: [H - 0.12, 0, 0], scale: [1, 0.98, 1.1] }, 34)
      s.box(0.2, 0.13, 0.04, 0xdfe5f5, { at: [0, 0.22, 0.46], rot: [-0.3, 0, 0] })
      s.ball(0.075, 0xd92b2a, { at: [0, 0.12, -0.54] }, 10)
      s.box(0.09, 0.42, 0.03, 0xd92b2a, { at: [0.1, -0.06, -0.62], rot: [0.5, 0, 0.35] })
      s.box(0.09, 0.36, 0.03, 0xb3221c, { at: [-0.08, -0.04, -0.62], rot: [0.6, 0, -0.3] })
      this.mesh(s, this.skull)
    } else if (helmet === 'helm_ruimte') {
      const s = new Sculpt()
      s.ring(0.4, 0.075, 0xf6f8ff, { at: [0, -0.42, 0], rot: [H, 0, 0] }, 30)
      s.tube(0.08, 0.08, 0.2, 0xd92b2a, { at: [0.6, 0.05, -0.05], rot: [0, 0, H] }, 12)
      s.tube(0.08, 0.08, 0.2, 0xd92b2a, { at: [-0.6, 0.05, -0.05], rot: [0, 0, H] }, 12)
      s.beam([0.62, 0.05, -0.05], [0.66, 0.6, -0.05], 0.016, 0x20243c, 5)
      s.ball(0.05, 0xffd60a, { at: [0.66, 0.63, -0.05] }, 10, 0.8)
      this.mesh(s, this.skull)
      const glass = paint({
        color: 0xbfeeff,
        transparent: true,
        opacity: 0.16,
        rim: 1.2,
        surfaceCode: `
          float fr = pow(1. - max(dot(n, normalize(cameraPosition - vWorld)), 0.), 2.6);
          alpha = mix(.05, .75, fr);
          vec2 g = vLocal.xy;
          float hi = smoothstep(.05, .03, abs(length(g - vec2(-.1, .1)) - .4)) * step(g.x, -.12) * step(.1, g.y) * step(0., vLocal.z);
          base = mix(base, vec3(1.), hi); alpha = max(alpha, hi * .9);`,
      })
      const dome = new SphereGeometry(0.64, 28, 22)
      const mesh = new Mesh(dome, glass)
      mesh.renderOrder = 5
      this.skull.add(mesh)
      this.gearParts.push(mesh)
      this.gearDisposables.push(dome, glass)
    } else if (helmet === 'helm_kroon') {
      const s = new Sculpt()
      s.tube(0.33, 0.3, 0.13, 0xffc21a, { at: [0, 0.46, -0.04], rot: [-0.1, 0, 0] }, 20, 0.2)
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU
        s.cone(0.085, 0.22, 0xffd60a, Math.sin(a) * 0.3, 0.5, Math.cos(a) * 0.3 - 0.04, 4, 0.2)
        s.ball(0.045, i % 2 ? 0x00a8e8 : 0xd92b2a, { at: [Math.sin(a) * 0.3, 0.74, Math.cos(a) * 0.3 - 0.04] }, 8, 0.5)
      }
      s.rock(0.075, 0x8b5cf6, { at: [0, 0.48, 0.29] }, 0, 0.5)
      this.mesh(s, this.skull)
    }
  }

  private buildCape(look: HeroLook): void {
    const u = this.capeMaterial.uniforms
    const cape = look.cape ?? 'cape_rood'
    u.uCape.value = cape === 'cape_sterren' ? 1 : cape === 'cape_plasma' ? 2 : 0
    const colors: Record<string, [number, number]> = {
      cape_rood: [0xd92b2a, 0xa81d1c],
      cape_geel: [0xffc21a, 0xd98e00],
      cape_sterren: [0x2b2f7a, 0x1a1c52],
      cape_plasma: [0xff3d9a, 0x00d8ff],
    }
    const [a, b] = colors[cape] ?? colors.cape_rood
    u.uCapeA.value.setHex(a)
    u.uCapeB.value.setHex(b)
  }

  private buildAura(look: HeroLook): void {
    if (look.aura === 'aura_kristal') {
      const holder = new Group()
      for (let i = 0; i < 6; i++) {
        const s = new Sculpt().rock(0.17, i % 2 ? 0x7fe9ff : 0xc9a6ff, { scale: [0.62, 1.6, 0.62] }, 0, 0.12)
        const m = this.mesh(s, holder)
        m.userData.phase = (i / 6) * TAU
      }
      this.root.add(holder)
      this.gearParts.push(holder)
      this.auraUpdate = (t) => {
        holder.children.forEach((c) => {
          const a = t * 1.4 + c.userData.phase
          c.position.set(Math.cos(a) * 1.5, Math.sin(a) * 1.5, Math.sin(t * 2 + c.userData.phase) * 0.35 - 0.3)
          c.rotation.set(0, 0, a)
        })
      }
    } else if (look.aura === 'aura_bliksem' || look.aura === 'aura_vuur') {
      const fire = look.aura === 'aura_vuur'
      const material = lightningMaterial(fire ? 0xff9a3c : 0xfff08a)
      const strip = stripGeometry(1.7, fire ? 0.55 : 0.42)
      const holder = new Group()
      for (let i = 0; i < 5; i++) holder.add(new Mesh(strip, material))
      this.root.add(holder)
      this.gearParts.push(holder)
      this.gearDisposables.push(material, strip)
      this.auraUpdate = (t) => {
        holder.children.forEach((c, i) => {
          const beat = Math.floor(t * 8 + i * 1.7)
          const a = beat * 2.399 + i
          c.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, (Math.sin(beat * 5.1) * 0.8))
          c.rotation.set(Math.sin(beat * 3.3) * 0.6, H * 0.8 + Math.sin(beat) * 0.4, a, 'ZYX')
          c.visible = Math.sin(beat * 9.1 + i) > (fire ? -0.7 : -0.1)
        })
      }
    }
  }

  setPose(name: PoseName, speed = 9): void {
    this.poseTarget = POSES[name] as Pose
    this.poseSpeed = speed
  }

  setExpression(e: Expression): void {
    this.expression = e
  }

  /** Jump to a pose without blending (first frame, photo mode). */
  snap(): void {
    this.pose = structuredClone(this.poseTarget) as Pose
    this.capeInit = false
  }

  update(dt: number, motion: HeroMotion): void {
    const k = this.poseSpeed
    const p = this.pose
    const g = this.poseTarget
    const mix = (key: 'lean' | 'lift' | 'twist' | 'bend' | 'headX' | 'headY' | 'headZ'): void => {
      p[key] = damp(p[key], g[key], k, dt)
    }
    mix('lean'); mix('lift'); mix('twist'); mix('bend'); mix('headX'); mix('headY'); mix('headZ')
    for (const limb of ['ra', 'la', 'rl', 'll'] as const) {
      for (let i = 0; i < 4; i++) p[limb][i] = damp(p[limb][i] ?? 0, g[limb][i] ?? 0, k * (limb === 'rl' || limb === 'll' ? 0.75 : 1), dt)
    }

    const t = motion.time
    const speed = motion.velocity.length()
    const calm = 1 - clamp01(speed / 30)
    const breathe = Math.sin(t * 2.1) * 0.5 + 0.5
    const flutter = clamp01(speed / 80)

    this.body.rotation.x = p.lean
    this.body.position.y = p.lift + Math.sin(t * 1.7) * 0.03 * (p.lean > 0.1 ? 1 : 0)
    this.hips.rotation.y = -p.twist * 0.5
    this.chest.rotation.set(p.bend, p.twist, -motion.turn * 0.16)
    this.chest.scale.set(1 + breathe * 0.012, 1 + breathe * 0.006, 1 + breathe * 0.02)
    this.head.rotation.set(p.headX - motion.climb * 0.18, p.headY + motion.turn * 0.42 * (p.lean < 0.6 ? 1 : 0), p.headZ - motion.turn * 0.38 * (p.lean > 0.6 ? 1 : 0), 'YXZ')

    const shake = Math.sin(t * 41) * 0.012 * flutter
    const swing = (limb: 'ra' | 'la' | 'rl' | 'll', s: number, sway: number): void => {
      const { a, b } = this.joints[limb]
      a.rotation.set(p[limb][0] + sway + shake, -s * (p[limb][3] ?? 0), s * p[limb][1])
      b.rotation.x = limb === 'ra' || limb === 'la' ? -p[limb][2] : p[limb][2]
    }
    const idle = Math.sin(t * 1.9) * 0.05 * calm
    swing('ra', -1, idle)
    swing('la', 1, -idle)
    swing('rl', -1, Math.sin(t * 6.3) * 0.045 * flutter - idle)
    swing('ll', 1, Math.sin(t * 6.3 + 2.1) * 0.045 * flutter + idle)

    const point = smoothstep(0.5, 1.3, p.lean) * 1.05
    this.feet.rl.rotation.x = point
    this.feet.ll.rotation.x = point

    this.uniforms.uFlashAmount.value = this.charge

    // blinking and eyes that look into the turn
    this.blinkAt -= dt
    if (this.blinkAt < -0.12) this.blinkAt = 1.6 + ((t * 7.77) % 1) * 3
    this.face.draw(this.expression, this.blinkAt < 0, clamp(motion.turn * 1.2, -1, 1), clamp(-motion.climb, -1, 1))

    this.root.updateWorldMatrix(true, true)
    this.simulateCape(Math.min(dt, 1 / 30), motion)
    this.auraUpdate?.(t)
    this.pet?.update(dt, this.root, motion)
  }

  /** Verlet cloth in world orientation, relative to the shoulders. */
  private simulateCape(dt: number, motion: HeroMotion): void {
    const left = new Vector3().setFromMatrixPosition(this.anchors[0].matrixWorld)
    const right = new Vector3().setFromMatrixPosition(this.anchors[1].matrixWorld)
    this.origin.addVectors(left, right).multiplyScalar(0.5)
    const pos = this.capePos
    const prev = this.capePrev
    const scale = this.root.getWorldScale(new Vector3()).x
    const LENGTH = 1.72 * scale
    const rowGap = LENGTH / (ROWS - 1)
    const chestQ = this.chest.getWorldQuaternion(new Quaternion())
    const back = new Vector3(0, 0, -1).applyQuaternion(chestQ)
    const down = new Vector3(0, -1, 0).applyQuaternion(chestQ)
    const side = new Vector3().subVectors(right, left)
    const topWidth = side.length() || 1
    side.divideScalar(topWidth)

    if (!this.capeInit) {
      this.capeInit = true
      this.capeRest = []
      for (let j = 0; j < ROWS; j++) {
        const width = lerp(topWidth, 1.62 * scale, Math.pow(j / (ROWS - 1), 0.85))
        this.capeRest.push(width / (COLS - 1))
        for (let i = 0; i < COLS; i++) {
          const o = (j * COLS + i) * 3
          const s = (i / (COLS - 1) - 0.5) * width
          for (let c = 0; c < 3; c++) {
            pos[o + c] = prev[o + c] = side.getComponent(c) * s + down.getComponent(c) * j * rowGap + back.getComponent(c) * (0.12 + j * 0.03) * scale
          }
        }
      }
      this.lastOrigin.copy(this.origin)
    }

    // Moving frame: airflow replaces the hero's own displacement.
    const v = motion.velocity
    const speed = v.length()
    const t = motion.time
    const gravity = 7 * scale
    const flow = 1.15
    const d2 = dt * dt
    const drag = Math.pow(0.02, dt)
    for (let j = 1; j < ROWS; j++) {
      const f = j / (ROWS - 1)
      for (let i = 0; i < COLS; i++) {
        const o = (j * COLS + i) * 3
        const wave = Math.sin(t * (7 + speed * 0.09) - f * 5.5 + i * 0.5) * (1.2 + speed * 0.42) * f
        const gust = Math.sin(t * 1.3 + f * 3 + i * 0.35) * 1.7 * f
        for (let c = 0; c < 3; c++) {
          const x = pos[o + c]
          const vel = (x - prev[o + c]) * drag
          const force = -v.getComponent(c) * flow * (0.55 + f * 0.6) - (c === 1 ? gravity : 0) + back.getComponent(c) * (wave + gust * 0.8 + 0.9) + side.getComponent(c) * gust * 0.5
          prev[o + c] = x
          pos[o + c] = x + vel + force * d2 * 1.7
        }
      }
    }
    for (let i = 0; i < COLS; i++) {
      const o = i * 3
      const s = (i / (COLS - 1) - 0.5) * topWidth
      const curve = (0.07 + 0.05 * Math.cos((i / (COLS - 1) - 0.5) * Math.PI)) * scale
      for (let c = 0; c < 3; c++) pos[o + c] = prev[o + c] = side.getComponent(c) * s + back.getComponent(c) * curve
    }
    const link = (a: number, b: number, rest: number, fixed: boolean): void => {
      const ao = a * 3
      const bo = b * 3
      const dx = pos[bo] - pos[ao]
      const dy = pos[bo + 1] - pos[ao + 1]
      const dz = pos[bo + 2] - pos[ao + 2]
      const d = Math.hypot(dx, dy, dz) || 1e-6
      const diff = (d - rest) / d
      const ka = fixed ? 0 : 0.5
      const kb = fixed ? 1 : 0.5
      pos[ao] += dx * diff * ka
      pos[ao + 1] += dy * diff * ka
      pos[ao + 2] += dz * diff * ka
      pos[bo] -= dx * diff * kb
      pos[bo + 1] -= dy * diff * kb
      pos[bo + 2] -= dz * diff * kb
    }
    for (let iteration = 0; iteration < 5; iteration++) {
      for (let j = 0; j < ROWS; j++) {
        for (let i = 0; i < COLS; i++) {
          const a = j * COLS + i
          if (j > 0) link(a - COLS, a, rowGap * (1 + Math.abs(i / (COLS - 1) - 0.5) * 0.16), j === 1)
          if (i > 0 && j > 0) link(a - 1, a, this.capeRest[j], false)
        }
      }
    }
    // keep the cloth behind the back
    for (let j = 1; j < ROWS; j++) {
      for (let i = 0; i < COLS; i++) {
        const o = (j * COLS + i) * 3
        const depth = pos[o] * back.x + pos[o + 1] * back.y + pos[o + 2] * back.z
        const along = pos[o] * down.x + pos[o + 1] * down.y + pos[o + 2] * down.z
        const min = (0.1 + 0.05 * smoothstep(0, 0.5, along / scale)) * scale
        if (depth < min && along > -0.4 * scale) {
          const push = min - depth
          pos[o] += back.x * push
          pos[o + 1] += back.y * push
          pos[o + 2] += back.z * push
        }
      }
    }

    const geometry = this.cape.geometry
    const attr = geometry.getAttribute('position') as BufferAttribute
    ;(attr.array as Float32Array).set(pos)
    attr.needsUpdate = true
    // smooth normals from grid neighbours
    const n = this.capeNormals
    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < COLS; i++) {
        const a = (j * COLS + Math.max(0, i - 1)) * 3
        const b = (j * COLS + Math.min(COLS - 1, i + 1)) * 3
        const c = (Math.max(0, j - 1) * COLS + i) * 3
        const d = (Math.min(ROWS - 1, j + 1) * COLS + i) * 3
        const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]
        const vx = pos[d] - pos[c], vy = pos[d + 1] - pos[c + 1], vz = pos[d + 2] - pos[c + 2]
        // winding of the index buffer: down x right
        let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux
        const len = Math.hypot(nx, ny, nz) || 1
        nx /= len; ny /= len; nz /= len
        const o = (j * COLS + i) * 3
        n[o] = nx; n[o + 1] = ny; n[o + 2] = nz
      }
    }
    geometry.getAttribute('normal').needsUpdate = true
    // the cape group sits in the same space as the root's parent
    const parent = this.loose.parent
    this.cape.position.copy(this.origin)
    if (parent) {
      parent.updateWorldMatrix(true, false)
      this.cape.position.applyMatrix4(new Matrix4().copy(parent.matrixWorld).invert())
    }
    this.lastOrigin.copy(this.origin)
  }

  setShadow(on: boolean): void {
    this.root.traverse((o) => { if ((o as Mesh).isMesh && (o as Mesh).material !== this.ink) o.castShadow = on })
    this.cape.castShadow = on
  }

  set visible(v: boolean) {
    this.root.visible = v
    this.loose.visible = v
  }

  get currentLook(): HeroLook {
    return this.look
  }

  dispose(): void {
    this.gearDisposables.forEach((d) => d.dispose())
    this.disposables.forEach((d) => d.dispose())
    this.pet?.dispose()
    this.root.removeFromParent()
    this.loose.removeFromParent()
  }
}

/** Side parting, long fringe swept across and layered ends, like the 2D hero. */
function hairGeometry(R: number): BufferGeometry {
  const around = 104
  const down = 16
  const pos: number[] = []
  const uv: number[] = []
  const index: number[] = []
  const deg = (v: number): number => (v * Math.PI) / 180
  // lower edge of the hair per azimuth (0 = face front, + = viewer right)
  const edge: Array<[number, number]> = [
[-180, -0.52], [-120, -0.52], [-90, -0.5], [-74, -0.44], [-62, -0.28], [-52, -0.08], [-42, 0.06], [-30, 0.16], [-15, 0.25], [0, 0.32], [14, 0.38], [30, 0.41], [40, 0.36], [50, 0.2], [58, -0.04], [66, -0.3], [80, -0.48], [130, -0.52], [180, -0.52],
  ]
  const bottomAt = (a: number): number => {
    for (let i = 1; i < edge.length; i++) {
      if (a <= edge[i][0]) {
        const [x0, y0] = edge[i - 1]
        const [x1, y1] = edge[i]
        return lerp(y0, y1, smoothstep(0, 1, (a - x0) / (x1 - x0)))
      }
    }
    return -0.52
  }
  for (let i = 0; i <= around; i++) {
    const a = -180 + (i / around) * 360
    const bottom = bottomAt(a)
    const front = 1 - smoothstep(40, 100, Math.abs(a))
    for (let j = 0; j <= down; j++) {
      const f = j / down
      const top = R * 1.2
      const y = lerp(top, bottom, Math.pow(f, 0.92))
      const shell = R * lerp(1.13, 1.09, front)
      let r = y > 0 ? Math.sqrt(Math.max(0, 1 - (y / top) ** 2)) * shell : shell * (1 - 0.1 * smoothstep(0, -0.3, y))
      // flicked ends at the sides and back
      const flick = smoothstep(-0.3, -0.54, y) * (1 - front)
      r += flick * 0.17
      // fringe hugs the forehead
      if (front > 0) r = Math.max(r, y > 0 ? Math.sqrt(Math.max(0, 1 - (y / (R * 1.05)) ** 2)) * R * 1.075 : 0)
      const lock = 1 + Math.sin(deg(a) * 13) * 0.014 * smoothstep(0.2, 1, f)
      // uneven points instead of a cut straight line
      const saw = Math.abs(((a * 13) / 360 + 40.2) % 1 - 0.5) * 2
      const tip = smoothstep(0.72, 1, f) * (0.075 * saw + 0.03 * Math.sin(deg(a) * 5)) * (0.35 + 0.65 * smoothstep(0.1, -0.3, bottom))
      pos.push(Math.sin(deg(a)) * r * lock, y - tip + 0.03 * smoothstep(0.72, 1, f), Math.cos(deg(a)) * r * lock * 0.99)
      uv.push(i / around, f)
      if (i < around && j < down) {
        const p = i * (down + 1) + j
        index.push(p, p + 1, p + down + 1, p + down + 1, p + 1, p + down + 2)
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(index)
  g.computeVertexNormals()
  // weld the seam at the back of the head
  const n = g.getAttribute('normal') as BufferAttribute
  for (let j = 0; j <= down; j++) {
    const b = around * (down + 1) + j
    const x = n.getX(j) + n.getX(b), y = n.getY(j) + n.getY(b), z = n.getZ(j) + n.getZ(b)
    const l = Math.hypot(x, y, z) || 1
    n.setXYZ(j, x / l, y / l, z / l)
    n.setXYZ(b, x / l, y / l, z / l)
  }
  return g
}

function stripGeometry(length: number, height: number): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, -height / 2, 0, length, -height / 2, 0, length, height / 2, 0, 0, height / 2, 0]), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2))
  g.setIndex([0, 1, 2, 0, 2, 3])
  return g
}
