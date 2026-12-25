import Phaser from 'phaser'
import { gameAudio, getAudioClockSeconds } from '@/lib/audio'
import type { StripGameInitConfig, StripHudSnapshot } from '../bridge'
import type {
  EnemyKind,
  GapDef,
  HazardDef,
  PanelDef,
} from '../content/types'

const WORLD_HEIGHT = 480
const GROUND_Y = 392
const GUTTER_WIDTH = 72
const TILE_PX = 64
const AUTO_RUN_SPEED = 175
const SUPER_DASH_SPEED = 315
const JUMP_VELOCITY = -520
const DOUBLE_JUMP_VELOCITY = -480
const SPRING_VELOCITY = -700

interface PanelBounds {
  index: number
  startX: number
  endX: number
  checkpointX: number
  title: string
  gaps: Array<{ startX: number; endX: number }>
}

interface EnemySprite extends Phaser.Physics.Arcade.Sprite {
  enemyKind: EnemyKind
  panelIndex: number
  minX: number
  maxX: number
  baseY: number
  patrolSpeed: number
  phaseOffset: number
  telegraphMs: number
  nextActionAt: number
  divingUntil?: number
  bouncePhase?: number
  defeated?: boolean
}

interface BossSprite extends Phaser.Physics.Arcade.Sprite {
  bossName: string
  hp: number
  maxHp: number
  phase: number
  totalPhases: number
  phaseHitsRemaining: number[]
  phaseShields: boolean[]
  shieldActive: boolean
  minX: number
  maxX: number
  patrolSpeed: number
  invulnUntil: number
  nextAttackAt: number
  defeated?: boolean
}

interface MovingPlatformRuntime {
  sprite: Phaser.Physics.Arcade.Image
  axis: 'x' | 'y'
  originX: number
  originY: number
  distance: number
  speed: number
  pauseMs: number
  dir: 1 | -1
  progress: number
  pausedUntil: number
  lastX: number
  lastY: number
  sinkAfterMs?: number
  standStartMs: number | null
  sunkUntil: number
}

interface UpdraftRuntime {
  x: number
  y: number
  width: number
  height: number
  onBeat: boolean
  gfx: Phaser.GameObjects.Rectangle
  label: Phaser.GameObjects.Text
}

interface RhythmBlockRuntime {
  sprite: Phaser.Physics.Arcade.Image
  beatsOn: number
  beatsOff: number
  phase: number
}

interface CrumbleRuntime {
  sprite: Phaser.Physics.Arcade.Image
  crumbleMs: number
  respawnMs: number
  originX: number
  state: 'solid' | 'shaking' | 'gone'
  stateUntil: number
}

interface HazardRuntime {
  def: HazardDef
  panelIndex: number
  x: number
  width: number
  nextTriggerAt: number
  beam?: Phaser.Physics.Arcade.Image
}

interface SwitchRuntime {
  sprite: Phaser.Physics.Arcade.Image
  targets: string[]
  pressed: boolean
}

const AURA_COLORS: Record<string, number> = {
  aura_bliksem: 0xffd60a,
  aura_vuur: 0xe62e2d,
  aura_kristal: 0x00a8e8,
}

export class PanelRunScene extends Phaser.Scene {
  private cfg!: StripGameInitConfig
  private player!: Phaser.Physics.Arcade.Sprite
  private platforms!: Phaser.Physics.Arcade.StaticGroup
  private silentAssistLips!: Phaser.Physics.Arcade.StaticGroup
  private breakableWallsGroup!: Phaser.Physics.Arcade.StaticGroup
  private springPadsGroup!: Phaser.Physics.Arcade.StaticGroup
  private sparksGroup!: Phaser.Physics.Arcade.Group
  private boltsGroup!: Phaser.Physics.Arcade.Group
  private superPickupsGroup!: Phaser.Physics.Arcade.Group
  private shockwavesGroup!: Phaser.Physics.Arcade.Group
  private movingPlatformsGroup!: Phaser.Physics.Arcade.Group
  private rhythmBlocksGroup!: Phaser.Physics.Arcade.Group
  private crumblesGroup!: Phaser.Physics.Arcade.Group
  private switchesGroup!: Phaser.Physics.Arcade.StaticGroup
  private hazardsGroup!: Phaser.Physics.Arcade.Group
  private movingPlatforms: MovingPlatformRuntime[] = []
  private updrafts: UpdraftRuntime[] = []
  private rhythmBlocks: RhythmBlockRuntime[] = []
  private crumbles: CrumbleRuntime[] = []
  private hazards: HazardRuntime[] = []
  private switches: SwitchRuntime[] = []
  private disabledHazardGroups = new Set<string>()
  private playerHistory: Array<{ t: number; x: number; y: number }> = []
  private standingOnMoving: MovingPlatformRuntime | null = null
  private enemies: EnemySprite[] = []
  private boss: BossSprite | null = null
  private bossShieldRing?: Phaser.GameObjects.Arc
  private bossArena: PanelBounds | null = null
  private panelBounds: PanelBounds[] = []
  private goalX = 0
  private lampBulb!: Phaser.GameObjects.Arc
  private cosmeticAura?: Phaser.GameObjects.Arc
  private shieldRing!: Phaser.GameObjects.Arc
  private superAura!: Phaser.GameObjects.Arc

  private hearts = 3
  private maxHearts = 3
  private shieldActive = false
  private superCharges = 1
  private superActiveUntil = 0
  private invulnUntil = 0
  private sparksCount = 0
  private boltsFound = new Set<number>()
  private currentPanel = 0
  private attempts = 1
  private startTime = 0
  private finished = false
  private paused = false
  private runDir = 1

  /** Silent assist tracker: >= 2 fails in a panel narrows gaps by 0.5 tile & +30% telegraph. */
  private panelFails: Record<number, number> = {}
  private assistAppliedPanels = new Set<number>()

  private jumpsUsed = 0
  private pointerDown = false
  private pointerStartY = 0
  private swipeConsumed = false
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys
  private spaceKey?: Phaser.Input.Keyboard.Key
  private superKey?: Phaser.Input.Keyboard.Key

  constructor() {
    super('PanelRunScene')
  }

  init(data: StripGameInitConfig): void {
    this.cfg = data
    this.maxHearts = data.loadout.maxHearts
    this.hearts = data.loadout.maxHearts
    this.shieldActive = data.loadout.shield
    this.superCharges = Math.max(1, data.loadout.superCharges)
    this.superActiveUntil = 0
    this.invulnUntil = 0
    this.sparksCount = 0
    this.boltsFound = new Set<number>()
    this.currentPanel = 0
    this.attempts = 1
    this.finished = false
    this.paused = false
    this.runDir = 1
    this.enemies = []
    this.movingPlatforms = []
    this.updrafts = []
    this.rhythmBlocks = []
    this.crumbles = []
    this.hazards = []
    this.switches = []
    this.disabledHazardGroups = new Set<string>()
    this.playerHistory = []
    this.standingOnMoving = null
    this.boss = null
    this.bossArena = null
    this.panelBounds = []
    this.panelFails = {}
    this.assistAppliedPanels = new Set<number>()
  }

  preload(): void {
    if (!this.textures.exists('flits')) {
      if (this.cfg.heroImage) this.textures.addImage('flits', this.cfg.heroImage)
      else this.load.image('flits', this.cfg.heroSpriteUrl)
    }
    const enemyUrls: Partial<Record<EnemyKind, string>> = {
      vonk_kruiper: this.cfg.botSpriteUrl,
      knetter_wolk: this.cfg.cloudSpriteUrl,
      ...this.cfg.enemySpriteUrls,
    }
    for (const [kind, url] of Object.entries(enemyUrls)) {
      if (url && !this.textures.exists(kind)) {
        this.load.image(kind, url)
      }
    }
    const bossKey = `boss_${this.cfg.level.chapterId}`
    if (!this.textures.exists(bossKey)) {
      this.load.image(bossKey, this.cfg.bossSpriteUrl)
    }
  }

  create(): void {
    this.startTime = this.time.now
    this.buildGeneratedTextures()

    let cursorX = 24
    for (const panel of this.cfg.level.panels) {
      const startX = cursorX
      const endX = cursorX + panel.width
      const checkpointX = startX + Math.round((panel.checkpointXRatio ?? 0.09) * panel.width)
      const gaps = (panel.gaps ?? []).map((g: GapDef) => {
        const gs = startX + Math.round(panel.width * g.xRatio)
        const gw = g.tiles * TILE_PX
        return { startX: gs, endX: Math.min(endX - 40, gs + gw) }
      })
      this.panelBounds.push({
        index: panel.index,
        startX,
        endX,
        checkpointX,
        title: panel.title,
        gaps,
      })
      cursorX += panel.width + GUTTER_WIDTH
    }

    const worldWidth = cursorX + 40
    this.physics.world.setBounds(0, 0, worldWidth, WORLD_HEIGHT + 120)
    this.cameras.main.setBounds(0, 0, worldWidth, WORLD_HEIGHT)
    this.cameras.main.setBackgroundColor('#FFFFFF')

    this.platforms = this.physics.add.staticGroup()
    this.silentAssistLips = this.physics.add.staticGroup()
    this.breakableWallsGroup = this.physics.add.staticGroup()
    this.springPadsGroup = this.physics.add.staticGroup()
    this.sparksGroup = this.physics.add.group({ allowGravity: false })
    this.boltsGroup = this.physics.add.group({ allowGravity: false })
    this.superPickupsGroup = this.physics.add.group({ allowGravity: false })
    this.shockwavesGroup = this.physics.add.group({ allowGravity: false })
    this.movingPlatformsGroup = this.physics.add.group({ allowGravity: false, immovable: true })
    this.rhythmBlocksGroup = this.physics.add.group({ allowGravity: false, immovable: true })
    this.crumblesGroup = this.physics.add.group({ allowGravity: false, immovable: true })
    this.switchesGroup = this.physics.add.staticGroup()
    this.hazardsGroup = this.physics.add.group({ allowGravity: false })

    for (let i = 0; i < this.cfg.level.panels.length; i++) {
      this.buildComicPanel(
        this.cfg.level.panels[i],
        this.panelBounds[i],
        i === this.cfg.level.panels.length - 1,
      )
    }

    // Player: Flits, the child's own hero. Sizes are shares of the picture, so its resolution does not matter.
    const startX = this.panelBounds[0].checkpointX
    this.player = this.physics.add.sprite(startX, GROUND_Y - 48, 'flits')
    this.player.setDisplaySize(54, 84)
    this.player.setDepth(20)
    const body = this.player.body as Phaser.Physics.Arcade.Body
    body.setSize(this.player.width * 0.52, this.player.height * 0.82)
    body.setOffset(this.player.width * 0.24, this.player.height * 0.14)
    body.setCollideWorldBounds(false)
    body.setMaxVelocityY(620)

    const auraColor = this.cfg.equippedAura ? AURA_COLORS[this.cfg.equippedAura] : undefined
    if (auraColor) {
      this.cosmeticAura = this.add
        .circle(startX, GROUND_Y - 48, 36, auraColor, 0.16)
        .setStrokeStyle(2, auraColor)
        .setDepth(17)
    }

    this.shieldRing = this.add
      .circle(startX, GROUND_Y - 48, 42, 0x00a8e8, 0.2)
      .setStrokeStyle(3, 0x00a8e8)
      .setDepth(19)
      .setVisible(this.shieldActive)
    this.superAura = this.add
      .circle(startX, GROUND_Y - 48, 48, 0xffd60a, 0.26)
      .setStrokeStyle(4, 0xe62e2d)
      .setDepth(18)
      .setVisible(false)

    const onLand = () => {
      const pb = this.player.body as Phaser.Physics.Arcade.Body
      if (pb.blocked.down) {
        if (this.jumpsUsed > 0) gameAudio.land()
        this.jumpsUsed = 0
      }
    }
    this.physics.add.collider(this.player, this.platforms, onLand)
    this.physics.add.collider(this.player, this.silentAssistLips, onLand)
    this.physics.add.collider(this.player, this.rhythmBlocksGroup, onLand)

    this.physics.add.collider(this.player, this.movingPlatformsGroup, (_p, platObj) => {
      onLand()
      const pb = this.player.body as Phaser.Physics.Arcade.Body
      if (pb.blocked.down || pb.touching.down) {
        const found = this.movingPlatforms.find((mp) => mp.sprite === platObj)
        if (found) this.standingOnMoving = found
      }
    })

    this.physics.add.collider(this.player, this.crumblesGroup, (_p, crumbObj) => {
      onLand()
      const pb = this.player.body as Phaser.Physics.Arcade.Body
      if (pb.blocked.down || pb.touching.down) {
        const cr = this.crumbles.find((c) => c.sprite === crumbObj)
        if (cr && cr.state === 'solid') {
          cr.state = 'shaking'
          cr.stateUntil = this.time.now + cr.crumbleMs
          cr.sprite.setTint(0x94a3b8)
        }
      }
    })

    this.physics.add.overlap(this.player, this.switchesGroup, (_p, swObj) => {
      const sw = this.switches.find((s) => s.sprite === swObj)
      if (!sw || sw.pressed) return
      sw.pressed = true
      sw.sprite.setTexture('switch_on')
      for (const gid of sw.targets) {
        this.disabledHazardGroups.add(gid)
      }
      for (const hz of this.hazards) {
        if (hz.def.groupId && this.disabledHazardGroups.has(hz.def.groupId) && hz.beam) {
          hz.beam.destroy()
          hz.beam = undefined
        }
      }
      gameAudio.bolt()
      this.spawnPopText(sw.sprite.x, sw.sprite.y - 24, 'KLIK! LASERS UIT!', '#141414', '#2ECC71')
    })

    this.physics.add.overlap(this.player, this.hazardsGroup, (_p, hzObj) => {
      const hz = hzObj as Phaser.Physics.Arcade.Image
      if (this.time.now < this.superActiveUntil) {
        if (hz.getData('destructible')) hz.destroy()
        return
      }
      this.damagePlayer()
    })

    // Breakable empty-battery walls (broken only by Superkracht dash!)
    this.physics.add.collider(this.player, this.breakableWallsGroup, (_p, wallObj) => {
      const wall = wallObj as Phaser.Physics.Arcade.Image
      if (this.time.now < this.superActiveUntil) {
        gameAudio.bolt()
        this.spawnPopText(wall.x, wall.y - 24, 'KRAKK! +5', '#141414', '#FFD60A')
        this.sparksCount += 5
        wall.destroy()
        this.emitHud()
      } else {
        // Gentle nudge up so Flits can jump over if not dashing
        const pb = this.player.body as Phaser.Physics.Arcade.Body
        if (pb.blocked.right) {
          this.spawnPopText(wall.x, wall.y - 36, 'SUPERKRACHT!', '#FFFFFF', '#E62E2D')
        }
      }
    })

    // Spring-Spoel bounce pads
    this.physics.add.overlap(this.player, this.springPadsGroup, (_p, padObj) => {
      const pad = padObj as Phaser.Physics.Arcade.Image
      const pb = this.player.body as Phaser.Physics.Arcade.Body
      if (pb.velocity.y >= -40) {
        pb.setVelocityY(SPRING_VELOCITY)
        this.jumpsUsed = 1
        gameAudio.doubleJump()
        this.spawnPopText(pad.x, pad.y - 26, 'BOING!', '#141414', '#2ECC71')
      }
    })

    // Free Superkracht pickup orb
    this.physics.add.overlap(this.player, this.superPickupsGroup, (_p, orbObj) => {
      const orb = orbObj as Phaser.Physics.Arcade.Image
      this.superCharges += 1
      gameAudio.bolt()
      this.spawnPopText(orb.x, orb.y - 20, '+1 SUPERKRACHT!', '#FFFFFF', '#E62E2D')
      orb.destroy()
      this.emitHud()
    })

    // Collect sparks
    this.physics.add.overlap(this.player, this.sparksGroup, (_p, sparkObj) => {
      const sp = sparkObj as Phaser.Physics.Arcade.Image
      this.sparksCount += 1
      gameAudio.spark()
      this.spawnPopText(sp.x, sp.y - 12, '+1', '#141414', '#FFD60A')
      sp.destroy()
      this.emitHud()
    })

    // Collect hidden Bliksemmunten
    this.physics.add.overlap(this.player, this.boltsGroup, (_p, boltObj) => {
      const b = boltObj as Phaser.Physics.Arcade.Image
      const idx = Number(b.getData('boltIndex')) || 1
      this.boltsFound.add(idx)
      gameAudio.bolt()
      this.spawnPopText(b.x, b.y - 18, 'BLIKSEMMUNT!', '#FFFFFF', '#E62E2D')
      b.destroy()
      this.emitHud()
    })

    // Boss shockwaves
    this.physics.add.overlap(this.player, this.shockwavesGroup, (_p, waveObj) => {
      const wave = waveObj as Phaser.Physics.Arcade.Image
      if (this.time.now < this.superActiveUntil) {
        wave.destroy()
        return
      }
      this.damagePlayer()
    })

    for (const enemy of this.enemies) {
      this.physics.add.overlap(this.player, enemy, () => this.handleEnemyContact(enemy))
    }

    if (this.boss) {
      const bossRef = this.boss
      this.physics.add.overlap(this.player, bossRef, () => this.handleBossContact(bossRef))
    }

    this.cameras.main.startFollow(this.player, true, 0.14, 0.14, -95, 16)

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.paused || this.finished) return
      this.pointerDown = true
      this.pointerStartY = pointer.y
      this.swipeConsumed = false
      this.tryJump()
    })

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.pointerDown || this.swipeConsumed || this.paused || this.finished) return
      if (this.pointerStartY - pointer.y > 44) {
        this.swipeConsumed = true
        this.triggerSuperPower()
      }
    })

    this.input.on('pointerup', () => {
      this.pointerDown = false
    })

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys()
      this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE)
      this.superKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S)
    }

    this.emitHud()
    this.spawnPopText(startX + 40, GROUND_Y - 125, 'VAK 1 — START!', '#141414', '#FFD60A')
  }

  private buildGeneratedTextures(): void {
    if (!this.textures.exists('spark_orb')) {
      const g = this.add.graphics()
      g.fillStyle(0xffd60a, 1)
      g.lineStyle(3, 0x141414, 1)
      g.fillCircle(14, 14, 11)
      g.strokeCircle(14, 14, 11)
      g.fillStyle(0xe62e2d, 1)
      g.fillTriangle(15, 5, 9, 15, 14, 15)
      g.fillTriangle(13, 23, 19, 13, 14, 13)
      g.generateTexture('spark_orb', 28, 28)
      g.destroy()
    }
    if (!this.textures.exists('bolt_coin')) {
      const g = this.add.graphics()
      g.fillStyle(0xe62e2d, 1)
      g.lineStyle(3, 0x141414, 1)
      g.fillRoundedRect(2, 2, 32, 32, 8)
      g.strokeRoundedRect(2, 2, 32, 32, 8)
      g.fillStyle(0xffd60a, 1)
      g.fillTriangle(20, 6, 10, 20, 18, 20)
      g.fillTriangle(16, 30, 26, 16, 18, 16)
      g.generateTexture('bolt_coin', 36, 36)
      g.destroy()
    }
    if (!this.textures.exists('comic_ground')) {
      const g = this.add.graphics()
      g.fillStyle(0x1d243b, 1)
      g.fillRect(0, 0, 64, 64)
      g.fillStyle(0xffd60a, 1)
      g.fillRect(0, 0, 64, 10)
      g.lineStyle(3, 0x141414, 1)
      g.strokeRect(1.5, 1.5, 61, 61)
      g.generateTexture('comic_ground', 64, 64)
      g.destroy()
    }
    if (!this.textures.exists('comic_platform')) {
      const g = this.add.graphics()
      g.fillStyle(0x00a8e8, 1)
      g.lineStyle(3, 0x141414, 1)
      g.fillRoundedRect(2, 2, 116, 22, 5)
      g.strokeRoundedRect(2, 2, 116, 22, 5)
      g.generateTexture('comic_platform', 120, 26)
      g.destroy()
    }
    if (!this.textures.exists('spring_pad')) {
      const g = this.add.graphics()
      g.fillStyle(0x2ecc71, 1)
      g.lineStyle(3, 0x141414, 1)
      g.fillRoundedRect(2, 2, 48, 18, 6)
      g.strokeRoundedRect(2, 2, 48, 18, 6)
      g.fillStyle(0xffd60a, 1)
      g.fillTriangle(26, 4, 16, 15, 36, 15)
      g.generateTexture('spring_pad', 52, 22)
      g.destroy()
    }
    if (!this.textures.exists('battery_wall')) {
      const g = this.add.graphics()
      g.fillStyle(0x475569, 1)
      g.lineStyle(3, 0x141414, 1)
      g.fillRoundedRect(2, 2, 32, 92, 5)
      g.strokeRoundedRect(2, 2, 32, 92, 5)
      g.fillStyle(0xe62e2d, 1)
      g.fillRect(8, 22, 20, 14)
      g.fillRect(8, 56, 20, 14)
      g.generateTexture('battery_wall', 36, 96)
      g.destroy()
    }
    if (!this.textures.exists('super_orb')) {
      const g = this.add.graphics()
      g.fillStyle(0xe62e2d, 1)
      g.lineStyle(3, 0x141414, 1)
      g.fillCircle(18, 18, 15)
      g.strokeCircle(18, 18, 15)
      g.fillStyle(0xffd60a, 1)
      g.fillTriangle(20, 5, 10, 20, 18, 20)
      g.fillTriangle(16, 31, 26, 16, 18, 16)
      g.generateTexture('super_orb', 36, 36)
      g.destroy()
    }
    if (!this.textures.exists('shockwave')) {
      const g = this.add.graphics()
      g.fillStyle(0x00a8e8, 1)
      g.lineStyle(3, 0x141414, 1)
      g.fillRoundedRect(2, 4, 34, 22, 8)
      g.strokeRoundedRect(2, 4, 34, 22, 8)
      g.fillStyle(0xffd60a, 1)
      g.fillRect(8, 10, 22, 8)
      g.generateTexture('shockwave', 38, 30)
      g.destroy()
    }
    if (!this.textures.exists('moving_platform')) {
      const g = this.add.graphics()
      g.fillStyle(0xf97316, 1)
      g.lineStyle(3, 0x141414, 1)
      g.fillRoundedRect(2, 2, 116, 22, 6)
      g.strokeRoundedRect(2, 2, 116, 22, 6)
      g.fillStyle(0xffd60a, 1)
      g.fillRect(14, 9, 92, 6)
      g.generateTexture('moving_platform', 120, 26)
      g.destroy()
    }
    if (!this.textures.exists('rhythm_block')) {
      const g = this.add.graphics()
      g.fillStyle(0x8b5cf6, 1)
      g.lineStyle(3, 0x141414, 1)
      g.fillRoundedRect(2, 2, 116, 22, 5)
      g.strokeRoundedRect(2, 2, 116, 22, 5)
      g.fillStyle(0xffd60a, 1)
      g.fillCircle(24, 13, 4)
      g.fillCircle(60, 13, 4)
      g.fillCircle(96, 13, 4)
      g.generateTexture('rhythm_block', 120, 26)
      g.destroy()
    }
    if (!this.textures.exists('crumble_cloud')) {
      const g = this.add.graphics()
      g.fillStyle(0xf8fafc, 1)
      g.lineStyle(3, 0x141414, 1)
      g.fillRoundedRect(2, 4, 116, 20, 10)
      g.strokeRoundedRect(2, 4, 116, 20, 10)
      g.generateTexture('crumble_cloud', 120, 26)
      g.destroy()
    }
    if (!this.textures.exists('switch_off')) {
      const g = this.add.graphics()
      g.fillStyle(0xe62e2d, 1)
      g.lineStyle(3, 0x141414, 1)
      g.fillRoundedRect(2, 2, 34, 34, 8)
      g.strokeRoundedRect(2, 2, 34, 34, 8)
      g.fillStyle(0xffffff, 1)
      g.fillCircle(19, 19, 7)
      g.generateTexture('switch_off', 38, 38)
      g.destroy()
    }
    if (!this.textures.exists('switch_on')) {
      const g = this.add.graphics()
      g.fillStyle(0x2ecc71, 1)
      g.lineStyle(3, 0x141414, 1)
      g.fillRoundedRect(2, 2, 34, 34, 8)
      g.strokeRoundedRect(2, 2, 34, 34, 8)
      g.fillStyle(0xffd60a, 1)
      g.fillCircle(19, 19, 7)
      g.generateTexture('switch_on', 38, 38)
      g.destroy()
    }
    if (!this.textures.exists('comet_proj')) {
      const g = this.add.graphics()
      g.fillStyle(0xf97316, 1)
      g.lineStyle(3, 0x141414, 1)
      g.fillCircle(16, 16, 13)
      g.strokeCircle(16, 16, 13)
      g.fillStyle(0xffd60a, 1)
      g.fillCircle(16, 16, 6)
      g.generateTexture('comet_proj', 32, 32)
      g.destroy()
    }
    if (!this.textures.exists('water_drop')) {
      const g = this.add.graphics()
      g.fillStyle(0x00a8e8, 1)
      g.lineStyle(2, 0x141414, 1)
      g.fillCircle(12, 12, 9)
      g.strokeCircle(12, 12, 9)
      g.generateTexture('water_drop', 24, 24)
      g.destroy()
    }
    if (!this.textures.exists('lightning_bolt')) {
      const g = this.add.graphics()
      g.fillStyle(0xffd60a, 1)
      g.lineStyle(2, 0x141414, 1)
      g.fillRect(6, 0, 12, 320)
      g.strokeRect(6, 0, 12, 320)
      g.generateTexture('lightning_bolt', 24, 320)
      g.destroy()
    }
    if (!this.textures.exists('laser_beam')) {
      const g = this.add.graphics()
      g.fillStyle(0xe62e2d, 0.92)
      g.lineStyle(2, 0x141414, 1)
      g.fillRect(4, 0, 12, 260)
      g.strokeRect(4, 0, 12, 260)
      g.generateTexture('laser_beam', 20, 260)
      g.destroy()
    }
  }

  private buildComicPanel(
    panel: PanelDef,
    bounds: PanelBounds,
    isFinalPanel: boolean,
  ): void {
    const panelTop = 22
    const panelH = WORLD_HEIGHT - 44
    const bgHex = this.cfg.panelBg
      ? Number.parseInt(this.cfg.panelBg.replace('#', ''), 16)
      : 0xfff8dc

    const bg = this.add.graphics().setDepth(0)
    bg.fillStyle(bgHex, 1)
    bg.fillRect(bounds.startX, panelTop, panel.width, panelH)

    bg.fillStyle(0x1d243b, 0.14)
    for (let sx = bounds.startX + 24; sx < bounds.endX - 60; sx += 92) {
      const bh = 68 + ((sx * 17) % 85)
      bg.fillRect(sx, GROUND_Y - bh, 64, bh)
      bg.fillStyle(0xffd60a, 0.35)
      bg.fillRect(sx + 12, GROUND_Y - bh + 16, 12, 14)
      bg.fillRect(sx + 38, GROUND_Y - bh + 16, 12, 14)
      bg.fillStyle(0x1d243b, 0.14)
    }

    bg.lineStyle(5, 0x141414, 1)
    bg.strokeRect(bounds.startX, panelTop, panel.width, panelH)

    const capText = this.add
      .text(bounds.startX + 14, panelTop + 10, `VAK ${panel.index + 1}: ${panel.title.toUpperCase()}`, {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#141414',
        backgroundColor: '#FFD60A',
        padding: { x: 8, y: 4 },
      })
      .setDepth(5)
    const capBorder = this.add.graphics().setDepth(5)
    capBorder.lineStyle(2, 0x141414, 1)
    capBorder.strokeRect(capText.x - 1, capText.y - 1, capText.width + 2, capText.height + 2)

    if (!isFinalPanel) {
      this.add
        .text(bounds.endX + GUTTER_WIDTH / 2, GROUND_Y - 70, 'SPRING!', {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#141414',
        })
        .setOrigin(0.5)
        .setDepth(4)
    }

    // Build ground segments with power-out GAPS!
    const sortedGaps = [...bounds.gaps].sort((a, b) => a.startX - b.startX)
    let segStart = bounds.startX
    for (const gap of sortedGaps) {
      if (gap.startX > segStart) {
        const w = gap.startX - segStart
        const ground = this.platforms.create(
          segStart + w / 2,
          GROUND_Y + 24,
          'comic_ground',
        ) as Phaser.Physics.Arcade.Image
        ground.setDisplaySize(w, 48).refreshBody().setDepth(3)
      }
      // Dark powerless gap visual
      const gapW = gap.endX - gap.startX
      const gapGfx = this.add.graphics().setDepth(2)
      gapGfx.fillStyle(0x141414, 0.85)
      gapGfx.fillRect(gap.startX, GROUND_Y, gapW, 48)
      gapGfx.lineStyle(2, 0xe62e2d, 1)
      gapGfx.strokeRect(gap.startX, GROUND_Y, gapW, 48)
      if (this.cfg.level.id === 'ch1-l1' && panel.index === 1) {
        this.add
          .text(gap.startX + gapW / 2, GROUND_Y - 26, 'SPRING!', {
            fontFamily: 'Fredoka, sans-serif',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#141414',
            backgroundColor: '#FFD60A',
            padding: { x: 4, y: 2 },
          })
          .setOrigin(0.5)
          .setDepth(6)
      }
      segStart = Math.max(segStart, gap.endX)
    }
    if (segStart < bounds.endX) {
      const w = bounds.endX - segStart
      const ground = this.platforms.create(
        segStart + w / 2,
        GROUND_Y + 24,
        'comic_ground',
      ) as Phaser.Physics.Arcade.Image
      ground.setDisplaySize(w, 48).refreshBody().setDepth(3)
    }

    for (const p of panel.platforms) {
      const px = bounds.startX + panel.width * p.xRatio
      const py = GROUND_Y - p.elevation
      const plat = this.platforms.create(px, py, 'comic_platform') as Phaser.Physics.Arcade.Image
      plat.setDisplaySize(p.width, 24).refreshBody().setDepth(4)
    }

    // M6: Moving platforms (boats, cranes, sinking ferries)
    for (const mp of panel.movingPlatforms ?? []) {
      const px = bounds.startX + panel.width * mp.xRatio
      const py = GROUND_Y - mp.elevation
      const sprite = this.movingPlatformsGroup.create(px, py, 'moving_platform') as Phaser.Physics.Arcade.Image
      sprite.setDisplaySize(mp.width, 24).setDepth(5)
      const mb = sprite.body as Phaser.Physics.Arcade.Body
      mb.setAllowGravity(false)
      mb.setImmovable(true)
      mb.setSize(sprite.width, sprite.height)
      this.movingPlatforms.push({
        sprite,
        axis: mp.axis,
        originX: px,
        originY: py,
        distance: mp.distance,
        speed: mp.speed,
        pauseMs: mp.pauseMs,
        dir: 1,
        progress: 0,
        pausedUntil: 0,
        lastX: px,
        lastY: py,
        sinkAfterMs: mp.sinkAfterMs,
        standStartMs: null,
        sunkUntil: 0,
      })
    }

    // M6: Updraft wind columns (lift Flits while gliding!)
    for (const up of panel.updrafts ?? []) {
      const ux = bounds.startX + panel.width * up.xRatio
      const uy = GROUND_Y - up.height / 2
      const gfx = this.add
        .rectangle(ux, uy, up.width, up.height, 0x00a8e8, 0.22)
        .setStrokeStyle(2, 0x00a8e8, 0.7)
        .setDepth(2)
      const label = this.add
        .text(ux, uy - up.height / 2 + 14, '↑↑↑', {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#00A8E8',
        })
        .setOrigin(0.5)
        .setDepth(3)
      this.updrafts.push({
        x: ux,
        y: uy,
        width: up.width,
        height: up.height,
        onBeat: Boolean(up.onBeat),
        gfx,
        label,
      })
    }

    // M7: Rhythm blocks (120 bpm synced to AudioContext.currentTime)
    for (const rb of panel.rhythmBlocks ?? []) {
      const px = bounds.startX + panel.width * rb.xRatio
      const py = GROUND_Y - rb.elevation
      const sprite = this.rhythmBlocksGroup.create(px, py, 'rhythm_block') as Phaser.Physics.Arcade.Image
      sprite.setDisplaySize(rb.width, 24).setDepth(5)
      const b = sprite.body as Phaser.Physics.Arcade.Body
      b.setAllowGravity(false)
      b.setImmovable(true)
      this.rhythmBlocks.push({
        sprite,
        beatsOn: rb.beatsOn,
        beatsOff: rb.beatsOff,
        phase: rb.phase,
      })
    }

    // M7: Crumble clouds (dissolve after standing, respawn)
    for (const cr of panel.crumbles ?? []) {
      const px = bounds.startX + panel.width * cr.xRatio
      const py = GROUND_Y - cr.elevation
      const sprite = this.crumblesGroup.create(px, py, 'crumble_cloud') as Phaser.Physics.Arcade.Image
      sprite.setDisplaySize(cr.width, 24).setDepth(5)
      const b = sprite.body as Phaser.Physics.Arcade.Body
      b.setAllowGravity(false)
      b.setImmovable(true)
      this.crumbles.push({
        sprite,
        crumbleMs: cr.crumbleMs,
        respawnMs: cr.respawnMs,
        originX: px,
        state: 'solid',
        stateUntil: 0,
      })
    }

    // M7: Switches (disable hazard groups)
    for (const sw of panel.switches ?? []) {
      const sx = bounds.startX + panel.width * sw.xRatio
      const sy = GROUND_Y - sw.elevation
      const sprite = this.switchesGroup.create(sx, sy, 'switch_off') as Phaser.Physics.Arcade.Image
      sprite.refreshBody().setDepth(7)
      this.switches.push({ sprite, targets: sw.targets, pressed: false })
    }

    // M7: Hazards (komeet, bliksem, laser — all with >= 800 ms telegraph)
    for (const hz of panel.hazards ?? []) {
      const hx = bounds.startX + panel.width * hz.xRatio
      this.hazards.push({
        def: hz,
        panelIndex: panel.index,
        x: hx,
        width: hz.width ?? 28,
        nextTriggerAt: this.time.now + 1200 + (hz.phaseMs ?? 0),
      })
    }

    for (const bw of panel.breakableWalls ?? []) {
      const wx = bounds.startX + panel.width * bw.xRatio
      const h = bw.height ?? 96
      const wy = GROUND_Y - (bw.elevation ?? 0) - h / 2
      const wall = this.breakableWallsGroup.create(wx, wy, 'battery_wall') as Phaser.Physics.Arcade.Image
      wall.setDisplaySize(36, h).refreshBody().setDepth(7)
    }

    if (panel.freeSuperPickupXRatio !== undefined) {
      const ox = bounds.startX + panel.width * panel.freeSuperPickupXRatio
      const orb = this.superPickupsGroup.create(ox, GROUND_Y - 56, 'super_orb') as Phaser.Physics.Arcade.Image
      orb.setDepth(9)
    }

    for (const pad of panel.springPads ?? []) {
      const px = bounds.startX + panel.width * pad.xRatio
      const sp = this.springPadsGroup.create(px, GROUND_Y - 10, 'spring_pad') as Phaser.Physics.Arcade.Image
      sp.refreshBody().setDepth(5)
    }

    for (const sp of panel.sparks) {
      const sx = bounds.startX + panel.width * sp.xRatio
      const sy = GROUND_Y - sp.elevation
      const orb = this.sparksGroup.create(sx, sy, 'spark_orb') as Phaser.Physics.Arcade.Image
      orb.setDepth(8)
    }

    if (panel.bolt) {
      const bx = bounds.startX + panel.width * panel.bolt.xRatio
      const by = GROUND_Y - panel.bolt.elevation
      const coin = this.boltsGroup.create(bx, by, 'bolt_coin') as Phaser.Physics.Arcade.Image
      coin.setData('boltIndex', panel.bolt.index)
      coin.setDepth(9)
      if (!this.cfg.reducedMotion) {
        this.tweens.add({
          targets: coin,
          y: by - 8,
          duration: 700,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        })
      }
    }

    for (const e of panel.enemies) {
      const ex = bounds.startX + panel.width * e.xRatio
      const isFlying =
        e.kind === 'knetter_wolk' || e.kind === 'donder_wolk' || e.kind === 'meeuw_drone'
      const ey = isFlying ? GROUND_Y - (e.elevation ?? 125) : GROUND_Y - 28
      const textureKey = this.textures.exists(e.kind) ? e.kind : 'vonk_kruiper'
      const enemy = this.physics.add.sprite(ex, ey, textureKey) as EnemySprite
      const w = isFlying ? 62 : 52
      const h = e.kind === 'meeuw_drone' ? 42 : isFlying ? 54 : 58
      enemy.setDisplaySize(w, h)
      enemy.setDepth(12)
      const bBody = enemy.body as Phaser.Physics.Arcade.Body
      bBody.setAllowGravity(false)
      bBody.setSize(enemy.width * 0.66, enemy.height * 0.66)
      enemy.enemyKind = e.kind
      enemy.panelIndex = panel.index
      enemy.baseY = ey
      enemy.minX = Math.max(bounds.startX + 42, ex - e.patrolWidth / 2)
      enemy.maxX = Math.min(bounds.endX - 42, ex + e.patrolWidth / 2)
      enemy.patrolSpeed = -Math.abs(e.speed)
      enemy.phaseOffset = ex * 0.02
      enemy.telegraphMs = Math.max(800, e.telegraphMs ?? 850)
      enemy.nextActionAt = this.time.now + 1500 + ((ex * 7) % 900)
      this.enemies.push(enemy)
    }

    // 2- or 3-Phase Boss spawn with unique per-chapter sprite & Power Shield!
    if (panel.boss) {
      this.bossArena = bounds
      const bx = bounds.endX - 180
      const chapterBossKey = `boss_${this.cfg.level.chapterId}`
      const bossKey = this.textures.exists(chapterBossKey) ? chapterBossKey : 'vonk_kruiper'
      const boss = this.physics.add.sprite(bx, GROUND_Y - 56, bossKey) as BossSprite
      boss.setDisplaySize(108, 116)
      boss.setDepth(15)
      const bBody = boss.body as Phaser.Physics.Arcade.Body
      bBody.setAllowGravity(false)
      bBody.setSize(boss.width * 0.72, boss.height * 0.78)

      const phases = panel.boss.phases ?? [
        { pattern: 'patrol', hitsToClear: Math.max(1, panel.boss.maxHits - 1), shield: false },
        { pattern: 'shield', hitsToClear: 1, shield: true },
      ]
      boss.bossName = panel.boss.name
      boss.hp = panel.boss.maxHits
      boss.maxHp = panel.boss.maxHits
      boss.phase = 1
      boss.totalPhases = phases.length
      boss.phaseHitsRemaining = phases.map((ph) => ph.hitsToClear)
      boss.phaseShields = phases.map((ph) => Boolean(ph.shield))
      boss.shieldActive = Boolean(phases[0]?.shield)
      boss.minX = Math.max(bounds.startX + 120, bx - panel.boss.patrolWidth / 2)
      boss.maxX = Math.min(bounds.endX - 110, bx + panel.boss.patrolWidth / 2)
      boss.patrolSpeed = -Math.abs(panel.boss.speed)
      boss.invulnUntil = 0
      boss.nextAttackAt = 0
      this.boss = boss

      this.bossShieldRing = this.add
        .circle(bx, GROUND_Y - 56, 70, 0x00a8e8, 0.24)
        .setStrokeStyle(5, 0x00a8e8)
        .setDepth(16)
        .setVisible(boss.shieldActive)
    }

    if (isFinalPanel) {
      this.goalX = bounds.endX - 76
      const post = this.add.graphics().setDepth(6)
      post.fillStyle(0x141414, 1)
      post.fillRect(this.goalX - 6, GROUND_Y - 150, 12, 150)
      post.fillStyle(0x2ecc71, 1)
      post.lineStyle(3, 0x141414, 1)
      post.fillRoundedRect(this.goalX - 24, GROUND_Y - 40, 48, 40, 6)
      post.strokeRoundedRect(this.goalX - 24, GROUND_Y - 40, 48, 40, 6)

      this.lampBulb = this.add
        .circle(this.goalX, GROUND_Y - 166, 26, 0x64748b, 1)
        .setStrokeStyle(4, 0x141414)
        .setDepth(7)
    }
  }

  /** Generic telegraph warning (>= 800 ms; +30% longer when silent assist active). */
  private spawnTelegraph(
    x: number,
    y: number,
    width: number,
    baseMs: number,
    onStrike: () => void,
  ): void {
    const assistActive = (this.panelFails[this.currentPanel] ?? 0) >= 2
    const duration = Math.max(800, Math.round(baseMs * (assistActive ? 1.3 : 1)))
    const warn = this.add
      .rectangle(x, y, width, 16, 0xffd60a, 0.75)
      .setStrokeStyle(2, 0xe62e2d)
      .setDepth(14)

    this.tweens.add({
      targets: warn,
      alpha: 0.2,
      duration: 180,
      yoyo: true,
      repeat: Math.max(1, Math.floor(duration / 360)),
    })

    this.time.delayedCall(duration, () => {
      warn.destroy()
      if (!this.finished && !this.paused) onStrike()
    })
  }

  /** Silent assist: after 2 fails on the same panel, narrow gaps by 0.5 tile (32px). */
  private recordPanelFail(panelIdx: number): void {
    this.panelFails[panelIdx] = (this.panelFails[panelIdx] ?? 0) + 1
    if (this.panelFails[panelIdx] >= 2 && !this.assistAppliedPanels.has(panelIdx)) {
      this.assistAppliedPanels.add(panelIdx)
      const panel = this.panelBounds[panelIdx]
      if (!panel) return
      for (const gap of panel.gaps) {
        // Silently add 16px steel lips on both sides (total 32px = 0.5 tile narrower)
        const leftLip = this.silentAssistLips.create(
          gap.startX + 8,
          GROUND_Y + 24,
          'comic_ground',
        ) as Phaser.Physics.Arcade.Image
        leftLip.setDisplaySize(16, 48).refreshBody().setDepth(3)
        const rightLip = this.silentAssistLips.create(
          gap.endX - 8,
          GROUND_Y + 24,
          'comic_ground',
        ) as Phaser.Physics.Arcade.Image
        rightLip.setDisplaySize(16, 48).refreshBody().setDepth(3)
      }
    }
  }

  private tryJump(): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const maxJumps = this.cfg.loadout.boots ? 2 : 1
    if (body.blocked.down) {
      body.setVelocityY(JUMP_VELOCITY)
      this.jumpsUsed = 1
      gameAudio.jump()
    } else if (this.jumpsUsed < maxJumps) {
      body.setVelocityY(DOUBLE_JUMP_VELOCITY)
      this.jumpsUsed += 1
      gameAudio.doubleJump()
      this.spawnPopText(this.player.x, this.player.y + 18, 'TURBO!', '#141414', '#FFD60A')
    }
  }

  public triggerSuperPower(): void {
    if (this.paused || this.finished) return
    if (this.superCharges <= 0 || this.time.now < this.superActiveUntil) return

    // Chapter 6 Finale Phase 3: Fire all weekly Superdrankjes charges as lightning fireworks!
    if (
      this.boss &&
      !this.boss.defeated &&
      this.boss.totalPhases >= 3 &&
      this.boss.phase === 3 &&
      this.boss.shieldActive &&
      this.bossArena &&
      this.currentPanel === this.bossArena.index
    ) {
      const boltsToFire = Math.max(1, this.superCharges)
      this.superCharges = 0
      this.superActiveUntil = this.time.now + 2400
      this.boss.shieldActive = false
      this.bossShieldRing?.setVisible(false)
      gameAudio.superPower()
      this.spawnPopText(
        this.boss.x,
        this.boss.y - 64,
        `BLIKSEM-VUURWERK! (${boltsToFire}×)`,
        '#141414',
        '#FFD60A',
      )
      for (let i = 0; i < Math.min(boltsToFire, 8); i++) {
        this.time.delayedCall(i * 120, () => {
          if (!this.boss || this.boss.defeated) return
          gameAudio.bolt()
          if (!this.cfg.reducedMotion) {
            this.cameras.main.flash(90, 255, 214, 10)
            this.cameras.main.shake(100, 0.008)
          }
          const beam = this.add
            .line(0, 0, this.player.x, this.player.y, this.boss.x, this.boss.y, 0xffd60a, 1)
            .setLineWidth(6)
            .setDepth(25)
          this.time.delayedCall(110, () => beam.destroy())
        })
      }
      this.time.delayedCall(Math.min(boltsToFire, 8) * 120 + 180, () => {
        if (!this.boss || this.boss.defeated) return
        this.boss.hp = 0
        this.boss.defeated = true
        this.boss.disableBody(true, true)
        this.sparksCount += 25
        this.spawnPopText(this.boss.x, this.boss.y - 46, 'BLIKSEMSTAD GERED!', '#FFFFFF', '#E62E2D')
        this.emitHud()
        this.completeLevel()
      })
      this.emitHud()
      return
    }

    this.superCharges -= 1
    this.superActiveUntil = this.time.now + 1700
    gameAudio.superPower()
    this.spawnPopText(this.player.x + 12, this.player.y - 44, 'SUPERKRACHT!', '#FFFFFF', '#E62E2D')
    if (!this.cfg.reducedMotion) {
      this.cameras.main.flash(180, 255, 214, 10)
    }
    this.emitHud()
  }

  public setPaused(p: boolean): void {
    this.paused = p
    if (p) this.physics.world.pause()
    else this.physics.world.resume()
  }

  public restartLevel(): void {
    this.scene.restart(this.cfg)
  }

  private handleEnemyContact(enemy: EnemySprite): void {
    if (enemy.defeated || this.finished) return
    const pBody = this.player.body as Phaser.Physics.Arcade.Body
    const isSuper = this.time.now < this.superActiveUntil
    const isCloud = enemy.enemyKind === 'knetter_wolk' || enemy.enemyKind === 'donder_wolk'
    // Knetter-Wolk cannot be stomped (only dodged or zapped with Superkracht!)
    const isStomp = !isCloud && pBody.velocity.y > 40 && this.player.y < enemy.y - 10

    if (isSuper || isStomp) {
      enemy.defeated = true
      enemy.disableBody(true, true)
      if (isStomp && !isSuper) {
        pBody.setVelocityY(-370)
      }
      this.sparksCount += 3
      gameAudio.bolt()
      this.spawnPopText(enemy.x, enemy.y - 24, 'KNETTER! +3', '#141414', '#FFD60A')
      this.emitHud()
      return
    }

    this.damagePlayer()
  }

  private handleBossContact(boss: BossSprite): void {
    if (boss.defeated || this.finished) return
    const pBody = this.player.body as Phaser.Physics.Arcade.Body
    const isSuper = this.time.now < this.superActiveUntil
    const isStomp = pBody.velocity.y > 20 && this.player.y < boss.y - 16

    // Phase 2 Power Shield: breaks ONLY with Superkracht!
    if (boss.shieldActive) {
      if (isSuper) {
        boss.shieldActive = false
        boss.invulnUntil = this.time.now + 700
        this.bossShieldRing?.setVisible(false)
        pBody.setVelocityY(-420)
        gameAudio.bolt()
        this.spawnPopText(boss.x, boss.y - 52, 'SCHILD GEBROKEN!', '#FFFFFF', '#00A8E8')
        this.emitHud()
        return
      }
      if (isStomp) {
        pBody.setVelocityY(-440)
        gameAudio.gutterJump()
        this.spawnPopText(boss.x, boss.y - 52, 'GEBRUIK SUPERKRACHT!', '#FFFFFF', '#00A8E8')
        return
      }
      this.damagePlayer()
      return
    }

    if ((isSuper || isStomp) && this.time.now >= boss.invulnUntil) {
      boss.hp -= 1
      boss.invulnUntil = this.time.now + 900
      pBody.setVelocityY(-460)
      gameAudio.bolt()
      if (!this.cfg.reducedMotion) {
        this.cameras.main.shake(180, 0.008)
      }

      if (boss.hp <= 0) {
        boss.defeated = true
        boss.disableBody(true, true)
        this.bossShieldRing?.setVisible(false)
        this.sparksCount += 15
        this.spawnPopText(boss.x, boss.y - 46, 'KA-BOEM! VERSLAGEN!', '#FFFFFF', '#E62E2D')
        this.emitHud()
        this.completeLevel()
        return
      }

      // Transition between phases (supports 2-phase bosses & 3-phase Dr. Duister finale)
      const phaseIdx = boss.phase - 1
      if (phaseIdx < boss.phaseHitsRemaining.length) {
        boss.phaseHitsRemaining[phaseIdx] -= 1
        if (boss.phaseHitsRemaining[phaseIdx] <= 0 && boss.phase < boss.totalPhases) {
          boss.phase += 1
          const nextShield = Boolean(boss.phaseShields[boss.phase - 1])
          boss.shieldActive = nextShield
          boss.nextAttackAt = this.time.now + 1300
          this.bossShieldRing?.setVisible(nextShield)
          const label = nextShield
            ? `FASE ${boss.phase}: STROOMSCHILD!`
            : `FASE ${boss.phase}: PAS OP!`
          this.spawnPopText(boss.x, boss.y - 54, label, '#FFFFFF', '#00A8E8')
          this.emitHud()
          return
        }
      }

      this.spawnPopText(boss.x, boss.y - 44, `BONK! (${boss.hp} over)`, '#141414', '#FFD60A')
      this.emitHud()
      return
    }

    this.damagePlayer()
  }

  private damagePlayer(): void {
    if (this.time.now < this.invulnUntil) return
    const pBody = this.player.body as Phaser.Physics.Arcade.Body

    if (this.shieldActive) {
      this.shieldActive = false
      this.invulnUntil = this.time.now + 1300
      gameAudio.gutterJump()
      this.spawnPopText(this.player.x, this.player.y - 42, 'SCHILD!', '#FFFFFF', '#00A8E8')
      this.emitHud()
      return
    }

    this.hearts -= 1
    this.invulnUntil = this.time.now + 1400
    gameAudio.botHit()
    if (!this.cfg.reducedMotion) {
      this.cameras.main.shake(160, 0.006)
    }
    if (this.hearts <= 0) {
      this.recordPanelFail(this.currentPanel)
      this.respawnAtPanelCheckpoint(true)
    } else {
      pBody.setVelocityY(-280)
      this.emitHud()
    }
  }

  /** Falling into a gap costs 1 heart and resets to the current panel checkpoint. */
  private handleGapFall(): void {
    this.recordPanelFail(this.currentPanel)
    this.hearts -= 1
    gameAudio.botHit()
    if (this.hearts <= 0) {
      this.respawnAtPanelCheckpoint(true)
    } else {
      this.respawnAtPanelCheckpoint(false)
    }
  }

  private respawnAtPanelCheckpoint(refillHearts: boolean): void {
    this.attempts += 1
    if (refillHearts) {
      this.hearts = this.maxHearts
    }
    this.runDir = 1
    const panel = this.panelBounds[this.currentPanel] ?? this.panelBounds[0]
    this.player.setPosition(panel.checkpointX, GROUND_Y - 64)
    const body = this.player.body as Phaser.Physics.Arcade.Body
    body.setVelocity(0, 0)
    this.jumpsUsed = 0
    this.invulnUntil = this.time.now + 1400
    this.spawnPopText(panel.checkpointX + 36, GROUND_Y - 110, 'NOG EENS!', '#141414', '#FFD60A')
    this.emitHud()
  }

  private completeLevel(): void {
    if (this.finished) return
    this.finished = true
    const body = this.player.body as Phaser.Physics.Arcade.Body
    body.setVelocity(0, 0)
    body.setAllowGravity(false)
    this.lampBulb.setFillStyle(0xffd60a, 1)
    this.add
      .circle(this.goalX, GROUND_Y - 166, 74, 0xffd60a, 0.28)
      .setDepth(6)
    gameAudio.lampOn()
    this.time.delayedCall(350, () => gameAudio.victory())
    this.spawnPopText(this.goalX, GROUND_Y - 205, 'WIJKLAMP AAN!', '#141414', '#FFD60A')

    const bolts = Array.from(this.boltsFound).sort((a, b) => a - b)
    const starsEarned = 20 + this.sparksCount + bolts.length * 10
    const elapsedMs = Math.round(this.time.now - this.startTime)

    this.time.delayedCall(900, () => {
      this.cfg.onLevelComplete({
        levelId: this.cfg.level.id,
        chapterId: this.cfg.level.chapterId,
        seasonId: this.cfg.level.seasonId,
        sparks: this.sparksCount,
        boltsFound: bolts,
        starsEarned,
        elapsedMs,
        attempts: this.attempts,
      })
    })
  }

  private spawnPopText(x: number, y: number, label: string, color: string, bgColor: string): void {
    const txt = this.add
      .text(x, y, label, {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color,
        backgroundColor: bgColor,
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(30)
    this.tweens.add({
      targets: txt,
      y: y - 34,
      alpha: 0,
      duration: 750,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    })
  }

  private emitHud(): void {
    const snapshot: StripHudSnapshot = {
      panelIndex: this.currentPanel,
      totalPanels: this.panelBounds.length,
      hearts: this.hearts,
      maxHearts: this.maxHearts,
      shieldActive: this.shieldActive,
      superCharges: this.superCharges,
      sparks: this.sparksCount,
      boltsFound: Array.from(this.boltsFound).sort((a, b) => a - b),
      bossName: this.boss && !this.boss.defeated ? this.boss.bossName : undefined,
      bossHp: this.boss && !this.boss.defeated ? this.boss.hp : undefined,
      bossMaxHp: this.boss && !this.boss.defeated ? this.boss.maxHp : undefined,
      bossPhase: this.boss && !this.boss.defeated ? this.boss.phase : undefined,
      bossShield: this.boss && !this.boss.defeated ? this.boss.shieldActive : undefined,
    }
    this.cfg.onHudChange(snapshot)
  }

  update(_time: number, delta: number): void {
    if (this.paused || this.finished || !this.player?.body) return

    const body = this.player.body as Phaser.Physics.Arcade.Body

    if (
      (this.spaceKey && Phaser.Input.Keyboard.JustDown(this.spaceKey)) ||
      (this.cursors?.up && Phaser.Input.Keyboard.JustDown(this.cursors.up))
    ) {
      this.tryJump()
    }
    if (this.superKey && Phaser.Input.Keyboard.JustDown(this.superKey)) {
      this.triggerSuperPower()
    }

    if (this.boss && !this.boss.defeated && this.bossArena && this.currentPanel === this.bossArena.index) {
      if (this.player.x >= this.bossArena.endX - 46) this.runDir = -1
      else if (this.player.x <= this.bossArena.startX + 46) this.runDir = 1
    } else {
      this.runDir = 1
    }

    const isSuper = this.time.now < this.superActiveUntil
    const speed = isSuper ? SUPER_DASH_SPEED : AUTO_RUN_SPEED
    body.setVelocityX(speed * this.runDir)
    this.player.setFlipX(this.runDir < 0)

    const holdingJump =
      this.pointerDown || Boolean(this.spaceKey?.isDown) || Boolean(this.cursors?.up?.isDown)
    if (holdingJump && body.velocity.y > 70 && !body.blocked.down) {
      body.setVelocityY(Math.min(body.velocity.y, 135))
    }

    // Record Flits's position history for Schaduw-Bot (2.0s mirror delay)
    this.playerHistory.push({ t: this.time.now, x: this.player.x, y: this.player.y })
    const cutoff = this.time.now - 2600
    while (this.playerHistory.length > 0 && this.playerHistory[0].t < cutoff) {
      this.playerHistory.shift()
    }

    const dt = delta / 1000
    const audioClock = getAudioClockSeconds()
    const beatFloat = audioClock * 2 // 120 bpm = 2 beats/sec
    const beatIndex = Math.floor(beatFloat)
    const beatFrac = beatFloat - beatIndex

    // M6: Moving platforms (boats, cranes, sinking ferries) + player carry
    for (const mp of this.movingPlatforms) {
      mp.lastX = mp.sprite.x
      mp.lastY = mp.sprite.y
      const mb = mp.sprite.body as Phaser.Physics.Arcade.Body
      if (mp.sunkUntil > 0) {
        if (this.time.now >= mp.sunkUntil) {
          mp.sunkUntil = 0
          mp.standStartMs = null
          mp.sprite.setPosition(mp.originX, mp.originY).setVisible(true).setAlpha(1)
          mb.enable = true
        }
        continue
      }

      if (mp.sinkAfterMs) {
        if (this.standingOnMoving === mp) {
          if (mp.standStartMs === null) mp.standStartMs = this.time.now
          const elapsed = this.time.now - mp.standStartMs
          if (elapsed > mp.sinkAfterMs * 0.5) {
            mp.sprite.setAlpha(0.65)
            mp.sprite.y += 28 * dt
          }
          if (elapsed >= mp.sinkAfterMs) {
            mp.sunkUntil = this.time.now + 2800
            mp.sprite.setVisible(false)
            mb.enable = false
            continue
          }
        } else {
          mp.standStartMs = null
          mp.sprite.setAlpha(1)
        }
      }

      if (this.time.now >= mp.pausedUntil && mp.distance > 0) {
        mp.progress += mp.speed * dt * mp.dir
        if (mp.progress >= mp.distance) {
          mp.progress = mp.distance
          mp.dir = -1
          mp.pausedUntil = this.time.now + mp.pauseMs
        } else if (mp.progress <= 0) {
          mp.progress = 0
          mp.dir = 1
          mp.pausedUntil = this.time.now + mp.pauseMs
        }
        if (mp.axis === 'x') mp.sprite.x = mp.originX + mp.progress
        else mp.sprite.y = mp.originY - mp.progress
      }

      if (this.standingOnMoving === mp) {
        this.player.x += mp.sprite.x - mp.lastX
        this.player.y += mp.sprite.y - mp.lastY
      }
    }
    this.standingOnMoving = null

    // M6: Updraft wind columns (lift Flits while gliding!)
    for (const up of this.updrafts) {
      const active = !up.onBeat || beatIndex % 4 < 2
      up.gfx.setAlpha(active ? 0.28 : 0.06)
      up.label.setVisible(active)
      if (!active) continue
      const inX = Math.abs(this.player.x - up.x) <= up.width / 2 + 12
      const inY =
        this.player.y <= GROUND_Y && this.player.y >= GROUND_Y - up.height - 20
      if (inX && inY && holdingJump) {
        body.setVelocityY(Math.max(-290, body.velocity.y - 32))
      }
    }

    // M7: Rhythm blocks (120 bpm synced to AudioContext.currentTime, blink 0.5 beat before off)
    for (const rb of this.rhythmBlocks) {
      const cycle = Math.max(1, rb.beatsOn + rb.beatsOff)
      const stepInCycle = ((beatIndex + rb.phase) % cycle + cycle) % cycle
      const isSolid = stepInCycle < rb.beatsOn
      const aboutToTurnOff = isSolid && stepInCycle === rb.beatsOn - 1 && beatFrac >= 0.5
      const b = rb.sprite.body as Phaser.Physics.Arcade.Body
      b.enable = isSolid
      if (!isSolid) {
        rb.sprite.setAlpha(0.18)
      } else if (aboutToTurnOff) {
        rb.sprite.setAlpha(Math.floor(beatFrac * 10) % 2 === 0 ? 0.5 : 1)
      } else {
        rb.sprite.setAlpha(1)
      }
    }

    // M7: Crumble clouds
    for (const cr of this.crumbles) {
      const b = cr.sprite.body as Phaser.Physics.Arcade.Body
      if (cr.state === 'shaking') {
        if (!this.cfg.reducedMotion) {
          cr.sprite.x = cr.originX + Math.sin(this.time.now * 0.06) * 3
        }
        if (this.time.now >= cr.stateUntil) {
          cr.state = 'gone'
          cr.stateUntil = this.time.now + cr.respawnMs
          cr.sprite.setVisible(false)
          b.enable = false
        }
      } else if (cr.state === 'gone' && this.time.now >= cr.stateUntil) {
        cr.state = 'solid'
        cr.sprite.setPosition(cr.originX, cr.sprite.y).clearTint().setVisible(true)
        b.enable = true
      }
    }

    // M7: Periodic hazards (komeet, bliksem, laser) with >= 800 ms telegraphs
    for (const hz of this.hazards) {
      if (hz.def.groupId && this.disabledHazardGroups.has(hz.def.groupId)) continue
      if (hz.panelIndex !== this.currentPanel) continue
      if (this.time.now < hz.nextTriggerAt) continue
      hz.nextTriggerAt = this.time.now + Math.max(1800, hz.def.periodMs)
      const teleY = hz.def.kind === 'komeet' ? GROUND_Y - 10 : GROUND_Y - 120
      this.spawnTelegraph(hz.x, teleY, Math.max(36, hz.width), hz.def.telegraphMs, () => {
        if (hz.def.groupId && this.disabledHazardGroups.has(hz.def.groupId)) return
        if (hz.def.kind === 'komeet') {
          const comet = this.hazardsGroup.create(hz.x, 36, 'comet_proj') as Phaser.Physics.Arcade.Image
          comet.setData('destructible', true).setDepth(14)
          const cb = comet.body as Phaser.Physics.Arcade.Body
          cb.setVelocityY(360)
          this.time.delayedCall(1500, () => {
            if (comet.active) comet.destroy()
          })
        } else if (hz.def.kind === 'bliksem') {
          const bolt = this.hazardsGroup.create(
            hz.x,
            GROUND_Y - 150,
            'lightning_bolt',
          ) as Phaser.Physics.Arcade.Image
          bolt.setDepth(14)
          this.time.delayedCall(Math.max(250, hz.def.activeMs), () => {
            if (bolt.active) bolt.destroy()
          })
        } else if (hz.def.kind === 'laser') {
          const laser = this.hazardsGroup.create(
            hz.x,
            GROUND_Y - 130,
            'laser_beam',
          ) as Phaser.Physics.Arcade.Image
          laser.setDepth(14)
          hz.beam = laser
          this.time.delayedCall(Math.max(400, hz.def.activeMs), () => {
            if (laser.active) laser.destroy()
            if (hz.beam === laser) hz.beam = undefined
          })
        }
      })
    }

    if (!this.cfg.reducedMotion) {
      this.player.setAngle(
        body.blocked.down
          ? (Math.sin(this.time.now * 0.018) * 4 + 4) * this.runDir
          : -6 * this.runDir,
      )
    }

    this.player.setAlpha(
      this.time.now < this.invulnUntil && Math.floor(this.time.now / 90) % 2 === 0 ? 0.45 : 1,
    )
    this.cosmeticAura?.setPosition(this.player.x, this.player.y)
    this.shieldRing.setPosition(this.player.x, this.player.y).setVisible(this.shieldActive)
    this.superAura.setPosition(this.player.x, this.player.y).setVisible(isSuper)

    // Magnet pull
    if (this.cfg.loadout.magnet) {
      const dt = delta / 1000
      for (const child of this.sparksGroup.getChildren()) {
        const sp = child as Phaser.Physics.Arcade.Image
        const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, sp.x, sp.y)
        if (dist < 170) {
          sp.x = Phaser.Math.Linear(sp.x, this.player.x, Math.min(1, dt * 8))
          sp.y = Phaser.Math.Linear(sp.y, this.player.y, Math.min(1, dt * 8))
        }
      }
    }

    for (const enemy of this.enemies) {
      if (enemy.defeated) continue

      // M7: Schaduw-Bot mirrors Flits's position with a 2.0s delay inside its panel
      if (enemy.enemyKind === 'schaduw_bot') {
        if (enemy.panelIndex === this.currentPanel) {
          const targetT = this.time.now - 2000
          const sample = this.playerHistory.find((h) => h.t >= targetT)
          if (sample) {
            const clampedX = Phaser.Math.Clamp(sample.x, enemy.minX, enemy.maxX)
            enemy.x = Phaser.Math.Linear(enemy.x, clampedX, Math.min(1, dt * 6))
            enemy.y = Phaser.Math.Linear(enemy.y, sample.y, Math.min(1, dt * 6))
          }
        }
        continue
      }

      enemy.x += enemy.patrolSpeed * dt
      if (enemy.x <= enemy.minX) {
        enemy.x = enemy.minX
        enemy.patrolSpeed = Math.abs(enemy.patrolSpeed)
        enemy.setFlipX(true)
      } else if (enemy.x >= enemy.maxX) {
        enemy.x = enemy.maxX
        enemy.patrolSpeed = -Math.abs(enemy.patrolSpeed)
        enemy.setFlipX(false)
      }

      if (enemy.enemyKind === 'knetter_wolk' && !this.cfg.reducedMotion) {
        enemy.y = enemy.baseY + Math.sin(this.time.now * 0.004 + enemy.phaseOffset) * 16
      } else if (enemy.enemyKind === 'kometen_bot') {
        // Fast roll + energetic bounce arc!
        const hop = Math.abs(Math.sin(this.time.now * 0.006 + enemy.phaseOffset)) * 58
        enemy.y = enemy.baseY - hop
      } else if (enemy.enemyKind === 'meeuw_drone') {
        if (enemy.divingUntil && this.time.now < enemy.divingUntil) {
          const p = 1 - (enemy.divingUntil - this.time.now) / 900
          enemy.y = enemy.baseY + Math.sin(p * Math.PI) * 95
        } else {
          enemy.y = enemy.baseY + Math.sin(this.time.now * 0.005 + enemy.phaseOffset) * 10
          if (enemy.panelIndex === this.currentPanel && this.time.now >= enemy.nextActionAt) {
            enemy.nextActionAt = this.time.now + 3200
            this.spawnTelegraph(enemy.x, GROUND_Y - 12, 64, enemy.telegraphMs, () => {
              if (!enemy.defeated) enemy.divingUntil = this.time.now + 900
            })
          }
        }
      } else if (enemy.enemyKind === 'sproei_bot') {
        if (enemy.panelIndex === this.currentPanel && this.time.now >= enemy.nextActionAt) {
          enemy.nextActionAt = this.time.now + 2400
          const dir = this.player.x < enemy.x ? -1 : 1
          this.spawnTelegraph(enemy.x + dir * 24, enemy.y - 16, 44, enemy.telegraphMs, () => {
            if (enemy.defeated) return
            const drop = this.shockwavesGroup.create(
              enemy.x + dir * 20,
              enemy.y - 12,
              'water_drop',
            ) as Phaser.Physics.Arcade.Image
            drop.setDepth(13)
            const db = drop.body as Phaser.Physics.Arcade.Body
            db.setAllowGravity(true)
            db.setVelocity(dir * 165, -260)
            this.time.delayedCall(2200, () => {
              if (drop.active) drop.destroy()
            })
          })
        }
      } else if (enemy.enemyKind === 'donder_wolk') {
        if (!this.cfg.reducedMotion) {
          enemy.y = enemy.baseY + Math.sin(this.time.now * 0.004 + enemy.phaseOffset) * 14
        }
        if (enemy.panelIndex === this.currentPanel && this.time.now >= enemy.nextActionAt) {
          enemy.nextActionAt = this.time.now + 3100
          const strikeX = enemy.x
          this.spawnTelegraph(strikeX, GROUND_Y - 110, 32, Math.max(900, enemy.telegraphMs), () => {
            if (enemy.defeated) return
            const bolt = this.hazardsGroup.create(
              strikeX,
              GROUND_Y - 150,
              'lightning_bolt',
            ) as Phaser.Physics.Arcade.Image
            bolt.setDepth(14)
            this.time.delayedCall(450, () => {
              if (bolt.active) bolt.destroy()
            })
          })
        }
      }
    }

    // Boss patrol + Phase 2 telegraphed shockwaves!
    if (this.boss && !this.boss.defeated) {
      this.boss.x += this.boss.patrolSpeed * dt
      if (this.boss.x <= this.boss.minX) {
        this.boss.x = this.boss.minX
        this.boss.patrolSpeed = Math.abs(this.boss.patrolSpeed)
        this.boss.setFlipX(true)
      } else if (this.boss.x >= this.boss.maxX) {
        this.boss.x = this.boss.maxX
        this.boss.patrolSpeed = -Math.abs(this.boss.patrolSpeed)
        this.boss.setFlipX(false)
      }
      this.boss.setAlpha(
        this.time.now < this.boss.invulnUntil && Math.floor(this.time.now / 80) % 2 === 0
          ? 0.45
          : 1,
      )
      this.bossShieldRing?.setPosition(this.boss.x, this.boss.y)

      if (
        this.boss.phase >= 2 &&
        this.bossArena &&
        this.currentPanel === this.bossArena.index &&
        this.time.now >= this.boss.nextAttackAt
      ) {
        this.boss.nextAttackAt = this.time.now + 3400
        const bx = this.boss.x
        this.spawnTelegraph(bx, GROUND_Y - 12, 90, 950, () => {
          if (!this.boss || this.boss.defeated) return
          for (const dir of [-1, 1]) {
            const wave = this.shockwavesGroup.create(
              this.boss.x + dir * 24,
              GROUND_Y - 16,
              'shockwave',
            ) as Phaser.Physics.Arcade.Image
            wave.setDepth(13)
            const wb = wave.body as Phaser.Physics.Arcade.Body
            wb.setVelocityX(dir * 210)
            this.time.delayedCall(2600, () => {
              if (wave.active) wave.destroy()
            })
          }
        })
      }
    }

    // Panel checkpoint detection
    for (const b of this.panelBounds) {
      if (this.player.x >= b.startX && this.player.x <= b.endX && b.index > this.currentPanel) {
        this.currentPanel = b.index
        gameAudio.gutterJump()
        const isBossPanel = this.bossArena && b.index === this.bossArena.index
        this.spawnPopText(
          this.player.x,
          this.player.y - 54,
          isBossPanel ? `EINDBAAS: ${this.boss?.bossName ?? 'BAAS'}!` : `VAK ${b.index + 1}!`,
          isBossPanel ? '#FFFFFF' : '#141414',
          isBossPanel ? '#E62E2D' : '#2ECC71',
        )
        this.cfg.onPanelCheckpoint(b.index)
        this.emitHud()
        break
      }
    }

    if (this.player.y > WORLD_HEIGHT + 40) {
      this.handleGapFall()
      return
    }

    if ((!this.boss || this.boss.defeated) && this.player.x >= this.goalX - 18) {
      this.completeLevel()
    }
  }
}
