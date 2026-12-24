import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DataTexture,
  Group,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  RedFormat,
  RingGeometry,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
} from 'three'
import { DataUtils } from 'three'
import {
  BASE,
  BRIDGE,
  CHANNEL,
  coastDistance,
  DISTRICTS,
  districtById,
  inlandWater,
  terrainHeight,
  type WorldLayout,
} from '../sim/layout'
import { clamp, fbm, mulberry32, TAU } from '../sim/math'
import { env } from './env'
import { FRAGMENT_COMMON, VERTEX_COMMON, VERTEX_PROJECT } from './glsl'

/** The painted map covers a square of this many metres around the origin. */
export const MAP_SPAN = 2760
const HALF = MAP_SPAN / 2

/**
 * Paints the city plan like a comic colourist: streets, quays, tulip fields,
 * squares and paths. Doubles as the 2D city map in the menus.
 */
export function paintCityMap(layout: WorldLayout, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const k = size / MAP_SPAN
  const px = (v: number): number => (v + HALF) * k
  const rnd = mulberry32(77)

  // 1. land tones from the height field
  const low = 460
  const tone = document.createElement('canvas')
  tone.width = tone.height = low
  const tctx = tone.getContext('2d')!
  const img = tctx.createImageData(low, low)
  const tower = districtById('toren_duister')
  for (let j = 0; j < low; j++) {
    for (let i = 0; i < low; i++) {
      const x = ((i + 0.5) / low) * MAP_SPAN - HALF
      const z = ((j + 0.5) / low) * MAP_SPAN - HALF
      const coast = coastDistance(x, z)
      const h = coast > -10 ? terrainHeight(x, z) : 0
      const n = fbm(x * 0.012, z * 0.012, 3)
      let r = 126 + n * 34
      let g = 198 + n * 24
      let b = 96 + n * 24
      const onTower = Math.hypot(x - tower.x, z - tower.z) < 300
      if (onTower) {
        r = 74 + n * 40
        g = 62 + n * 34
        b = 104 + n * 40
      } else if (h > 250) {
        r = g = 250
        b = 255
      } else if (h > 190 + n * 60) {
        r = 226
        g = 232
        b = 246
      } else if (h > 92 + n * 60) {
        r = 156 + n * 30
        g = 146 + n * 24
        b = 160 + n * 26
      } else if (coast < 34 + n * 26) {
        r = 248
        g = 226
        b = 164
      }
      const o = (j * low + i) * 4
      img.data[o] = r
      img.data[o + 1] = g
      img.data[o + 2] = b
      img.data[o + 3] = 255
    }
  }
  tctx.putImageData(img, 0, 0)
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(tone, 0, 0, size, size)

  const disc = (x: number, z: number, r: number, color: string): void => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(px(x), px(z), r * k, 0, TAU)
    ctx.fill()
  }
  const strokePath = (pts: ReadonlyArray<readonly [number, number]>, w: number, color: string, dash: number[] = []): void => {
    ctx.strokeStyle = color
    ctx.lineWidth = w * k
    ctx.setLineDash(dash.map((d) => d * k))
    ctx.lineCap = dash.length ? 'butt' : 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    pts.forEach(([x, z], i) => (i ? ctx.lineTo(px(x), px(z)) : ctx.moveTo(px(x), px(z))))
    ctx.stroke()
    ctx.setLineDash([])
  }
  const ringRoad = (r: number, w: number, color: string, dash: number[] = []): void => {
    ctx.strokeStyle = color
    ctx.lineWidth = w * k
    ctx.setLineDash(dash.map((d) => d * k))
    ctx.beginPath()
    ctx.arc(px(0), px(0), r * k, 0, TAU)
    ctx.stroke()
    ctx.setLineDash([])
  }

  // 2. tulip fields: long bright stripes in the open land
  const tulips = ['#D92B2A', '#FFD60A', '#FF8FB1', '#8B5CF6', '#FF9F1C', '#FFFFFF']
  const field = (x: number, z: number, w: number, d: number, rot: number): void => {
    if (coastDistance(x, z) < Math.max(w, d) * 0.62 || inlandWater(x, z) < 40) return
    ctx.save()
    ctx.translate(px(x), px(z))
    ctx.rotate(rot)
    ctx.fillStyle = '#5FA84E'
    ctx.fillRect((-w / 2 - 3) * k, (-d / 2 - 3) * k, (w + 6) * k, (d + 6) * k)
    const rows = Math.floor(d / 7)
    for (let i = 0; i < rows; i++) {
      ctx.fillStyle = tulips[Math.floor(i / 2) % tulips.length]
      ctx.fillRect((-w / 2) * k, (-d / 2 + i * 7 + 1) * k, w * k, 4.6 * k)
    }
    ctx.restore()
  }
  field(-690, 640, 170, 110, 0.5)
  field(-560, 760, 150, 100, 0.5)
  field(-860, -120, 160, 120, -0.2)
  field(-700, -330, 150, 110, -0.5)
  field(700, -330, 170, 110, 0.35)
  field(860, -190, 130, 100, 0.1)
  field(690, 560, 120, 84, -0.6)

  // 3. paved districts
  disc(0, 0, 384, '#E8DDC2')
  ctx.fillStyle = '#D9CDB2'
  ctx.fillRect(px(CHANNEL.x - CHANNEL.half - 260), px(612), (2 * CHANNEL.half + 520) * k, 420 * k)
  disc(-790, 250, 176, '#D7CBB4')
  disc(BASE.x, BASE.z, 58, '#F3E6C2')

  // 4. streets: ink edge, asphalt, dashed centre line
  const roads: Array<ReadonlyArray<readonly [number, number]>> = [
    [[-1010, 0], [1000, 0]],
    [[0, -520], [0, 1010]],
    [[-790, 60], [-560, 0]],
    [[0, 560], [BASE.x, 560]],
    [[0, BRIDGE.z], [BRIDGE.x0, BRIDGE.z]],
    [[BRIDGE.x1, BRIDGE.z], [640, 700], [790, 520]],
    [[790, 520], [800, 0]],
  ]
  const suburbRings = [500, 547, 601, 655, 709, 763, 817, 871, 925, 979]
  const cast: Array<[number, string, number[]]> = [
    [1, 'rgba(20,20,20,.55)', []],
    [0, '#7C7F98', []],
  ]
  // streets stop where the mountain and the storm island begin
  const peak = districtById('wolkenpiek')
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, size, size)
  ctx.moveTo(px(peak.x + 372), px(peak.z))
  ctx.arc(px(peak.x), px(peak.z), 372 * k, 0, TAU, true)
  ctx.moveTo(px(tower.x + 330), px(tower.z))
  ctx.arc(px(tower.x), px(tower.z), 330 * k, 0, TAU, true)
  ctx.clip('evenodd')
  for (const [extra, color] of cast) {
    for (const r of suburbRings) ringRoad(r, 9 + extra * 2.4, color)
    ringRoad(446, 9 + extra * 2.4, color)
    for (const road of roads) strokePath(road, 22 + extra * 3, color)
    ctx.save()
    ctx.beginPath()
    ctx.arc(px(0), px(0), 372 * k, 0, TAU)
    ctx.clip()
    for (let g = -4; g <= 5; g++) {
      const c = g * 92 - 46
      strokePath([[c, -380], [c, 380]], 17 + extra * 3, color)
      strokePath([[-380, c], [380, c]], 17 + extra * 3, color)
    }
    ctx.restore()
  }
  for (const road of roads) strokePath(road, 1, '#FFF8DC', [7, 7])
  for (const r of suburbRings) ringRoad(r, 0.8, 'rgba(255,248,220,.8)', [5, 8])
  ctx.restore()
  ctx.save()
  ctx.beginPath()
  ctx.arc(px(0), px(0), 372 * k, 0, TAU)
  ctx.clip()
  for (let g = -4; g <= 5; g++) {
    const c = g * 92 - 46
    strokePath([[c, -380], [c, 380]], 0.9, '#FFF8DC', [6, 7])
    strokePath([[-380, c], [380, c]], 0.9, '#FFF8DC', [6, 7])
    for (let h = -4; h <= 5; h++) {
      const o = h * 92 - 46
      ctx.fillStyle = '#7C7F98'
      ctx.fillRect(px(c - 8.5), px(o - 8.5), 17 * k, 17 * k)
      ctx.fillStyle = '#FFF8DC'
      for (let s = -3; s <= 3; s++) {
        ctx.fillRect(px(c + s * 2.4 - 0.6), px(o - 13), 1.3 * k, 3.6 * k)
        ctx.fillRect(px(c + s * 2.4 - 0.6), px(o + 9.4), 1.3 * k, 3.6 * k)
        ctx.fillRect(px(c - 13), px(o + s * 2.4 - 0.6), 3.6 * k, 1.3 * k)
        ctx.fillRect(px(c + 9.4), px(o + s * 2.4 - 0.6), 3.6 * k, 1.3 * k)
      }
    }
  }
  ctx.restore()

  // 5. Kometenplein: a comet star laid in the pavement
  disc(0, 0, 74, '#FFF8DC')
  ctx.strokeStyle = '#141414'
  ctx.lineWidth = 2 * k
  ctx.beginPath()
  ctx.arc(px(0), px(0), 72 * k, 0, TAU)
  ctx.stroke()
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU
    ctx.fillStyle = i % 2 ? '#8B5CF6' : '#FFD60A'
    ctx.beginPath()
    ctx.moveTo(px(0), px(0))
    ctx.arc(px(0), px(0), 68 * k, a, a + TAU / 48)
    ctx.closePath()
    ctx.fill()
  }
  disc(0, 0, 30, '#FFF8DC')
  star(ctx, px(0), px(0), 28 * k, 12 * k, 5, '#D92B2A')

  // 6. park: lawns, winding paths, maze, football field
  const park = districtById('parkweide')
  disc(park.x, park.z, 300, 'rgba(118,208,104,.55)')
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU
    const r = Math.sqrt(rnd()) * 280
    disc(park.x + Math.cos(a) * r, park.z + Math.sin(a) * r, 14 + rnd() * 26, 'rgba(160,226,120,.5)')
  }
  const loop: Array<[number, number]> = []
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * TAU
    const r = 210 + 34 * Math.sin(a * 5)
    loop.push([park.x + Math.cos(a) * r, park.z + Math.sin(a) * r])
  }
  strokePath(loop, 8, '#F3DFA8')
  strokePath([[park.x - 200, park.z - 60], [park.x - 40, park.z - 10], [park.x + 110, park.z - 100], [park.x + 210, park.z + 30]], 7, '#F3DFA8')
  ctx.fillStyle = '#4E9E52'
  ctx.fillRect(px(592), px(260), 96 * k, 80 * k)
  ctx.fillStyle = '#58B84F'
  ctx.fillRect(px(930), px(110), 92 * k, 58 * k)
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.2 * k
  ctx.strokeRect(px(934), px(114), 84 * k, 50 * k)
  ctx.beginPath()
  ctx.moveTo(px(976), px(114))
  ctx.lineTo(px(976), px(164))
  ctx.moveTo(px(984), px(139))
  ctx.arc(px(976), px(139), 8 * k, 0, TAU)
  ctx.stroke()

  // 7. harbour markings and the hero's landing star
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#FFD60A' : '#141414'
      ctx.fillRect(px(CHANNEL.x + side * (CHANNEL.half + 8) - 2), px(640 + i * 48), 4 * k, 24 * k)
    }
  }
  star(ctx, px(BASE.x), px(BASE.z + 44), 9 * k, 4 * k, 5, '#D92B2A')

  // 8. a lit pool of paint under every street lamp keeps nights friendly
  ctx.globalAlpha = 0.16
  for (const lamp of layout.lamps) disc(lamp.x, lamp.z, 7, '#FFF1B8')
  ctx.globalAlpha = 1
  return canvas
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r1: number, r2: number, points: number, color: string): void {
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * TAU - Math.PI / 2
    const r = i % 2 ? r2 : r1
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
  }
  ctx.closePath()
  ctx.fill()
}

/** Signed distance to water in metres: crisp shorelines and foam from one lookup. */
function waterField(size: number): DataTexture {
  const data = new Uint16Array(size * size)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size) * MAP_SPAN - HALF
      const z = ((j + 0.5) / size) * MAP_SPAN - HALF
      const d = Math.min(coastDistance(x, z), inlandWater(x, z))
      data[j * size + i] = DataUtils.toHalfFloat(clamp(d, -60, 60))
    }
  }
  const tex = new DataTexture(data, size, size, RedFormat, HalfFloatType)
  tex.magFilter = tex.minFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

function groundMaterial(map: CanvasTexture, water: DataTexture): ShaderMaterial {
  return new ShaderMaterial({
    lights: true,
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.lights),
      ...env,
      uMap: { value: map },
      uWater: { value: water },
    },
    vertexShader: /* glsl */ `
      ${VERTEX_COMMON}
      void main() {
        vec3 transformed = position;
        vec3 objectNormal = normal;
        ${VERTEX_PROJECT}
      }`,
    fragmentShader: /* glsl */ `
      ${FRAGMENT_COMMON}
      uniform sampler2D uMap;
      uniform sampler2D uWater;
      void main() {
        vec2 uv = vWorld.xz / ${MAP_SPAN.toFixed(1)} + .5;
        bool inside = uv.x > .002 && uv.y > .002 && uv.x < .998 && uv.y < .998;
        float sd = inside ? texture2D(uWater, uv).r : -60.;
        vec3 n = normalize(vNormalW);
        float shadow = getShadowMask();
        float cloud = smoothstep(.52, .62, texture2D(uNoise, vWorld.xz * .00042 + uTime * .0011).r) * (1. - uNight * .7);
        vec3 col;
        float aa = max(fwidth(sd), .05);
        float land = smoothstep(-aa, aa, sd);
        vec3 landCol = vec3(0.);
        if (land > 0.) {
          vec3 base = inside ? texture2D(uMap, uv).rgb : vec3(.97, .88, .64);
          float grain = texture2D(uNoise, vWorld.xz * .021).r;
          base *= .95 + .1 * step(.55, grain);
          landCol = paintLight(base, n, shadow * (1. - cloud * .5), 1.);
          // ink the quay
          float quay = smoothstep(1.7 + aa, 1.1, sd);
          landCol = mix(landCol, vec3(.08) + landCol * .12, quay * smoothstep(9., 2., aa));
        }
        vec3 waterCol = vec3(0.);
        if (land < 1.) {
          float depth = clamp(-sd / 60., 0., 1.);
          vec3 view = normalize(vWorld - cameraPosition);
          float dist = length(vWorld - cameraPosition);
          vec2 p = vWorld.xz;
          float n1 = texture2D(uNoise, p * .0062 + vec2(uTime * .008, uTime * .003)).r;
          float n2 = texture2D(uNoise, p * .0145 - vec2(uTime * .006, uTime * .011)).r;
          vec3 shallow = mix(vec3(.22, .80, .86), uMid, .25);
          vec3 deep = mix(vec3(.02, .47, .78), uTop, .35);
          waterCol = mix(shallow, deep, smoothstep(.08, .8, depth + n1 * .18)) * mix(vec3(1.), uLight, .75);
          waterCol = mix(waterCol, waterCol * uShade * 1.05, uNight * .55);
          // two flat tones, like a colourist would lay them
          float band = smoothstep(.5, .52, n1 * .55 + n2 * .5);
          waterCol = mix(waterCol, waterCol * 1.16 + .03, band * .8);
          // sky mirror at grazing angles
          vec3 refl = reflect(view, normalize(vec3((n1 - .5) * .22, 1., (n2 - .5) * .22)));
          refl.y = abs(refl.y);
          float fres = pow(1. - max(-view.y, 0.), 4.);
          waterCol = mix(waterCol, skyColor(refl), fres * .62);
          // comic glitter on the sun path
          float glint = pow(max(dot(refl, uSunDir), 0.), 90.);
          waterCol += uSun * step(.42, glint * (n2 * 1.7)) * .75 * (1. - uStorm * .7);
          // wave ticks
          float tick = step(.965, sin(p.x * .20 + sin(p.y * .05 + uTime * .3) * 2.6 + n1 * 9.)) * step(.72, n2) * smoothstep(700., 80., dist);
          waterCol = mix(waterCol, vec3(1.), tick * .42 * (1. - uNight * .6));
          // foam lines that breathe against the shore
          float edge = -sd;
          float wob = (n2 - .5) * 3.4;
          float f1 = smoothstep(1.5, .9, abs(edge - 1.7 - wob * .3));
          float f2 = smoothstep(.8, .3, abs(edge - 6.5 - 2. * sin(uTime * .7) - wob)) * .75;
          float f3 = smoothstep(.6, .2, abs(edge - 12.5 - 2.5 * sin(uTime * .55 + 1.) - wob * 1.4)) * .45;
          float foam = max(f1, max(f2, f3)) * smoothstep(1300., 300., dist) * (1. - uNight * .45);
          waterCol = mix(waterCol, vec3(1.) * mix(vec3(1.), uLight, .5), foam * .85);
          waterCol = mix(waterCol, waterCol * mix(uShade, vec3(1.), .35), (1. - shadow) * .6 + cloud * .12);
          waterCol += uFlash * .25;
        }
        col = mix(waterCol, landCol, land);
        gl_FragColor = vec4(applyFog(col, vWorld, cameraPosition), 1.);
      }`,
  })
}

export interface Ground {
  group: Group
  map: HTMLCanvasElement
  dispose(): void
}

export function createGround(layout: WorldLayout, mapSize: number, segments: number): Ground {
  const map = paintCityMap(layout, mapSize)
  const mapTexture = new CanvasTexture(map)
  mapTexture.flipY = false
  mapTexture.generateMipmaps = true
  mapTexture.minFilter = LinearMipmapLinearFilter
  mapTexture.anisotropy = 8
  const water = waterField(700)
  const material = groundMaterial(mapTexture, water)

  // height grid with analytic-ish normals
  const n = segments + 1
  const pos = new Float32Array(n * n * 3)
  const nor = new Float32Array(n * n * 3)
  const heights = new Float32Array(n * n)
  const step = MAP_SPAN / segments
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      heights[j * n + i] = terrainHeight(i * step - HALF, j * step - HALF)
    }
  }
  const at = (i: number, j: number): number => heights[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)]
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const o = (j * n + i) * 3
      pos[o] = i * step - HALF
      pos[o + 1] = at(i, j)
      pos[o + 2] = j * step - HALF
      let nx = at(i - 1, j) - at(i + 1, j)
      let nz = at(i, j - 1) - at(i, j + 1)
      // the gentle quay slope should not read as a shaded cliff
      if (Math.abs(nx) + Math.abs(nz) < 6) {
        nx *= 0.15
        nz *= 0.15
      }
      const len = Math.hypot(nx, 2 * step, nz)
      nor[o] = nx / len
      nor[o + 1] = (2 * step) / len
      nor[o + 2] = nz / len
    }
  }
  const index = new Uint32Array(segments * segments * 6)
  let w = 0
  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * n + i
      index[w++] = a
      index[w++] = a + n
      index[w++] = a + 1
      index[w++] = a + 1
      index[w++] = a + n
      index[w++] = a + n + 1
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(pos, 3))
  geometry.setAttribute('normal', new BufferAttribute(nor, 3))
  geometry.setIndex(new BufferAttribute(index, 1))

  const group = new Group()
  const land = new Mesh(geometry, material)
  land.receiveShadow = true
  land.frustumCulled = false
  group.add(land)

  const seaGeometry = new RingGeometry(HALF * 0.98, 9000, 48, 3)
  seaGeometry.rotateX(-Math.PI / 2)
  const sea = new Mesh(seaGeometry, material)
  sea.position.y = -0.6
  sea.frustumCulled = false
  group.add(sea)

  return {
    group,
    map,
    dispose() {
      geometry.dispose()
      seaGeometry.dispose()
      material.dispose()
      mapTexture.dispose()
      water.dispose()
    },
  }
}

export { DISTRICTS }
