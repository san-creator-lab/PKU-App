import { BackSide, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import { mulberry32, TAU } from '../sim/math'
import { env } from './env'
import { PAINT_PARS } from './glsl'
import { paint } from './paint'

/** Painted dome: flat colour bands, a radiating comic sun, stars and a moon. */
export function createSky(): Mesh {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: { ...env },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      ${PAINT_PARS}
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = skyColor(d);
        float day = 1. - uNight;
        // sunburst: the same rays that sit behind the hero on Basis
        vec3 s = uSunDir;
        vec3 side = normalize(cross(s, vec3(0., 1., 0.)));
        vec3 up = cross(side, s);
        float c = dot(d, s);
        vec2 q = vec2(dot(d, side), dot(d, up));
        float ang = atan(q.y, q.x);
        float ray = smoothstep(-.06, .06, sin(ang * 12. + uTime * .05));
        float reach = smoothstep(.45, .985, c) * (1. - uStorm);
        col = mix(col, mix(col, uSun, .55), ray * reach * mix(.5, .16, uNight));
        float r = length(q);
        float disc = step(0., c);
        float sun = smoothstep(.074, .071, r) * disc;
        float halo = smoothstep(.092, .088, r) * disc;
        vec3 sunFace = mix(vec3(1., .84, .04) * 1.35, vec3(.93, .96, 1.) * 1.15, smoothstep(.5, .8, uNight));
        col = mix(col, vec3(1.), halo * .55 * (1. - uStorm));
        col = mix(col, sunFace, sun * (1. - uStorm * .8));
        // moon craters
        float crater = smoothstep(.016, .013, length(q - vec2(.02, .018))) + smoothstep(.011, .008, length(q + vec2(.026, .004))) + smoothstep(.008, .006, length(q - vec2(-.008, .032)));
        col = mix(col, vec3(.72, .78, .94), clamp(crater, 0., 1.) * sun * smoothstep(.6, .9, uNight));
        // stars
        if (uNight > .2 && d.y > 0.) {
          vec2 g = vec2(atan(d.z, d.x) * 26., d.y * 34.);
          vec2 id = floor(g);
          vec2 f = fract(g) - .5;
          float h = hash21(id);
          vec2 o = vec2(hash21(id + 7.) - .5, hash21(id + 13.) - .5) * .6;
          vec2 e = abs(f - o);
          float twinkle = .6 + .4 * sin(uTime * 2. + h * 60.);
          float size = mix(.05, .16, fract(h * 17.));
          float star = smoothstep(size, 0., e.x + e.y + 5. * e.x * e.y) * step(.62, h);
          col += star * twinkle * smoothstep(.2, .9, uNight) * smoothstep(.02, .25, d.y) * (1. - uStorm);
        }
        // printed dots fade the horizon band
        float band = smoothstep(.34, .0, d.y) * .5;
        col = mix(col, mix(col, uHorizon * 1.05, .6), printDots(band * .55) * .5);
        // high streak clouds
        vec2 cp = d.xz / max(d.y + .12, .05);
        float n = texture2D(uNoise, cp * vec2(.045, .10) + uTime * .0016).r;
        float streak = smoothstep(.60, .64, n) * smoothstep(.05, .22, d.y) * smoothstep(.95, .4, d.y);
        col = mix(col, mix(uHorizon, vec3(1.), .55 * day + .12), streak * mix(.42, .16, uNight));
        col += uFlash * vec3(.75, .8, 1.) * (.4 + .6 * n);
        gl_FragColor = vec4(col, 1.);
      }`,
  })
  const mesh = new Mesh(new SphereGeometry(10, 40, 24), material)
  mesh.frustumCulled = false
  mesh.renderOrder = -100
  return mesh
}

export interface Clouds {
  group: Group
  update(dt: number, cameraX: number, cameraZ: number): void
  /** Density of cloud around a point (0..1), used for the fly-through effect. */
  densityAt(x: number, y: number, z: number): number
  dispose(): void
}

/** Fat puffy comic clouds you can fly straight through. */
export function createClouds(count: number, detail: number): Clouds {
  const rnd = mulberry32(4242)
  interface Puff { x: number; y: number; z: number; r: number; sy: number }
  const puffs: Puff[] = []
  const cluster = (x: number, y: number, z: number, size: number, n: number): void => {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1) - 0.5
      const r = size * (0.55 + 0.45 * Math.cos(t * Math.PI)) * (0.75 + rnd() * 0.4)
      puffs.push({ x: x + t * size * 3.4, y: y + r * 0.28 + rnd() * size * 0.2, z: z + (rnd() - 0.5) * size * 1.3, r, sy: 0.72 })
    }
  }
  for (let i = 0; i < count; i++) {
    const a = rnd() * TAU
    const r = 300 + Math.sqrt(rnd()) * 1500
    cluster(Math.cos(a) * r, 250 + rnd() * 210, Math.sin(a) * r, 26 + rnd() * 34, 4 + Math.floor(rnd() * 3))
  }
  // collar of clouds around the Wolkenpiek
  const collar = Math.round(count * 0.62)
  for (let i = 0; i < collar; i++) {
    const a = (i / collar) * TAU
    const r = 250 + rnd() * 90
    cluster(120 + Math.cos(a) * r, 196 + rnd() * 44, -880 + Math.sin(a) * r, 24 + rnd() * 20, 4)
  }

  const material = paint({
    color: 0xffffff,
    surfaceCode: `
      base = mix(base, uHorizon * 1.04, .16);
      occlusion = mix(.55, 1., smoothstep(-.7, .2, n.y));`,
  })
  const geometry = new IcosahedronGeometry(1, detail)
  const mesh = new InstancedMesh(geometry, material, puffs.length)
  const m = new Matrix4()
  const q = new Quaternion()
  puffs.forEach((p, i) => {
    m.compose(new Vector3(p.x, p.y, p.z), q, new Vector3(p.r, p.r * p.sy, p.r))
    mesh.setMatrixAt(i, m)
  })
  mesh.computeBoundingSphere()
  mesh.frustumCulled = false
  const group = new Group()
  group.add(mesh)

  return {
    group,
    update() {
      group.position.y = Math.sin(env.uTime.value * 0.12) * 3
    },
    densityAt(x, y, z) {
      let best = 0
      for (const p of puffs) {
        const dx = x - p.x
        const dy = (y - p.y - group.position.y) / p.sy
        const dz = z - p.z
        const d2 = dx * dx + dy * dy + dz * dz
        if (d2 < p.r * p.r) best = Math.max(best, 1 - Math.sqrt(d2) / p.r)
      }
      return best
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      mesh.dispose()
    },
  }
}
