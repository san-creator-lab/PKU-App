import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Shape,
  UniformsLib,
  UniformsUtils,
  Vector3,
} from 'three'
import type { Building, BuildingKind, WorldLayout } from '../sim/layout'
import { env } from './env'
import { FRAGMENT_COMMON, VERTEX_COMMON, VERTEX_PROJECT } from './glsl'
import { Sculpt } from './geo'
import { paint } from './paint'

/** Surface roles inside a building mesh, read by the facade shader. */
const PART = { wall: 0, roof: 1, trim: 2, spire: 3 } as const
type Part = (typeof PART)[keyof typeof PART]

/** Unit-space building geometry (footprint 1x1, height 1) with facade data. */
class BuildingShape {
  private pos: number[] = []
  private nor: number[] = []
  private data: number[] = []

  /** `tier` = share of the footprint this volume uses, so windows stay square. */
  add(source: BufferGeometry, part: Part, tier = 1): this {
    const g = source.index ? source.toNonIndexed() : source
    const p = g.getAttribute('position')
    const n = g.getAttribute('normal')
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i))
      this.nor.push(n.getX(i), n.getY(i), n.getZ(i))
      this.data.push(part, tier)
    }
    return this
  }

  box(w: number, h: number, d: number, x: number, y: number, z: number, part: Part, tier = w): this {
    const g = new BoxGeometry(w, h, d)
    g.translate(x, y + h / 2, z)
    return this.add(g, part, tier)
  }

  /** Pitched roof prism with the ridge along z. */
  prism(w: number, h: number, d: number, y: number, part: Part): this {
    const s = new Shape()
    s.moveTo(-w / 2, 0)
    s.lineTo(w / 2, 0)
    s.lineTo(0, h)
    s.closePath()
    const g = new ExtrudeGeometry(s, { depth: d, bevelEnabled: false })
    g.translate(0, y, -d / 2)
    return this.add(g, part)
  }

  build(): BufferGeometry {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.data), 2))
    return g
  }
}

/** Facade outlines of Dutch canal houses: stepped, bell and pointed gables. */
function gableFacade(variant: number): Shape {
  const s = new Shape()
  s.moveTo(-0.5, 0)
  s.lineTo(0.5, 0)
  s.lineTo(0.5, 0.74)
  if (variant === 0) {
    const steps: Array<[number, number]> = [[0.4, 0.74], [0.4, 0.81], [0.28, 0.81], [0.28, 0.88], [0.16, 0.88], [0.16, 0.95], [0.07, 0.95], [0.07, 1]]
    steps.forEach(([x, y]) => s.lineTo(x, y))
    steps.reverse().forEach(([x, y]) => s.lineTo(-x, y))
  } else if (variant === 1) {
    s.bezierCurveTo(0.44, 0.84, 0.2, 0.78, 0.2, 0.93)
    s.lineTo(0.13, 0.93)
    s.quadraticCurveTo(0, 1.05, -0.13, 0.93)
    s.lineTo(-0.2, 0.93)
    s.bezierCurveTo(-0.2, 0.78, -0.44, 0.84, -0.5, 0.74)
  } else {
    s.lineTo(0.09, 0.97)
    s.lineTo(0.09, 1.01)
    s.lineTo(-0.09, 1.01)
    s.lineTo(-0.09, 0.97)
    s.lineTo(-0.5, 0.74)
  }
  s.closePath()
  return s
}

function shapeFor(kind: BuildingKind, variant: number): BufferGeometry {
  const b = new BuildingShape()
  switch (kind) {
    case 'box':
      b.box(1, 1, 1, 0, 0, 0, PART.wall)
      b.box(1.04, 0.012, 1.04, 0, 0.988, 0, PART.trim)
      if (variant === 1) b.box(0.42, 0.05, 0.36, 0.1, 1, -0.1, PART.trim)
      if (variant === 2) b.box(0.1, 0.11, 0.1, -0.22, 1, 0.2, PART.spire)
      break
    case 'deco':
      b.box(1, 0.6, 1, 0, 0, 0, PART.wall, 1)
      b.box(1.03, 0.012, 1.03, 0, 0.594, 0, PART.trim)
      b.box(0.76, 0.24, 0.76, 0, 0.6, 0, PART.wall, 0.76)
      b.box(0.79, 0.012, 0.79, 0, 0.834, 0, PART.trim)
      b.box(0.5, 0.12, 0.5, 0, 0.84, 0, PART.wall, 0.5)
      if (variant === 0) {
        const cone = new ConeGeometry(0.33, 0.12, 4)
        cone.rotateY(Math.PI / 4)
        cone.translate(0, 1.02, 0)
        b.add(cone, PART.spire)
      } else {
        b.box(0.24, 0.05, 0.24, 0, 0.96, 0, PART.trim)
        b.box(0.05, 0.16, 0.05, 0, 1, 0, PART.spire)
      }
      break
    case 'round': {
      const body = new CylinderGeometry(0.5, 0.5, 1, 22, 1)
      body.translate(0, 0.5, 0)
      b.add(body, PART.wall)
      const cap = new CylinderGeometry(0.53, 0.53, 0.016, 22)
      cap.translate(0, 0.994, 0)
      b.add(cap, PART.trim)
      if (variant !== 1) {
        const dome = new CylinderGeometry(0.02, 0.38, 0.14, 16)
        dome.translate(0, 1.07, 0)
        b.add(dome, PART.spire)
      }
      break
    }
    case 'gable': {
      b.box(1, 0.74, 0.96, 0, 0, -0.02, PART.wall)
      b.prism(1, 0.22, 0.94, 0.74, PART.roof)
      const front = new ExtrudeGeometry(gableFacade(variant), { depth: 0.05, bevelEnabled: false, curveSegments: 5 })
      front.translate(0, 0, 0.45)
      b.add(front, PART.wall)
      break
    }
    case 'house':
      b.box(1, 0.55, 1, 0, 0, 0, PART.wall)
      b.prism(1.14, 0.45, 1.08, 0.55, PART.roof)
      b.box(0.1, 0.22, 0.1, 0.26, 0.72, -0.2, PART.trim)
      break
    case 'hall': {
      b.box(1, 0.66, 1, 0, 0, 0, PART.wall)
      for (let i = 0; i < 3; i++) {
        const s = new Shape()
        s.moveTo(-0.5, 0)
        s.lineTo(0.5, 0)
        s.lineTo(0.5, 0.08)
        s.lineTo(-0.5, 0.34)
        s.closePath()
        const g = new ExtrudeGeometry(s, { depth: 1, bevelEnabled: false })
        g.scale(1 / 3, 1, 1)
        g.translate((i - 1) / 3, 0.66, -0.5)
        b.add(g, PART.roof)
      }
      break
    }
    case 'container':
      b.box(1, 1, 1, 0, 0, 0, PART.wall)
      break
  }
  return b.build()
}

const KIND_ID: Record<BuildingKind, number> = {
  box: 0, deco: 0, round: 1, gable: 2, house: 3, hall: 4, container: 5,
}

function facadeMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    lights: true,
    uniforms: { ...UniformsUtils.clone(UniformsLib.lights), ...env },
    vertexShader: /* glsl */ `
      ${VERTEX_COMMON}
      attribute vec4 aInfo; // seed, district, kind, base height
      flat varying vec4 vInfo;
      varying vec3 vPos;
      flat varying vec3 vSize;
      varying vec3 vObjN;
      varying vec2 vPart;
      flat varying vec3 vTint;
      void main() {
        vec3 transformed = position;
        vec3 objectNormal = normal;
        vInfo = aInfo;
        vPart = uv;
        vTint = instanceColor;
        vObjN = normal;
        vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vPos = position * vSize;
        ${VERTEX_PROJECT}
      }`,
    fragmentShader: /* glsl */ `
      ${FRAGMENT_COMMON}
      flat varying vec4 vInfo;
      varying vec3 vPos;
      flat varying vec3 vSize;
      varying vec3 vObjN;
      varying vec2 vPart;
      flat varying vec3 vTint;

      void main() {
        vec3 n = normalize(vNormalW);
        float seed = vInfo.x;
        int district = int(vInfo.y + .5);
        int kind = int(vInfo.z + .5);
        int part = int(vPart.x + .5);
        vec3 base = vTint;
        float glow = 0.;
        float occlusion = 1.;
        float lightLevel = uDistrictLight[district];
        vec3 viewDir = normalize(cameraPosition - vWorld);

        if (part == 1) {
          // roofs: clay or slate with tile courses
          base = kind == 4 ? vec3(.62, .66, .78) : mix(vec3(.80, .33, .22), vec3(.34, .36, .50), step(.55, fract(seed * 7.3)));
          float course = fract(vPos.y * 1.1);
          base *= mix(1., .86, step(.72, course) * smoothstep(1.4, .3, fwidth(vPos.y * 1.1)));
        } else if (part == 2) {
          base = mix(vTint, vec3(1., .97, .86), .55);
        } else if (part == 3) {
          base = mix(vec3(.85, .17, .16), vec3(1., .84, .04), step(.5, fract(seed * 5.1)));
        } else if (vObjN.y > .5) {
          // flat roof: gravel, border and a few hatches
          base = mix(vTint, vec3(.78, .76, .80), .62);
          vec2 q = abs(vPos.xz) - vSize.xz * .5 * vPart.y;
          float rim = max(q.x, q.y);
          base = mix(base, vec3(.98, .95, .86), smoothstep(-1.4, -1.2, rim));
          vec2 cell = floor(vPos.xz / 7.);
          vec2 f = abs(fract(vPos.xz / 7.) - .5);
          float hatch = step(.68, hash21(cell + seed * 40.)) * step(max(f.x, f.y), .28) * step(rim, -4.);
          base = mix(base, mix(vec3(.52, .56, .70), vec3(.85, .30, .25), step(.9, hash21(cell + 3.))), hatch);
        } else {
          float height = vSize.y;
          float v = vPos.y;
          float u;
          float width;
          if (kind == 1) {
            float a = atan(vPos.z, vPos.x);
            width = 3.14159 * vSize.x;
            u = a * vSize.x * .5;
          } else if (abs(vObjN.x) > .5) {
            width = vSize.z * vPart.y;
            u = vPos.z;
          } else {
            width = vSize.x * vPart.y;
            u = vPos.x;
          }

          if (kind == 5) {
            // container: ribs and stacked seams
            float rib = step(.5, fract(u * 1.25));
            base *= mix(1., .86, rib * smoothstep(.9, .3, fwidth(u * 1.25)));
            float seam = smoothstep(.12, .05, abs(fract(v / 5.4) - .0) * 5.4);
            base = mix(base, vec3(.08), seam * .8);
            base *= .82 + .36 * hash21(vec2(floor(v / 5.4), seed * 90.));
          } else {
            float pitchU = kind == 2 ? 2.5 : kind == 3 ? 3.6 : kind == 4 ? 7. : 4.2;
            float pitchV = kind == 2 ? 3.7 : kind == 3 ? 3.4 : kind == 4 ? 9. : 4.1;
            float style = fract(seed * 13.7);
            float cols = max(1., floor((width - 1.2) / pitchU));
            float cw = (width - 1.2) / cols;
            float cu = (u + (width - 1.2) * .5) / cw;
            float ground = kind == 2 ? 3.6 : kind == 3 ? .8 : 5.4;
            float cv = (v - ground) / pitchV;
            vec2 id = vec2(floor(cu), floor(cv));
            vec2 f = vec2(fract(cu), fract(cv));
            float valid = step(0., cu) * step(cu, cols) * step(0., cv) * step(v, height * (kind == 2 ? .90 : kind == 3 ? .55 : kind == 4 ? .66 : 1.) - 1.6);
            // window shapes: punched, ribbon, vertical, curtain wall
            vec2 half_ = vec2(.29, .33);
            if (kind == 0 || kind == 1) {
              if (style < .3) half_ = vec2(.31, .30);
              else if (style < .52) half_ = vec2(.47, .27);
              else if (style < .76) half_ = vec2(.24, .47);
              else half_ = vec2(.45, .43);
            }
            if (kind == 2) half_ = vec2(.30, .36 - .03 * id.y);
            vec2 px = max(vec2(fwidth(cu), fwidth(cv)), vec2(.0001));
            vec2 e = half_ - abs(f - .5);
            vec2 cover = clamp(e / px + .5, 0., 1.);
            float win = cover.x * cover.y * valid;
            float far = smoothstep(.28, .85, max(px.x, px.y));
            float area = 4. * half_.x * half_.y;
            win = mix(win, area * valid, far);
            // plaster frame and ink line around each window
            vec2 frame = clamp((e + .085) / px + .5, 0., 1.);
            float around = frame.x * frame.y * valid * (1. - far);
            base = mix(base, kind == 2 || kind == 3 ? vec3(1., .98, .92) : vTint * .84, around);

            // glass: sky colour with diagonal comic streaks
            float roll = hash21(id + seed * 311.);
            vec3 refl = reflect(-viewDir, n);
            vec3 glass = mix(vec3(.13, .23, .46), skyColor(vec3(refl.x, abs(refl.y) * .7 + .1, refl.z)), .42);
            float streak = step(.62, fract((f.x + f.y * .8) * 1.1 + roll * 3.)) * (1. - far);
            glass += streak * .10;
            float power = clamp(lightLevel, 0., 1.);
            float on = step(roll, mix(.06, .46, power)) * smoothstep(.25, .75, uNight + roll * .12);
            vec3 lamp = roll < .10 ? vec3(.62, .86, 1.) : roll < .16 ? vec3(1., .62, .74) : vec3(1., .80, .38);
            float onFar = mix(on, mix(.06, .46, power) * smoothstep(.25, .75, uNight), far);
            vec3 pane = mix(glass, lamp * 1.02, onFar);
            base = mix(base, pane, win);
            glow = win * onFar * (.55 + .45 * power);

            // ground floor: striped awnings, doors, shop light
            if (kind == 0 || kind == 1) {
              float shop = step(v, 4.6) * step(.4, v) * (1. - far);
              float stripe = step(.5, fract(u * .42));
              vec3 awning = mix(vec3(1., .97, .88), mix(vec3(.85, .17, .16), vec3(0., .66, .91), step(.5, fract(seed * 3.7))), stripe);
              base = mix(base, awning, shop * step(3.3, v));
              float door = shop * step(v, 3.2);
              base = mix(base, mix(vec3(.16, .22, .40), vec3(1., .82, .46), uNight * power), door * step(.12, fract(u * .21)));
              glow = max(glow, door * uNight * power * .7 * step(.12, fract(u * .21)));
              float cornice = smoothstep(.4, .2, abs(v - 4.8));
              base = mix(base, vec3(1., .97, .88), cornice * (1. - far));
              if (style > .3 && style < .52) base = mix(base, base * .93, step(.5, fract(cv * .5)) * (1. - win));
            }
            if (kind == 2) {
              float door = step(abs(u - (fract(seed * 9.) - .5) * width * .5), .75) * step(v, 3.0);
              base = mix(base, mix(vec3(.16, .36, .30), vec3(.62, .16, .16), step(.5, fract(seed * 21.))), door);
              float band = smoothstep(.24, .12, abs(v - height * .74));
              base = mix(base, vec3(1., .98, .92), band * step(.5, vObjN.z));
            }
          }
          occlusion = mix(.62, 1., smoothstep(0., 26., v));
        }

        float shadow = getShadowMask();
        vec3 col = paintLight(base, n, shadow, occlusion);
        col = mix(col, base * (1. + glow * .10), glow);
        col = applyFog(col, vWorld, cameraPosition);
        gl_FragColor = vec4(col, 1.);
      }`,
  })
}

const m = new Matrix4()
const q = new Quaternion()
const Y = new Vector3(0, 1, 0)

export interface City {
  group: Group
  dispose(): void
}

export function createCity(layout: WorldLayout, quality: { trees: number; treeDetail: number }): City {
  const group = new Group()
  const disposables: Array<{ dispose(): void }> = []

  // -- buildings: one instanced draw call per silhouette ----------------------
  const facade = facadeMaterial()
  disposables.push(facade)
  const buckets = new Map<string, Building[]>()
  for (const b of layout.buildings) {
    const variant = ['box', 'deco', 'round', 'gable'].includes(b.kind) ? b.variant : 0
    const key = `${b.kind}:${variant}`
    const list = buckets.get(key)
    if (list) list.push(b)
    else buckets.set(key, [b])
  }
  const color = new Color()
  for (const [key, list] of buckets) {
    const [kind, variant] = key.split(':') as [BuildingKind, string]
    const geometry = shapeFor(kind, Number(variant))
    const info = new Float32Array(list.length * 4)
    const mesh = new InstancedMesh(geometry, facade, list.length)
    list.forEach((b, i) => {
      m.compose(new Vector3(b.x, b.y, b.z), q.setFromAxisAngle(Y, b.rot), new Vector3(b.w, b.h, b.d))
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, color.setHex(b.color))
      info.set([b.seed, b.district, KIND_ID[b.kind], b.y], i * 4)
    })
    geometry.setAttribute('aInfo', new InstancedBufferAttribute(info, 4))
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    group.add(mesh)
    disposables.push(geometry, mesh)
  }

  // -- trees --------------------------------------------------------------------
  const sway = `
    float swing = sin(uTime * 1.3 + instanceMatrix[3].x * .07 + instanceMatrix[3].z * .05);
    transformed.xz += vec2(swing, swing * .6) * .035 * position.y * position.y * .12;`
  const leafy = paint({ vertexPaint: true, vertexCode: sway })
  disposables.push(leafy)
  const treeShapes = [
    new Sculpt()
      .pillar(0.32, 0.5, 3, 0x7a4b32, 0, 0, 0, 6)
      .rock(2.6, 0x4fae52, { at: [0, 5, 0], scale: [1, 0.95, 1] }, quality.treeDetail)
      .rock(1.7, 0x6cc85a, { at: [1.1, 6.3, 0.7] }, quality.treeDetail)
      .build(),
    new Sculpt()
      .pillar(0.3, 0.45, 2.4, 0x7a4b32, 0, 0, 0, 6)
      .rock(2.1, 0xff9f4a, { at: [0, 4.6, 0], scale: [1, 1.25, 1] }, quality.treeDetail)
      .rock(1.3, 0xffc05a, { at: [-0.9, 5.8, -0.4] }, quality.treeDetail)
      .build(),
    new Sculpt()
      .pillar(0.3, 0.45, 2, 0x6a4030, 0, 0, 0, 6)
      .cone(2.6, 4.4, 0x2f8a5b, 0, 1.6, 0, 8)
      .cone(2.0, 3.8, 0x3aa068, 0, 4.0, 0, 8)
      .cone(1.3, 3.0, 0x4cb878, 0, 6.2, 0, 8)
      .build(),
  ]
  treeShapes.forEach((geometry, kind) => {
    const list = layout.trees.filter((t, i) => t.kind === kind && (i * 0.618) % 1 < quality.trees)
    const mesh = new InstancedMesh(geometry, leafy, Math.max(1, list.length))
    mesh.count = list.length
    list.forEach((t, i) => {
      m.compose(new Vector3(t.x, t.y - 0.3, t.z), q.setFromAxisAngle(Y, (t.x * 7 + t.z) % 6.28), new Vector3(t.s, t.s * (0.9 + ((t.x * 3.7) % 1) * 0.2), t.s))
      mesh.setMatrixAt(i, m)
    })
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    group.add(mesh)
    disposables.push(geometry, mesh)
  })

  // -- street lamps: the first thing the diary switches on ------------------------
  const lampGeometry = new Sculpt()
    .pillar(0.14, 0.2, 7, 0x2a2f4a, 0, 0, 0, 6)
    .ball(0.85, 0xffe08a, { at: [0, 7.4, 0] }, 8, 1)
    .build()
  const lampMaterial = paint({
    vertexPaint: true,
    vertexPars: 'attribute float aDistrict; varying float vDistrict;',
    vertexCode: 'vDistrict = aDistrict;',
    fragmentPars: 'varying float vDistrict;',
    surfaceCode: 'glowAmount *= .25 + uNight * 1.5 * uDistrictLight[int(vDistrict + .5)];',
  })
  const lamps = new InstancedMesh(lampGeometry, lampMaterial, Math.max(1, layout.lamps.length))
  const districts = new Float32Array(layout.lamps.length)
  layout.lamps.forEach((l, i) => {
    lamps.setMatrixAt(i, m.makeTranslation(l.x, l.y, l.z))
    districts[i] = l.district
  })
  lampGeometry.setAttribute('aDistrict', new InstancedBufferAttribute(districts, 1))
  lamps.computeBoundingSphere()
  group.add(lamps)
  disposables.push(lampGeometry, lampMaterial, lamps)

  return {
    group,
    dispose() {
      disposables.forEach((d) => d.dispose())
    },
  }
}

/** Low-poly ball used by several instanced effects. */
export const makeBall = (detail: number): IcosahedronGeometry => new IcosahedronGeometry(1, detail)
