import type { EnemyKind, LevelDef } from './content/types'
import type { HeroPowerLoadout } from './loadout'

export interface StripHudSnapshot {
  panelIndex: number
  totalPanels: number
  hearts: number
  maxHearts: number
  shieldActive: boolean
  superCharges: number
  sparks: number
  boltsFound: number[]
  bossName?: string
  bossHp?: number
  bossMaxHp?: number
  bossPhase?: number
  bossShield?: boolean
}

export interface StripLevelCompleteResult {
  levelId: string
  chapterId: string
  seasonId: string
  sparks: number
  boltsFound: number[]
  starsEarned: number
  elapsedMs: number
  attempts: number
}

export interface StripGameInitConfig {
  level: LevelDef
  loadout: HeroPowerLoadout
  panelBg?: string
  equippedAura?: string
  reducedMotion: boolean
  /** The child's own hero, drawn by the page; the picture file stands in for it. */
  heroImage: HTMLImageElement | null
  heroSpriteUrl: string
  botSpriteUrl: string
  cloudSpriteUrl: string
  bossSpriteUrl: string
  enemySpriteUrls?: Partial<Record<EnemyKind, string>>
  onHudChange: (hud: StripHudSnapshot) => void
  onPanelCheckpoint: (panelIndex: number) => void
  onLevelComplete: (result: StripLevelCompleteResult) => void
}

/**
 * Typed bridge between React (`StripGameScreen`) and Phaser (`PanelRunScene`).
 * Phaser never imports `useAppStore` or `backend`.
 */
export interface StripGameHandle {
  pause(): void
  resume(): void
  triggerSuperPower(): void
  restartLevel(): void
  destroy(): void
}
