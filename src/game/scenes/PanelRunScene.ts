import Phaser from 'phaser'
import { gameAudio } from '@/lib/audio'
import type { StripGameInitConfig, StripHudSnapshot } from '../bridge'
import type { GapDef, PanelDef } from '../content/types'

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
  enemyKind: string
  minX: number
  maxX: number
  baseY: number
  patrolSpeed: number
  phaseOffset: number
  defeated?: boolean
}

interface BossSprite extends Phaser.Physics.Arcade.Sprite {
  bossName: string
  hp: number
  maxHp: number
  phase: number
  phase1HitsLeft: number
  shieldActive: boolean
  minX: number
  maxX: number
  patrolSpeed: number
  invulnUntil: number
  nextAttackAt: number
  defeated?: boolean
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
    this.boss = null
    this.bossArena = null
    this.panelBounds = []
    this.panelFails = {}
    this.assistAppliedPanels = new Set<number>()
  }

  preload(): void {
    if (!this.textures.exists('flits')) {
      this.load.image('flits', this.cfg.flitsSpriteUrl)
    }
    if (!this.textures.exists('vonk_kruiper')) {
      this.load.image('vonk_kruiper', this.cfg.botSpriteUrl)
    }
    if (!this.textures.exists('knetter_wolk')) {
      this.load.image('knetter_wolk', this.cfg.cloudSpriteUrl)
    }
    if (!this.textures.exists('boss_mega_vonk')) {
      this.load.image('boss_mega_vonk', this.cfg.bossSpriteUrl)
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

    for (let i = 0; i < this.cfg.level.panels.length; i++) {
      this.buildComicPanel(
        this.cfg.level.panels[i],
        this.panelBounds[i],
        i === this.cfg.level.panels.length - 1,
      )
    }

    // Player (Flits with long blonde hair!)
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
      const isCloud = e.kind === 'knetter_wolk' || e.kind === 'donder_wolk'
      const ey = isCloud ? GROUND_Y - (e.elevation ?? 120) : GROUND_Y - 28
      const textureKey =
        isCloud && this.textures.exists('knetter_wolk') ? 'knetter_wolk' : 'vonk_kruiper'
      const enemy = this.physics.add.sprite(ex, ey, textureKey) as EnemySprite
      enemy.setDisplaySize(isCloud ? 62 : 50, isCloud ? 52 : 56)
      enemy.setDepth(12)
      const bBody = enemy.body as Phaser.Physics.Arcade.Body
      bBody.setAllowGravity(false)
      bBody.setSize(enemy.width * 0.66, enemy.height * 0.66)
      enemy.enemyKind = e.kind
      enemy.baseY = ey
      enemy.minX = Math.max(bounds.startX + 42, ex - e.patrolWidth / 2)
      enemy.maxX = Math.min(bounds.endX - 42, ex + e.patrolWidth / 2)
      enemy.patrolSpeed = -Math.abs(e.speed)
      enemy.phaseOffset = ex * 0.02
      this.enemies.push(enemy)
    }

    // 2-Phase Boss spawn with Phase 2 Power Shield!
    if (panel.boss) {
      this.bossArena = bounds
      const bx = bounds.endX - 180
      const bossKey = this.textures.exists('boss_mega_vonk') ? 'boss_mega_vonk' : 'vonk_kruiper'
      const boss = this.physics.add.sprite(bx, GROUND_Y - 56, bossKey) as BossSprite
      boss.setDisplaySize(104, 112)
      boss.setDepth(15)
      const bBody = boss.body as Phaser.Physics.Arcade.Body
      bBody.setAllowGravity(false)
      bBody.setSize(boss.width * 0.72, boss.height * 0.78)
      const p1Hits = panel.boss.phases?.[0]?.hitsToClear ?? Math.max(1, panel.boss.maxHits - 1)
      boss.bossName = panel.boss.name
      boss.hp = panel.boss.maxHits
      boss.maxHp = panel.boss.maxHits
      boss.phase = 1
      boss.phase1HitsLeft = p1Hits
      boss.shieldActive = false
      boss.minX = Math.max(bounds.startX + 120, bx - panel.boss.patrolWidth / 2)
      boss.maxX = Math.min(bounds.endX - 110, bx + panel.boss.patrolWidth / 2)
      boss.patrolSpeed = -Math.abs(panel.boss.speed)
      boss.invulnUntil = 0
      boss.nextAttackAt = 0
      this.boss = boss

      this.bossShieldRing = this.add
        .circle(bx, GROUND_Y - 56, 68, 0x00a8e8, 0.24)
        .setStrokeStyle(5, 0x00a8e8)
        .setDepth(16)
        .setVisible(false)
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

      // Transition from Phase 1 -> Phase 2 (activate blue Power Shield!)
      if (boss.phase === 1) {
        boss.phase1HitsLeft -= 1
        if (boss.phase1HitsLeft <= 0) {
          boss.phase = 2
          boss.shieldActive = true
          boss.nextAttackAt = this.time.now + 1400
          this.bossShieldRing?.setVisible(true)
          this.spawnPopText(boss.x, boss.y - 54, 'FASE 2: STROOMSCHILD!', '#FFFFFF', '#00A8E8')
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

    const dt = delta / 1000
    for (const enemy of this.enemies) {
      if (enemy.defeated) continue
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
      if ((enemy.enemyKind === 'knetter_wolk' || enemy.enemyKind === 'donder_wolk') && !this.cfg.reducedMotion) {
        enemy.y = enemy.baseY + Math.sin(this.time.now * 0.004 + enemy.phaseOffset) * 16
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
