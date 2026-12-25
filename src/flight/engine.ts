import { Color, Vector3, type WebGLRenderer } from 'three'
import type { FlightAudio } from './audio/FlightAudio'
import { FlightGame, type GameEvent } from './sim/game'
import { idleInput, type Assist, type FlightInput, type HeroAbilities } from './sim/hero'
import { BASE, buildLayout, districtById, DISTRICTS, type WorldLayout } from './sim/layout'
import { clamp, clamp01, damp, lerp, smoothstep, TAU, v3, wrapAngle, type Vec3 } from './sim/math'
import { missionCorridors, type MissionDef, type Weather } from './sim/missions'
import type { GhostTrack } from './store'
import { Actors } from './view/actors'
import { ChaseCamera } from './view/camera'
import { createCity, type City } from './view/city'
import { clockHour, env, setTimeOfDay } from './view/env'
import { Fx, type Trail } from './view/fx'
import { createGround, type Ground } from './view/ground'
import type { Expression } from './view/heroFace'
import { HeroModel, type HeroLook, type PoseName } from './view/heroModel'
import { createLandmarks, type Landmarks } from './view/landmarks'
import { createLife, type CityLife } from './view/life'
import { createClouds, createSky, type Clouds } from './view/sky'
import { Stage, type Tier } from './view/Stage'

export interface CityStatus {
  heroName: string
  streak: number
  stamps: [boolean, boolean, boolean, boolean]
  dayComplete: boolean
  completeDays: number
  /** Stars per district, 0..15 in layout order. */
  districtStars: number[]
}

export interface HudState {
  phase: FlightGame['phase'] | 'menu' | 'replay' | 'photo'
  countdown: number
  time: number
  speed: number
  energy: number
  boosting: boolean
  progress: number
  total: number
  combo: number
  hearts: number
  maxHearts: number
  shield: number
  superCharges: number
  meter: number
  lap: number
  laps: number
  wave: number
  waves: number
  arrow: { x: number; y: number; angle: number; visible: boolean; behind: boolean; distance: number }
  lock: { x: number; y: number; size: number; visible: boolean }
  photo: { x: number; y: number; size: number; visible: boolean; title: string; progress: number }
  boss: { phase: number; phases: number; cells: number; open: boolean; openLeft: number } | null
}

export interface PhotoView {
  angle: number
  height: number
  distance: number
  pose: PoseName
  expression: Expression
  hour: number
  filter: number
}

export type MenuView = 'home' | 'map' | 'hero'
type Mode = 'menu' | 'play' | 'replay' | 'photo'

interface Sample {
  x: number; y: number; z: number
  yaw: number; pitch: number; bank: number
  speed: number; trick: number; loop: boolean; boost: boolean
}

const STEP = 1 / 60
const ROOF = { x: BASE.x - 4, y: BASE.roof + 1.15 + 1.49, z: BASE.z - 4 }

/** Camera per district on the map: angle, distance, height, look height. */
const MAP_SHOTS: Record<string, [number, number, number, number]> = {
  stroomhuis: [0.9, 330, 130, 30],
  havenbrug: [0.35, 420, 150, 40],
  parkweide: [0.8, 400, 170, 20],
  kometenplein: [0.5, 400, 210, 40],
  wolkenpiek: [0.35, 620, 120, 170],
  toren_duister: [0.85, 420, 60, 90],
}

/** Runs the world: fixed-step simulation, drawing, sound and camera. */
export class FlightEngine {
  readonly stage: Stage
  readonly world: WorldLayout
  game: FlightGame | null = null
  input: FlightInput = idleInput()
  onFrame: ((hud: HudState) => void) | null = null
  onEvent: ((e: GameEvent) => void) | null = null
  onLost: (() => void) | null = null
  onReplayEnd: (() => void) | null = null
  autoTier = true
  /** Autopilot instead of a player (browser checks). */
  demo: ((game: FlightGame) => FlightInput) | null = null
  calm = false
  photo: PhotoView = { angle: 0.5, height: 1.2, distance: 8, pose: 'cruise', expression: 'blij', hour: 13, filter: 0 }

  private ground!: Ground
  private city!: City
  private marks!: Landmarks
  private clouds!: Clouds
  private life!: CityLife
  private fx!: Fx
  private hero!: HeroModel
  private ghost: HeroModel | null = null
  private ghostTrack: GhostTrack | null = null
  private trails: Trail[] = []
  private actors: Actors | null = null
  private camera: ChaseCamera
  private mode: Mode = 'menu'
  private raf = 0
  private last = 0
  private bank = 0
  private accumulator = 0
  private paused = false
  private prev: Vec3 = v3()
  private timeScale = 1
  private slowLeft = 0
  private speedFx = 0
  private flashAt = 3
  private weather: Weather = 'helder'
  private hour = 12
  private status: CityStatus | null = null
  private fireworkAt = 2
  private introAngle = 0
  private finishT = 0
  private menuAngle = 0
  private menuView: MenuView = 'home'
  private menuDistrict = 0
  private menuGreeted = 0
  private track: Sample[] = []
  private trackClock = 0
  private replayT = 0
  private replayCut = 0
  private replayAnchor = new Vector3()
  private disposed = false
  private light = DISTRICTS.map(() => 0.5)
  private hud: HudState = {
    phase: 'menu', countdown: 0, time: 0, speed: 0, energy: 100, boosting: false, progress: 0, total: 0, combo: 0, hearts: 3, maxHearts: 3, shield: 0,
    superCharges: 0, meter: 0, lap: 1, laps: 1, wave: 0, waves: 0, arrow: { x: 0, y: 0, angle: 0, visible: false, behind: false, distance: 0 },
    lock: { x: 0, y: 0, size: 0, visible: false }, photo: { x: 0, y: 0, size: 0, visible: false, title: '', progress: 0 }, boss: null,
  }

  constructor(private canvas: HTMLCanvasElement, tier: Tier, readonly audio: FlightAudio | null, private look: HeroLook) {
    this.stage = new Stage(canvas, tier)
    this.camera = new ChaseCamera(this.stage.camera)
    this.world = buildLayout(missionCorridors())
    canvas.addEventListener('webglcontextlost', this.lost)
    document.addEventListener('visibilitychange', this.visibility)
  }

  get renderer(): WebGLRenderer {
    return this.stage.renderer
  }

  get cityMap(): HTMLCanvasElement {
    return this.ground.map
  }

  /** Builds the city in slices so the loading bar can move. */
  async load(progress: (f: number) => void): Promise<void> {
    const breathe = (f: number): Promise<void> => {
      progress(f)
      return new Promise((r) => setTimeout(r, 16))
    }
    const { spec, scene } = this.stage
    await breathe(0.08)
    this.ground = createGround(this.world, spec.mapSize, spec.terrain)
    if (this.disposed) return
    scene.add(createSky(), this.ground.group)
    await breathe(0.38)
    this.city = createCity(this.world, { trees: spec.trees, treeDetail: spec.treeDetail })
    scene.add(this.city.group)
    await breathe(0.55)
    this.marks = createLandmarks()
    this.clouds = createClouds(spec.clouds, spec.cloudDetail)
    this.life = createLife(spec.crowd)
    scene.add(this.marks.group, this.clouds.group, this.life.group)
    await breathe(0.74)
    this.fx = new Fx(this.stage.tier)
    scene.add(this.fx.group)
    this.trails = [this.fx.addTrail(0xffd60a, 0.13, 40), this.fx.addTrail(0xffd60a, 0.13, 40), this.fx.addTrail(0xff6a3c, 0.34, 22)]
    this.hero = new HeroModel(this.look)
    scene.add(this.hero.root, this.hero.loose)
    if (this.status) this.setStatus(this.status)
    setTimeOfDay(12, 'helder')
    await breathe(0.86)
    // warm up every shader so the first flight does not hitch
    this.stage.renderer.compile(scene, this.stage.camera)
    await breathe(0.97)
    this.toMenu()
    progress(1)
  }

  start(): void {
    this.last = performance.now()
    cancelAnimationFrame(this.raf)
    const loop = (now: number): void => {
      if (this.disposed) return
      this.raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000))
      this.last = now
      this.frame(dt)
    }
    this.raf = requestAnimationFrame(loop)
  }

  resize(w: number, h: number): void {
    this.stage.resize(w, h)
  }

  setLook(look: HeroLook): void {
    this.look = look
    this.hero?.setLook(look)
  }

  setStatus(status: CityStatus): void {
    this.status = status
    if (!this.marks) return
    const stamps = status.stamps.filter(Boolean).length
    this.marks.setPanels({ heroName: status.heroName, streak: status.streak, stamps, starTotal: status.districtStars.reduce((a, b) => a + b, 0) })
    this.marks.setBeams(status.stamps)
    this.life.setBalloons(Math.min(12, status.completeDays))
    // the diary and the missions both bring light back; it is never fully dark
    this.light = DISTRICTS.map((d, i) => {
      const base = d.id === 'toren_duister' ? 0.12 : 0.34
      return clamp01(base + 0.34 * (stamps / 4) + 0.36 * Math.min(1, (status.districtStars[i] ?? 0) / 10))
    })
    this.light.forEach((l, i) => { env.uDistrictLight.value[i] = l })
    this.marks.setTowerStorm((status.districtStars[5] ?? 0) >= 13 ? 0.25 : 1)
  }

  // --------------------------------------------------------------------- modes
  private scene(hour: number, weather: Weather): void {
    this.hour = hour
    this.weather = weather
    setTimeOfDay(hour, weather)
  }

  private clearGame(): void {
    this.actors?.dispose()
    this.actors = null
    this.game = null
    this.ghost?.dispose()
    this.ghost = null
    this.ghostTrack = null
    this.fx.clear()
    this.stage.post.settings.filter = 0
    this.timeScale = 1
    this.slowLeft = 0
    this.input = idleInput()
  }

  toMenu(view: MenuView = 'home', district = 0): void {
    this.clearGame()
    this.mode = 'menu'
    this.setMenuView(view, district)
    this.hero.setPose('stand')
    this.hero.setExpression('blij')
    this.hero.snap()
    this.camera.calm = this.calm
    this.menuGreeted = 0
    this.audio?.setMood('menu')
    this.audio?.updateWind(0, false, 99, false)
    this.paused = false
  }

  /** The map is always shown at dusk: that is when you see which districts have light. */
  setMenuView(view: MenuView, district = this.menuDistrict): void {
    this.menuView = view
    this.menuDistrict = district
    if (this.mode !== 'menu') return
    this.scene(view === 'map' ? 20.6 : clockHour(), 'helder')
  }

  startMission(mission: MissionDef, abilities: HeroAbilities, assist: Assist, ghost: GhostTrack | null): void {
    this.begin(new FlightGame(this.world, mission, abilities, assist), mission.hour, mission.weather)
    if (ghost) {
      this.ghostTrack = ghost
      this.ghost = new HeroModel({ suit: 'suit_blauw', cape: 'cape_plasma' })
      this.stage.scene.add(this.ghost.root, this.ghost.loose)
    }
    this.introAngle = this.game!.hero.yaw + Math.PI + 0.9
  }

  startFree(abilities: HeroAbilities, assist: Assist, pages: readonly number[], hour = clockHour(), weather: Weather = 'helder'): void {
    this.begin(new FlightGame(this.world, null, abilities, assist, { start: v3(ROOF.x, ROOF.y + 14, ROOF.z - 6), yaw: Math.PI, pagesFound: pages }), hour, weather)
  }

  private begin(game: FlightGame, hour: number, weather: Weather): void {
    this.clearGame()
    this.mode = 'play'
    this.game = game
    this.scene(hour, weather)
    this.actors = new Actors(game)
    this.stage.scene.add(this.actors.group)
    this.prev = { ...game.hero.pos }
    this.bank = 0
    this.accumulator = 0
    this.finishT = 0
    this.track = []
    this.trackClock = 0
    this.camera.calm = this.calm
    this.camera.distance = game.boss ? 11 : 9.4
    this.camera.snap(game.hero)
    this.hero.setPose(game.phase === 'free' ? 'cruise' : 'hover')
    this.hero.setExpression('blij')
    this.hero.snap()
    this.audio?.setMood(game.boss ? 'boss' : 'fly', 0.3)
    this.paused = false
    this.stage.renderer.compile(this.stage.scene, this.stage.camera)
  }

  setPaused(v: boolean): void {
    if (this.paused === v) return
    this.paused = v
    this.input = idleInput()
    if (v) this.audio?.updateWind(0, false, 99, false)
    this.audio?.setMood(v ? 'stil' : this.game?.boss ? 'boss' : this.mode === 'menu' ? 'menu' : 'fly', 0.5)
  }

  get isPaused(): boolean {
    return this.paused
  }

  // -------------------------------------------------------------- photo + replay
  enterPhoto(): void {
    if (!this.game && this.mode !== 'menu') return
    this.mode = 'photo'
    this.audio?.updateWind(0, false, 99, false)
    const flying = Boolean(this.game)
    this.photo = { angle: flying ? this.game!.hero.yaw + 0.7 : 0.4, height: 1.4, distance: 8.5, pose: flying ? 'cruise' : 'proud', expression: 'blij', hour: this.hour, filter: 0 }
    this.hero.setPose(this.photo.pose)
  }

  setPhoto(patch: Partial<PhotoView>): void {
    Object.assign(this.photo, patch)
    if (patch.pose) this.hero.setPose(patch.pose, 12)
    if (patch.expression) this.hero.setExpression(patch.expression)
    if (patch.hour !== undefined) this.scene(patch.hour, this.weather)
    if (patch.filter !== undefined) this.stage.post.settings.filter = patch.filter
  }

  leavePhoto(): void {
    this.stage.post.settings.filter = 0
    if (this.game) {
      this.mode = 'play'
      this.scene(this.game.mission?.hour ?? this.hour, this.weather)
      this.camera.adopt()
    } else this.toMenu()
  }

  /** Renders once and hands back the canvas for the comic cover. */
  snapshot(): HTMLCanvasElement {
    this.stage.render()
    const out = document.createElement('canvas')
    out.width = this.canvas.width
    out.height = this.canvas.height
    out.getContext('2d')!.drawImage(this.canvas, 0, 0)
    return out
  }

  get canReplay(): boolean {
    return this.track.length > 60
  }

  startReplay(): void {
    if (!this.canReplay) return
    this.mode = 'replay'
    this.replayT = 0
    this.replayCut = 0
    this.fx.clear()
    this.audio?.setMood('fly', 0.8)
  }

  stopReplay(): void {
    if (this.mode === 'replay') this.mode = 'play'
  }

  /** Compact 10 Hz track of this flight, for a ghost. */
  exportGhost(key: string, name: string): GhostTrack | null {
    const time = this.game?.result?.time
    if (!time) return null
    const picks = this.track.filter((_, i) => i % 3 === 0)
    const samples = new Float32Array(picks.length * 6)
    picks.forEach((s, i) => samples.set([s.x, s.y, s.z, s.yaw, s.pitch, s.bank], i * 6))
    return { key, name, time, samples }
  }

  // ---------------------------------------------------------------------- frame
  private frame(real: number): void {
    if (!this.hero) return
    const dt = this.paused ? 0 : real
    env.uTime.value += dt
    if (this.mode === 'menu') this.frameMenu(dt)
    else if (this.mode === 'photo') this.framePhoto(real)
    else if (this.mode === 'replay') this.frameReplay(dt)
    else this.framePlay(dt)

    this.updateWeather(dt)
    this.marks.update(dt)
    const focus = this.hero.root.position
    this.life.update(dt, focus)
    this.clouds.update(dt, focus.x, focus.z)
    this.actors?.update(dt, env.uTime.value)
    const v = this.game && this.mode === 'play' ? this.game.hero.velocity : v3()
    this.fx.update(dt * this.timeScale, this.stage.camera, v)
    this.stage.aimSun(new Vector3(focus.x, focus.y, focus.z))
    this.stage.render()

    if (!this.paused && this.stage.govern(real) && this.autoTier && this.stage.tier > 0) {
      this.stage.setTier((this.stage.tier - 1) as Tier)
    }
    this.publish()
  }

  private updateWeather(dt: number): void {
    env.uFlash.value = damp(env.uFlash.value, 0, 7, dt)
    if (this.weather === 'storm') {
      this.flashAt -= dt
      if (this.flashAt <= 0) {
        this.flashAt = 5 + Math.random() * 8
        if (!this.calm) env.uFlash.value = 0.5
        if (this.mode === 'play') this.audio?.strike()
      }
    }
    if (this.status?.dayComplete && this.mode === 'menu') {
      this.fireworkAt -= dt
      if (this.fireworkAt <= 0) {
        this.fireworkAt = 0.9 + Math.random() * 1.4
        const a = Math.random() * TAU
        const colors = [0xffd60a, 0xff5a4d, 0x00c2ff, 0x5cf08a, 0xc9a6ff]
        this.fx.firework({ x: ROOF.x + Math.cos(a) * 130, y: 128 + Math.random() * 70, z: ROOF.z - 120 + Math.sin(a) * 60 }, colors[Math.floor(Math.random() * 5)])
      }
    }
  }

  private frameMenu(dt: number): void {
    const t = env.uTime.value
    const root = this.hero.root
    root.position.set(ROOF.x, ROOF.y, ROOF.z)
    // the hero looks at the player, with the city behind
    root.rotation.set(0, 0.35, 0)
    root.scale.setScalar(1)
    this.menuGreeted += dt
    const cycle = (t * 0.07) % 1
    this.hero.setPose(this.menuGreeted < 2.6 ? 'wave' : cycle < 0.24 ? 'proud' : cycle > 0.8 ? 'wave' : 'stand', 6)
    this.hero.update(dt, { velocity: new Vector3(-2.4, 0, -4.2 + Math.sin(t * 0.8) * 1.6), turn: 0, climb: 0, time: t })
    this.trails.forEach((tr) => { tr.power = 0; tr.push(ROOF, this.stage.camera.position, dt) })
    this.menuAngle += dt * 0.02
    const portrait = this.stage.camera.aspect < 0.85
    if (this.menuView === 'map') {
      const d = DISTRICTS[this.menuDistrict]
      const [angle, radius, height, lift] = MAP_SHOTS[d.id]
      const wide = this.stage.camera.aspect > 1.15
      // keep the district clear of the mission panel: right on tablets, below on phones
      const a = angle + Math.sin(t * 0.09) * 0.16
      const shift = wide ? radius * 0.26 : 0
      const at = { x: d.x + Math.cos(a) * shift, y: lift - (wide ? 0 : radius * 0.24), z: d.z - Math.sin(a) * shift }
      this.camera.orbit(at, a, radius * (wide ? 1 : 1.25), height, 0, 46, dt, 1.9)
    } else if (this.menuView === 'hero') {
      this.camera.orbit({ x: ROOF.x, y: ROOF.y, z: ROOF.z }, 0.35 + Math.sin(t * 0.25) * 0.5, 6.6, 0.7, 0.35, 40, dt, 3)
    } else {
      // hero left of centre on wide screens, so the menu panel has room
      const side = portrait ? 0 : 1.75
      const angle = 0.12 + Math.sin(t * 0.13) * 0.09
      const target = { x: ROOF.x + Math.cos(angle) * side, y: ROOF.y, z: ROOF.z - Math.sin(angle) * side }
      this.camera.orbit(target, angle, portrait ? 8.6 : 6.4, portrait ? -0.5 : -0.1, portrait ? -2.1 : 0.62, 42, dt, 2.6)
    }
    Object.assign(this.stage.post.settings, { speed: 0, focus: 0, cloud: 0, flash: 0 })
  }

  private framePhoto(real: number): void {
    const t = env.uTime.value
    const root = this.hero.root
    const v = this.game ? this.game.hero.velocity : v3(-2, 0, -4)
    this.hero.update(real, { velocity: new Vector3(v.x, v.y, v.z), turn: 0, climb: 0, time: t + 0 })
    env.uTime.value += real * 0.25
    const p = this.photo
    this.camera.orbit(root.position, p.angle, p.distance, p.height * p.distance * 0.24, 0.2, 46, real, 12)
    Object.assign(this.stage.post.settings, { speed: 0, focus: 0, cloud: 0, flash: 0 })
    this.stage.post.settings.filter = p.filter
  }

  private slow(scale: number, seconds: number): void {
    this.timeScale = scale
    this.slowLeft = seconds
  }

  private framePlay(real: number): void {
    const game = this.game!
    const { hero } = game
    if (this.slowLeft > 0) {
      this.slowLeft -= real
      if (this.slowLeft <= 0) this.timeScale = 1
    }
    const dt = real * this.timeScale
    this.accumulator += dt
    let steps = 0
    while (this.accumulator >= STEP && steps < 6) {
      this.accumulator -= STEP
      steps += 1
      this.prev = { ...hero.pos }
      const before = game.countdown
      if (this.demo && (game.phase === 'fly' || game.phase === 'free')) this.input = this.demo(game)
      game.step(STEP, this.input)
      this.input = { ...this.input, trick: false, super: false }
      if (game.phase === 'countdown' && Math.ceil(before) !== Math.ceil(game.countdown) && game.countdown > 0) this.audio?.count(false)
      for (const e of game.events) this.handle(e)
      this.record()
    }
    if (steps === 6) this.accumulator = 0
    const f = this.accumulator / STEP
    const p = v3(lerp(this.prev.x, hero.pos.x, f), lerp(this.prev.y, hero.pos.y, f), lerp(this.prev.z, hero.pos.z, f))
    if (dist(this.prev, hero.pos) > 12) Object.assign(p, hero.pos)
    const t = env.uTime.value

    // --- pose
    this.poseHero(hero.yaw, hero.pitch, hero.bank, p, dt)
    const flying = game.phase === 'fly' || game.phase === 'free'
    if (hero.stun > 0) this.hero.setPose('bonk', 16)
    else if (hero.trick) this.hero.setPose('tuck', 14)
    else if (!flying && game.phase !== 'done') this.hero.setPose('hover', 7)
    else if (game.phase === 'done') this.hero.setPose(this.finishT > 0.5 ? (this.finishT % 7 < 4 ? 'cheer' : 'proud') : 'cruise', 6)
    else if (this.input.fire) this.hero.setPose('punch', 13)
    else if (hero.braking) this.hero.setPose('brake', 8)
    else if (hero.pitch < -0.62 && !hero.boosting) this.hero.setPose('dive', 7)
    else this.hero.setPose(hero.boosting ? 'boost' : 'cruise', 8)
    this.hero.setExpression(hero.stun > 0 ? 'au' : game.phase === 'done' ? 'trots' : hero.boosting || this.input.fire ? 'focus' : hero.nearChain > 0 || hero.trick ? 'wow' : 'blij')
    this.hero.charge = damp(this.hero.charge, game.superT > 0 ? 0.9 : 0, 6, dt)
    this.hero.update(dt, { velocity: new Vector3(hero.velocity.x, hero.velocity.y, hero.velocity.z), turn: hero.steer, climb: hero.climb, time: t })
    this.hero.root.visible = !(hero.invulnerable > 0 && hero.stun <= 0 && game.hits > 0 && game.superT <= 0 && Math.sin(t * 34) > 0.45 && !this.calm)

    // --- ghost
    this.updateGhost(dt, game.phase === 'fly' ? game.time : game.phase === 'done' ? game.result!.time : 0)

    // --- trails, spray, wind
    const right = new Vector3(-Math.cos(hero.yaw), 0, Math.sin(hero.yaw))
    const fwd = hero.forward
    const glow = flying ? clamp01((hero.speed - 40) / 40) : 0
    this.trails[0].power = glow
    this.trails[1].power = glow
    this.trails[2].power = hero.boosting ? 1 : 0
    const cam = this.stage.camera.position
    for (const [i, side] of [[0, 0.5], [1, -0.5]] as const) {
      this.trails[i].push({ x: p.x + right.x * side - fwd.x * 1.3, y: p.y + side * -hero.bank * 0.4, z: p.z + right.z * side - fwd.z * 1.3 }, cam, dt)
    }
    this.trails[2].push({ x: p.x - fwd.x * 1.5, y: p.y - fwd.y * 1.5, z: p.z - fwd.z * 1.5 }, cam, dt)
    if (hero.skim > 0.4 && dt > 0) {
      if (hero.overWater) this.fx.spray({ x: p.x, y: 0.4, z: p.z }, hero.velocity, 2)
      else if (Math.random() < 0.4) this.fx.puff({ x: p.x, y: p.y - hero.altitude + 0.6, z: p.z }, v3(), 0xf0e2b8, 1, 1.3, 5)
    }
    this.audio?.updateWind(hero.speed, hero.boosting, hero.wall, flying && dt > 0)

    // --- camera
    const post = this.stage.post.settings
    if (game.phase === 'ready') {
      this.introAngle += real * 0.16
      const tall = this.stage.camera.aspect < 0.85
      this.camera.orbit(p, this.introAngle, 8.4, tall ? 0.2 : 1.1, tall ? -2.6 : 0.35, 48, real, 3)
    } else if (game.phase === 'done') {
      this.finishT += real
      this.introAngle = hero.yaw + Math.PI * 0.86 + this.finishT * 0.3
      if (this.finishT < 0.5) this.camera.follow(dt, hero, p, this.world, null, t)
      else this.camera.orbit(p, this.introAngle + Math.PI, this.stage.camera.aspect > 1.15 ? 7.4 : 9.5, 0.5, this.stage.camera.aspect > 1.15 ? 0.4 : -2.7, 46, real, 2.8)
    } else {
      this.camera.follow(dt, hero, p, this.world, game.boss?.p ?? null, t)
    }
    const boost = flying ? smoothstep(56, 92, hero.speed) : 0
    this.speedFx = damp(this.speedFx, this.calm ? 0 : boost, 6, real)
    post.speed = this.speedFx * 0.85
    post.focus = damp(post.focus, game.superT > 0 ? 1 : 0, 7, real)
    post.flash = damp(post.flash, 0, 7, real)
    post.cloud = damp(post.cloud, smoothstep(0.05, 0.6, this.clouds.densityAt(cam.x, cam.y, cam.z)) * 0.8, 9, real)

    const intensity = clamp01(0.3 + hero.speed / 190 + game.combo / 60 + (game.boss ? 0.2 : 0))
    if (flying) this.audio?.setMood(game.boss ? 'boss' : 'fly', intensity)
  }

  private poseHero(yaw: number, pitch: number, bank: number, p: Vec3, dt: number): void {
    const { root } = this.hero
    const { hero } = this.game!
    this.bank = damp(this.bank, bank, 10, dt)
    let roll = -this.bank
    if (hero.trick === 'schroef') {
      const e = hero.trickT
      roll += -hero.trickDir * TAU * (e * e * (3 - 2 * e))
    }
    root.position.set(p.x, p.y, p.z)
    root.rotation.set(-pitch, yaw, -roll, 'YXZ')
    root.scale.setScalar(1)
  }

  private updateGhost(dt: number, time: number): void {
    const { ghost, ghostTrack: track } = this
    if (!ghost || !track) return
    const count = track.samples.length / 6
    const i = Math.min(count - 1.001, time * 20 / 2)
    const a = Math.floor(i)
    const f = i - a
    const at = (k: number, c: number): number => track.samples[Math.min(count - 1, k) * 6 + c]
    const mix = (c: number): number => lerp(at(a, c), at(a + 1, c), f)
    const old = ghost.root.position.clone()
    ghost.root.position.set(mix(0), mix(1), mix(2))
    ghost.root.rotation.set(-mix(4), at(a, 3) + wrapAngle(at(a + 1, 3) - at(a, 3)) * f, mix(5), 'YXZ')
    const v = ghost.root.position.clone().sub(old).divideScalar(Math.max(dt, 0.001))
    if (v.length() > 150) v.setLength(60)
    ghost.setPose(v.length() > 60 ? 'boost' : 'cruise')
    ghost.charge = 0.32
    ghost.update(dt, { velocity: v, turn: 0, climb: 0, time: env.uTime.value })
    const near = this.game ? dist(this.game.hero.pos, ghost.root.position) : 99
    ghost.visible = time > 0.05 && near > 5
  }

  private record(): void {
    const game = this.game!
    if (game.phase !== 'fly' && game.phase !== 'free') return
    this.trackClock += 1
    if (this.trackClock % 2) return
    const { hero } = game
    this.track.push({
      x: hero.pos.x, y: hero.pos.y, z: hero.pos.z, yaw: hero.yaw, pitch: hero.pitch, bank: hero.bank, speed: hero.speed,
      trick: hero.trick === 'schroef' ? hero.trickT * hero.trickDir : 0, loop: hero.trick === 'looping', boost: hero.boosting,
    })
    if (this.track.length > 30 * 240) this.track.shift()
  }

  /** Plays the last part of the flight with television cameras. */
  private frameReplay(dt: number): void {
    const from = Math.max(0, this.track.length - 30 * 28)
    this.replayT += dt
    const i = from + this.replayT * 30
    if (i >= this.track.length - 2) {
      this.mode = 'play'
      this.onReplayEnd?.()
      return
    }
    const a = this.track[Math.floor(i)]
    const b = this.track[Math.floor(i) + 1]
    const f = i % 1
    const p = v3(lerp(a.x, b.x, f), lerp(a.y, b.y, f), lerp(a.z, b.z, f))
    const { root } = this.hero
    const e = Math.abs(a.trick)
    root.position.set(p.x, p.y, p.z)
    root.rotation.set(-(a.pitch + wrapAngle(b.pitch - a.pitch) * f), a.yaw + wrapAngle(b.yaw - a.yaw) * f, lerp(a.bank, b.bank, f) + Math.sign(a.trick) * TAU * (e * e * (3 - 2 * e)), 'YXZ')
    const v = new Vector3((b.x - a.x) * 30, (b.y - a.y) * 30, (b.z - a.z) * 30)
    this.hero.setPose(a.loop || a.trick ? 'tuck' : a.boost ? 'boost' : 'cruise', 10)
    this.hero.setExpression(a.boost ? 'focus' : 'blij')
    this.hero.update(dt, { velocity: v, turn: clamp(a.bank, -1, 1), climb: 0, time: env.uTime.value })
    this.trails[0].power = this.trails[1].power = clamp01((a.speed - 40) / 40)
    this.trails[2].power = a.boost ? 1 : 0
    const cam = this.stage.camera
    const right = new Vector3(-Math.cos(a.yaw), 0, Math.sin(a.yaw))
    this.trails[0].push({ x: p.x + right.x * 0.5, y: p.y, z: p.z + right.z * 0.5 }, cam.position, dt)
    this.trails[1].push({ x: p.x - right.x * 0.5, y: p.y, z: p.z - right.z * 0.5 }, cam.position, dt)
    this.trails[2].push(p, cam.position, dt)

    this.replayCut -= dt
    if (this.replayCut <= 0 || this.replayAnchor.distanceTo(root.position) > 150) {
      this.replayCut = 3.4
      const ahead = this.track[Math.min(this.track.length - 1, Math.floor(i) + 42)]
      const side = Math.random() < 0.5 ? 1 : -1
      this.replayAnchor.set(ahead.x + right.x * side * 13, ahead.y + 1 + Math.random() * 7, ahead.z + right.z * side * 13)
    }
    cam.position.copy(this.replayAnchor)
    cam.up.set(0, 1, 0)
    cam.lookAt(p.x, p.y, p.z)
    const d = cam.position.distanceTo(root.position)
    cam.fov = clamp(lerp(64, 17, clamp01(d / 120)), 17, 64)
    cam.updateProjectionMatrix()
    Object.assign(this.stage.post.settings, { speed: 0, focus: 0, cloud: 0, flash: 0 })
  }

  // --------------------------------------------------------------------- events
  private handle(e: GameEvent): void {
    const game = this.game!
    const { hero } = game
    const { fx, audio, camera } = this
    const post = this.stage.post.settings
    const f = hero.forward
    const front = (d: number, up = 0): Vec3 => v3(hero.pos.x + f.x * d, hero.pos.y + f.y * d + up, hero.pos.z + f.z * d)
    switch (e.type) {
      case 'gate':
        audio?.gate(e.index, e.clean)
        fx.spark(hero.pos, hero.velocity, 0xffe45c, 14, 30)
        fx.shock(hero.pos, 13, 0.45, 0xffd60a)
        camera.punch(0.35)
        if (e.clean) fx.word('PERFECT!', front(20, 6), 13, 'geel', 0.75)
        break
      case 'gateMiss':
        fx.word('+3 SEC', front(22, 4), 11, 'blauw')
        break
      case 'lap':
        fx.word(`RONDE ${e.lap}!`, front(26, 7), 18, 'blauw', 1.1)
        audio?.chime(3)
        break
      case 'spark':
        audio?.spark(e.combo, e.golden)
        fx.spark(e.p, hero.velocity, 0xffe45c, e.golden ? 14 : 5, e.golden ? 20 : 12)
        if (e.combo > 0 && e.combo % 25 === 0) fx.word(`${e.combo}X!`, front(20, 6), 15, 'paars', 1)
        break
      case 'lamp':
        audio?.chime(e.done)
        fx.shock(e.p, 34, 0.7, 0xffd34a)
        fx.burst(e.p, 26)
        fx.spark(e.p, v3(), 0xffd34a, 20, 34)
        camera.punch(0.4)
        this.slow(0.45, 0.16)
        break
      case 'pickup':
        audio?.pickup(e.carried)
        fx.word(e.kind === 'kat' ? 'MIAUW!' : 'HEBBES!', front(18, 5), 13, 'blauw')
        break
      case 'deliver':
        audio?.chime(5)
        fx.burst(front(8), 50)
        fx.word('GERED!', front(22, 6), 17, 'geel', 1.1)
        break
      case 'photo':
        audio?.shutter()
        post.flashColor = new Color(0xffffff)
        post.flash = 1.6
        fx.word('FLITS!', front(26, 7), 16, 'wit')
        break
      case 'fire':
        audio?.zap()
        break
      case 'hit':
        audio?.hit(e.kill)
        if (e.kill) {
          fx.explode(e.p, 3.4)
          fx.word(e.punch ? 'KNAL!' : ['ZAP!', 'BAM!', 'POW!'][Math.floor(Math.random() * 3)], v3(e.p.x, e.p.y + 5, e.p.z), 15, e.punch ? 'rood' : 'geel')
          camera.shake(e.punch ? 0.5 : 0.22)
          if (e.punch) this.slow(0.12, 0.09)
        } else fx.spark(e.p, v3(), 0xfff3b0, 8, 22)
        break
      case 'wave':
        if (e.wave > 1) {
          fx.word(`GOLF ${e.wave}`, front(28, 7), 18, 'paars', 1.1)
          audio?.alarm()
        }
        break
      case 'ouch':
        audio?.ouch()
        camera.shake(0.7)
        post.flashColor = new Color(e.shielded ? 0x5ce7ff : 0xff4d3d)
        post.flash = this.calm ? 0.25 : 0.8
        fx.word(e.shielded ? 'SCHILD!' : 'BZZT!', front(15, 4), 12, e.shielded ? 'blauw' : 'paars')
        fx.spark(hero.pos, hero.velocity, 0xc06bff, 16, 22)
        break
      case 'recharge':
        fx.word('OPLADEN!', front(20, 5), 16, 'geel', 1.4)
        audio?.chime(0)
        break
      case 'bonk':
        audio?.bonk(e.shielded)
        camera.shake(0.45 + e.power * 0.4)
        fx.word(e.shielded ? 'BOING!' : 'BONK!', front(9, 4), 12, e.shielded ? 'blauw' : 'rood')
        fx.puff(hero.pos, v3(), 0xffffff, 6, 1.6, 9)
        break
      case 'near':
        audio?.near(e.chain)
        camera.punch(0.55)
        fx.word(e.chain > 1 ? `RAKELINGS X${e.chain}` : 'RAKELINGS!', front(20, 6), 14, 'geel', 0.8)
        this.slow(0.55, 0.12)
        break
      case 'trick':
        audio?.trick()
        fx.word(e.name === 'looping' ? 'LOOPING!' : 'SCHROEF!', front(18, 5), 12, 'blauw', 0.7)
        break
      case 'dodge':
        audio?.near(2)
        fx.word('ONTWEKEN!', front(18, 5), 13, 'blauw')
        break
      case 'boost':
        if (e.on) {
          audio?.boost()
          camera.punch(0.9)
          fx.shock(v3(hero.pos.x - f.x * 2, hero.pos.y - f.y * 2, hero.pos.z - f.z * 2), 6, 0.28, 0xfff3b0)
          fx.puff(hero.pos, v3(-f.x * 6, 0, -f.z * 6), 0xffffff, 4, 0.8, 7)
        }
        break
      case 'super':
        audio?.super()
        fx.shock(e.p, 160, 0.9, 0xffd60a)
        fx.shock(e.p, 110, 0.7, 0xffffff)
        fx.word('SUPERKRACHT!', front(24, 6), 21, 'rood', 1.3)
        camera.shake(0.9)
        this.slow(0.3, 0.4)
        break
      case 'strike':
        audio?.strike()
        env.uFlash.value = this.calm ? 0.15 : 0.6
        camera.shake(0.35)
        break
      case 'thiefReady':
        audio?.alarm()
        fx.word('PAK ’M!', front(26, 7), 18, 'rood', 1.3)
        break
      case 'caught':
        audio?.boom()
        fx.explode(e.p, 5)
        fx.burst(e.p, 60)
        fx.word('GEPAKT!', v3(e.p.x, e.p.y + 6, e.p.z), 22, 'geel', 1.5)
        camera.shake(0.8)
        this.slow(0.2, 0.6)
        break
      case 'bossCell':
        audio?.hit(true)
        fx.explode(e.p, 4.4, 0x9cff57)
        camera.shake(0.35)
        break
      case 'bossOpen':
        audio?.alarm()
        fx.word('NU! BOOST!', v3(game.boss!.p.x, game.boss!.p.y + game.boss!.size * 2, game.boss!.p.z), 26, 'rood', 1.8)
        break
      case 'bossHit':
        audio?.boom()
        fx.explode(e.p, 8)
        fx.burst(e.p, 60, 40)
        fx.word(['KLONK!', 'KRAK!', 'KABOEM!'][e.phase - 1] ?? 'BAM!', v3(e.p.x, e.p.y + 14, e.p.z), 34, 'geel', 1.5)
        camera.shake(1)
        post.flashColor = new Color(0xffd60a)
        post.flash = this.calm ? 0.2 : 0.7
        this.slow(0.14, 0.42)
        break
      case 'bossDown':
        audio?.super()
        for (let i = 0; i < 5; i++) fx.firework(v3(e.p.x + (Math.random() - 0.5) * 60, e.p.y + 20 + Math.random() * 40, e.p.z + (Math.random() - 0.5) * 60), [0xffd60a, 0xff5a4d, 0x00c2ff, 0x5cf08a, 0xc9a6ff][i])
        break
      case 'page':
        audio?.page()
        fx.burst(hero.pos, 60)
        fx.word('STRIPPAGINA!', front(24, 6), 19, 'geel', 1.6)
        this.slow(0.4, 0.3)
        break
      case 'finish':
        this.finishT = 0
        audio?.setMood('win')
        this.slow(0.35, 0.7)
        for (let i = 0; i < 4; i++) {
          fx.firework(v3(hero.pos.x + f.x * 70 + (Math.random() - 0.5) * 70, hero.pos.y + 14 + Math.random() * 40, hero.pos.z + f.z * 70 + (Math.random() - 0.5) * 70), [0xffd60a, 0xff5a4d, 0x00c2ff, 0x5cf08a][i])
        }
        fx.burst(front(8), 70)
        this.hero.pet?.celebrate()
        break
    }
    this.onEvent?.(e)
  }

  // ------------------------------------------------------------------------ hud
  private project(p: Vec3): { x: number; y: number; z: number; behind: boolean } {
    const v = new Vector3(p.x, p.y, p.z)
    const local = v.clone().applyMatrix4(this.stage.camera.matrixWorldInverse)
    v.project(this.stage.camera)
    return { x: v.x * 0.5 + 0.5, y: 0.5 - v.y * 0.5, z: -local.z, behind: local.z > 0 }
  }

  private publish(): void {
    const h = this.hud
    const g = this.game
    h.phase = this.mode === 'play' && g ? g.phase : this.mode === 'play' ? 'menu' : this.mode
    if (g && this.mode === 'play') {
      const { hero } = g
      h.countdown = g.countdown
      h.time = g.time
      h.speed = hero.speed
      h.energy = hero.energy
      h.boosting = hero.boosting
      h.progress = g.progress
      h.total = g.total
      h.combo = g.combo
      h.hearts = g.hearts
      h.maxHearts = g.maxHearts
      h.shield = hero.shield
      h.superCharges = g.superCharges
      h.meter = g.meter
      h.lap = g.lap
      h.laps = g.mission?.laps ?? 1
      h.wave = g.wave
      h.waves = g.mission?.swarm?.waves.length ?? 0
      h.arrow.visible = false
      if (g.guide && g.phase === 'fly') {
        const q = this.project(g.guide)
        const d = dist(g.guide, hero.pos)
        const inside = !q.behind && q.x > 0.08 && q.x < 0.92 && q.y > 0.12 && q.y < 0.86
        const cx = (q.behind ? -1 : 1) * (q.x - 0.5)
        const cy = (q.behind ? -1 : 1) * (q.y - 0.5)
        // rings and sparks speak for themselves once they are in view
        h.arrow.visible = !inside || (d > 60 && g.mission?.kind !== 'stroom' && g.mission?.kind !== 'race')
        h.arrow.behind = !inside
        h.arrow.angle = Math.atan2(cy, cx)
        if (inside) {
          h.arrow.x = q.x
          h.arrow.y = q.y
        } else {
          const k = 0.36 / Math.max(0.001, Math.max(Math.abs(cx) * 0.92, Math.abs(cy)))
          h.arrow.x = 0.5 + cx * k
          h.arrow.y = 0.5 + cy * k * 0.86
        }
        h.arrow.distance = d
      }
      h.lock.visible = false
      if (g.lock && g.phase === 'fly') {
        const q = this.project(g.lock)
        if (!q.behind) Object.assign(h.lock, { visible: true, x: q.x, y: q.y, size: clamp(2600 / Math.max(12, q.z), 34, 130) })
      }
      h.photo.visible = false
      if (g.photoFrame && g.phase === 'fly') {
        const q = this.project(g.photoFrame.p)
        if (!q.behind) Object.assign(h.photo, { visible: true, x: q.x, y: q.y, size: clamp(16000 / Math.max(20, q.z), 120, 330), title: g.photoFrame.title, progress: g.meter })
      }
      h.boss = g.boss
        ? { phase: g.boss.phase, phases: g.boss.phases, cells: g.boss.cells.filter((c) => c.hp > 0).length, open: g.boss.state === 'open', openLeft: g.boss.openLeft / g.boss.openTotal }
        : null
    }
    this.onFrame?.(h)
  }

  private lost = (e: Event): void => {
    e.preventDefault()
    cancelAnimationFrame(this.raf)
    this.onLost?.()
  }

  private visibility = (): void => {
    if (document.hidden) {
      cancelAnimationFrame(this.raf)
      const c = this.audio?.ctx as AudioContext | undefined
      if (c && c.state === 'running') void c.suspend()
    } else if (!this.disposed && this.hero) {
      this.start()
      this.audio?.resume()
    }
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    document.removeEventListener('visibilitychange', this.visibility)
    this.actors?.dispose()
    this.ghost?.dispose()
    this.hero?.dispose()
    this.fx?.dispose()
    this.life?.dispose()
    this.marks?.dispose()
    this.clouds?.dispose()
    this.city?.dispose()
    this.ground?.dispose()
    this.stage.dispose()
  }
}

function dist(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
}

/** Best guess for the first run; the governor corrects it within seconds. */
export function guessTier(canvas?: HTMLCanvasElement): Tier {
  try {
    const gl = (canvas ?? document.createElement('canvas')).getContext('webgl2')
    if (!gl) return 0
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 0
  } catch {
    return 0
  }
  const cores = navigator.hardwareConcurrency || 4
  const touch = navigator.maxTouchPoints > 1
  const small = Math.min(screen.width, screen.height) < 600
  if (touch) return small ? 1 : 2
  return cores >= 8 ? 3 : 2
}

export function webglSupported(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    const ok = Boolean(gl)
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return ok
  } catch {
    return false
  }
}

export { districtById }
