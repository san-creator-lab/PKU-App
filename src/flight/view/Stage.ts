import {
  DirectionalLight,
  LinearSRGBColorSpace,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import { clamp } from '../sim/math'
import { env } from './env'
import { PostPipeline } from './post'

export type Tier = 0 | 1 | 2 | 3

export interface TierSpec {
  name: string
  pixelRatio: number
  shadow: number
  bloom: boolean
  fxaa: boolean
  samples: number
  mapSize: number
  terrain: number
  clouds: number
  cloudDetail: number
  trees: number
  treeDetail: number
  crowd: number
}

export const TIERS: Record<Tier, TierSpec> = {
  0: { name: 'Zuinig', pixelRatio: 1, shadow: 0, bloom: false, fxaa: false, samples: 0, mapSize: 2048, terrain: 120, clouds: 26, cloudDetail: 1, trees: 0.45, treeDetail: 0, crowd: 60 },
  1: { name: 'Normaal', pixelRatio: 1.25, shadow: 1024, bloom: true, fxaa: true, samples: 0, mapSize: 2048, terrain: 150, clouds: 38, cloudDetail: 2, trees: 0.75, treeDetail: 0, crowd: 140 },
  2: { name: 'Hoog', pixelRatio: 1.5, shadow: 2048, bloom: true, fxaa: true, samples: 0, mapSize: 4096, terrain: 190, clouds: 52, cloudDetail: 2, trees: 1, treeDetail: 1, crowd: 240 },
  3: { name: 'Ultra', pixelRatio: 2, shadow: 2048, bloom: true, fxaa: true, samples: 4, mapSize: 4096, terrain: 220, clouds: 64, cloudDetail: 3, trees: 1, treeDetail: 1, crowd: 320 },
}

/** Renderer, camera, sunlight and the resolution governor. */
export class Stage {
  readonly renderer: WebGLRenderer
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(62, 1, 0.35, 5200)
  readonly post: PostPipeline
  readonly sun = new DirectionalLight(0xffffff, 1)
  tier: Tier
  spec: TierSpec
  private scale = 1
  private width = 1
  private height = 1
  private slowFrames = 0
  private fastFrames = 0
  private avg = 1 / 60

  constructor(canvas: HTMLCanvasElement, tier: Tier) {
    this.tier = tier
    this.spec = TIERS[tier]
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    })
    this.renderer.outputColorSpace = LinearSRGBColorSpace
    this.renderer.shadowMap.enabled = this.spec.shadow > 0
    this.renderer.shadowMap.type = PCFShadowMap
    this.renderer.info.autoReset = false
    this.post = new PostPipeline(this.spec)

    this.sun.castShadow = this.spec.shadow > 0
    const size = Math.max(512, this.spec.shadow)
    this.sun.shadow.mapSize.set(size, size)
    const cam = this.sun.shadow.camera
    cam.left = cam.bottom = -130
    cam.right = cam.top = 130
    cam.near = 1
    cam.far = 900
    this.sun.shadow.normalBias = 0.6
    this.sun.shadow.bias = -0.0008
    this.scene.add(this.sun, this.sun.target)
  }

  get maxPixelRatio(): number {
    const device = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
    return Math.min(device, this.spec.pixelRatio)
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.camera.aspect = this.width / this.height
    this.camera.updateProjectionMatrix()
    this.applySize()
  }

  private applySize(): void {
    const ratio = this.maxPixelRatio * this.scale
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(this.width, this.height, false)
    this.post.setSize(Math.max(2, Math.floor(this.width * ratio)), Math.max(2, Math.floor(this.height * ratio)))
    env.uDot.value = Math.max(3, 4.4 * ratio)
  }

  /** Aim the shadow box at the hero, snapped to texels so edges never crawl. */
  aimSun(focus: Vector3): void {
    const dir = env.uSunDir.value
    const texel = 260 / this.sun.shadow.mapSize.x
    const snap = (v: number): number => Math.round(v / (texel * 8)) * texel * 8
    const x = snap(focus.x)
    const y = snap(focus.y)
    const z = snap(focus.z)
    this.sun.target.position.set(x, y, z)
    this.sun.position.set(x + dir.x * 420, y + dir.y * 420, z + dir.z * 420)
    this.sun.target.updateMatrixWorld()
  }

  /**
   * Dynamic resolution: soften the picture before the flight ever stutters.
   * Returns true when even the lowest scale is too slow for this tier.
   */
  govern(dt: number): boolean {
    this.avg += (Math.min(dt, 0.1) - this.avg) * 0.06
    if (this.avg > 1 / 50) {
      this.slowFrames += 1
      this.fastFrames = 0
    } else if (this.avg < 1 / 57) {
      this.fastFrames += 1
      this.slowFrames = 0
    }
    if (this.slowFrames > 45) {
      this.slowFrames = 0
      if (this.scale <= 0.62) return true
      this.scale = clamp(this.scale - 0.12, 0.6, 1)
      this.applySize()
    } else if (this.fastFrames > 420 && this.scale < 1) {
      this.fastFrames = 0
      this.scale = clamp(this.scale + 0.08, 0.6, 1)
      this.applySize()
    }
    return false
  }

  /** Drop or raise effects without rebuilding the city. */
  setTier(tier: Tier): void {
    this.tier = tier
    this.spec = TIERS[tier]
    this.renderer.shadowMap.enabled = this.spec.shadow > 0
    this.sun.castShadow = this.spec.shadow > 0
    this.post.configure(this.spec)
    this.scale = 1
    this.slowFrames = this.fastFrames = 0
    this.avg = 1 / 60
    this.applySize()
  }

  get averageFrame(): number {
    return this.avg
  }

  get resolutionScale(): number {
    return this.scale
  }

  render(): void {
    this.renderer.info.reset()
    this.post.settings.time = env.uTime.value
    this.post.render(this.renderer, this.scene, this.camera, env.uDot.value)
  }

  dispose(): void {
    this.post.dispose()
    this.renderer.dispose()
  }
}
