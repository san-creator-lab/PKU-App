import { Color, ColorManagement, DataTexture, LinearFilter, RedFormat, RepeatWrapping, UnsignedByteType, Vector3, Vector4 } from 'three'
import { clamp01, lerp, noise2, smoothstep } from '../sim/math'

/**
 * The whole flight view is painted in display space: a hex value in code is
 * the exact ink on screen, like the rest of the comic theme. Colour management
 * only exists to simulate light physically, which a comic does not do.
 */
ColorManagement.enabled = false

export type Weather = 'helder' | 'bewolkt' | 'storm'

interface Mood {
  hour: number
  top: number
  mid: number
  horizon: number
  sun: number
  light: number
  shade: number
  fog: number
  night: number
  /** Sun elevation in degrees (the moon takes over at night). */
  elevation: number
  azimuth: number
}

/** Key frames through the day. The city follows the real clock. */
const MOODS: Mood[] = [
  { hour: 0, top: 0x0c1020, mid: 0x1d2a52, horizon: 0x3a4a86, sun: 0xdfe8ff, light: 0x8ea4e6, shade: 0x39427e, fog: 0x2a3766, night: 1, elevation: 44, azimuth: 214 },
  { hour: 5, top: 0x141b3c, mid: 0x3b3f7a, horizon: 0xb06c8e, sun: 0xffe3c4, light: 0xa89ad8, shade: 0x4a4686, fog: 0x6a5a92, night: 0.85, elevation: 20, azimuth: 80 },
  { hour: 7, top: 0x3d7fd0, mid: 0x8fc4ea, horizon: 0xffd7a0, sun: 0xfff0b0, light: 0xffeccb, shade: 0x8a86c4, fog: 0xf0d2b4, night: 0.12, elevation: 24, azimuth: 96 },
  { hour: 10, top: 0x0b8fd8, mid: 0x4fbdf0, horizon: 0xcdeefb, sun: 0xfff6c8, light: 0xfffaf0, shade: 0x8c93d2, fog: 0xc4e6f6, night: 0, elevation: 46, azimuth: 132 },
  { hour: 13, top: 0x008bd6, mid: 0x3fb8f0, horizon: 0xc2ecfc, sun: 0xfffbe0, light: 0xffffff, shade: 0x8a94d6, fog: 0xbfe8f9, night: 0, elevation: 55, azimuth: 180 },
  { hour: 16, top: 0x1b86cf, mid: 0x6cc0ea, horizon: 0xffe7ba, sun: 0xffe9a0, light: 0xfff1d2, shade: 0x8a85c8, fog: 0xf1e0c4, night: 0.02, elevation: 34, azimuth: 232 },
  { hour: 18.2, top: 0x4a4fa6, mid: 0xc86f9c, horizon: 0xffb34d, sun: 0xffd860, light: 0xffc48a, shade: 0x6a5aa8, fog: 0xf0a070, night: 0.35, elevation: 14, azimuth: 256 },
  { hour: 19.8, top: 0x1f2a63, mid: 0x5a4a9a, horizon: 0xe8708a, sun: 0xffe0d0, light: 0xb79be0, shade: 0x473f88, fog: 0x7c5a98, night: 0.8, elevation: 24, azimuth: 262 },
  { hour: 21.5, top: 0x0f1530, mid: 0x25336a, horizon: 0x4a5796, sun: 0xe6edff, light: 0x97abea, shade: 0x3a4482, fog: 0x303f74, night: 1, elevation: 40, azimuth: 226 },
  { hour: 24, top: 0x0c1020, mid: 0x1d2a52, horizon: 0x3a4a86, sun: 0xdfe8ff, light: 0x8ea4e6, shade: 0x39427e, fog: 0x2a3766, night: 1, elevation: 44, azimuth: 214 },
]

function noiseTexture(size = 128): DataTexture {
  const data = new Uint8Array(size * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0
      let amp = 0.5
      for (let o = 0; o < 4; o++) {
        const f = 4 << o
        const u = (x / size) * f
        const w = (y / size) * f
        // blend opposite edges so the texture tiles
        const bx = x / size
        const by = y / size
        const n =
          noise2(u + o * 31, w + o * 17) * (1 - bx) * (1 - by) +
          noise2(u - f + o * 31, w + o * 17) * bx * (1 - by) +
          noise2(u + o * 31, w - f + o * 17) * (1 - bx) * by +
          noise2(u - f + o * 31, w - f + o * 17) * bx * by
        v += n * amp
        amp *= 0.5
      }
      data[y * size + x] = Math.round(clamp01((v - 0.22) * 1.9) * 255)
    }
  }
  const tex = new DataTexture(data, size, size, RedFormat, UnsignedByteType)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.magFilter = tex.minFilter = LinearFilter
  tex.needsUpdate = true
  return tex
}

/** Uniforms shared by reference between every material in the scene. */
export const env = {
  uTime: { value: 0 },
  uSunDir: { value: new Vector3(0.4, 0.8, 0.3) },
  uSun: { value: new Color(0xffffff) },
  uLight: { value: new Color(0xffffff) },
  uShade: { value: new Color(0x8a94d6) },
  uFog: { value: new Color(0xbfe8f9) },
  uTop: { value: new Color(0x008bd6) },
  uMid: { value: new Color(0x3fb8f0) },
  uHorizon: { value: new Color(0xc2ecfc) },
  uNight: { value: 0 },
  uStorm: { value: 0 },
  uFlash: { value: 0 },
  uFogRange: { value: new Vector4(420, 3300, 0.0016, 1) },
  uDot: { value: 5 },
  /** How brightly each district's windows burn (0..1), fed by the diary. */
  uDistrictLight: { value: [1, 1, 1, 1, 1, 0.2] },
  uNoise: { value: noiseTexture() },
}

const c1 = new Color()
const c2 = new Color()

export function setTimeOfDay(hour: number, weather: Weather = 'helder'): void {
  const h = ((hour % 24) + 24) % 24
  let i = 0
  while (i < MOODS.length - 2 && MOODS[i + 1].hour <= h) i++
  const a = MOODS[i]
  const b = MOODS[i + 1]
  const t = smoothstep(0, 1, (h - a.hour) / (b.hour - a.hour))
  const mix = (target: Color, x: number, y: number): void => {
    target.copy(c1.setHex(x)).lerp(c2.setHex(y), t)
  }
  mix(env.uTop.value, a.top, b.top)
  mix(env.uMid.value, a.mid, b.mid)
  mix(env.uHorizon.value, a.horizon, b.horizon)
  mix(env.uSun.value, a.sun, b.sun)
  mix(env.uLight.value, a.light, b.light)
  mix(env.uShade.value, a.shade, b.shade)
  mix(env.uFog.value, a.fog, b.fog)
  env.uNight.value = lerp(a.night, b.night, t)

  const el = (lerp(a.elevation, b.elevation, t) * Math.PI) / 180
  const az = (lerp(a.azimuth, b.azimuth, t) * Math.PI) / 180
  env.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize()

  const storm = weather === 'storm' ? 1 : weather === 'bewolkt' ? 0.4 : 0
  env.uStorm.value = storm
  if (storm > 0) {
    const grey = c1.setHex(0x2b2f55)
    env.uTop.value.lerp(grey, storm * 0.75)
    env.uMid.value.lerp(c1.setHex(0x4a4f86), storm * 0.7)
    env.uHorizon.value.lerp(c1.setHex(0x9a93c4), storm * 0.6)
    env.uFog.value.lerp(c1.setHex(0x6d6ba4), storm * 0.7)
    env.uLight.value.lerp(c1.setHex(0xa9a8dc), storm * 0.7)
    env.uShade.value.lerp(c1.setHex(0x565598), storm * 0.6)
    env.uNight.value = Math.max(env.uNight.value, storm * 0.55)
  }
}

/** Real local time as a decimal hour. */
export function clockHour(now = new Date()): number {
  return now.getHours() + now.getMinutes() / 60
}
