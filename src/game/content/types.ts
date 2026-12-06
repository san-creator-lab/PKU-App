export interface StoryPanelLine {
  speaker: 'flits' | 'verteller' | 'dr_duister'
  /** Max ~8 words per line (8-year-old reading level). */
  text: string
  voiceClip?: string
}

export type EnemyKind =
  | 'vonk_kruiper'
  | 'knetter_wolk'
  | 'meeuw_drone'
  | 'sproei_bot'
  | 'kometen_bot'
  | 'donder_wolk'
  | 'schaduw_bot'

export interface EnemySpawn {
  id: string
  kind: EnemyKind
  /** X offset inside the panel (0..1 normalized). */
  xRatio: number
  /** Optional height above ground (used for flying enemies). */
  elevation?: number
  patrolWidth: number
  speed: number
  /** Telegraph warning duration in ms (minimum 800 ms for attacking enemies). */
  telegraphMs?: number
}

export interface PlatformDef {
  /** X offset inside the panel (0..1 normalized). */
  xRatio: number
  /** Height above ground in px. */
  elevation: number
  width: number
}

export interface GapDef {
  /** Start X offset inside the panel (0..1 normalized). */
  xRatio: number
  /** Width in 64px tiles (1 = 64px, 2 = 128px, 3 = 192px). */
  tiles: 1 | 2 | 3
}

export interface MovingPlatformDef extends PlatformDef {
  axis: 'x' | 'y'
  distance: number
  speed: number
  pauseMs: number
  /** Boat sinks after standing still on it for this many ms. */
  sinkAfterMs?: number
}

export interface UpdraftDef {
  xRatio: number
  width: number
  height: number
  /** Active only on musical beats (Ch4 remix). */
  onBeat?: boolean
}

export interface RhythmBlockDef extends PlatformDef {
  beatsOn: number
  beatsOff: number
  phase: number
}

export interface CrumbleDef extends PlatformDef {
  crumbleMs: number
  respawnMs: number
}

export interface HazardDef {
  kind: 'komeet' | 'bliksem' | 'laser'
  xRatio: number
  width?: number
  /** Mandatory telegraph warning duration (>= 800 ms). */
  telegraphMs: number
  activeMs: number
  periodMs: number
  phaseMs?: number
  /** Optional switch group id so switches can disable this hazard. */
  groupId?: string
}

export interface SwitchDef {
  xRatio: number
  elevation: number
  targets: string[]
}

export interface BreakableWallDef {
  /** X offset inside the panel (0..1 normalized). Breaks only with Superkracht dash. */
  xRatio: number
  elevation?: number
  height?: number
}

export interface SpringPadDef {
  /** X offset inside the panel (0..1 normalized). */
  xRatio: number
}

export interface BoltDef {
  index: number
  xRatio: number
  elevation: number
  /** Optional hint on coin placement category (visible/power-route/hidden). */
  route?: 'skill' | 'power' | 'hidden'
}

export interface BossPhaseDef {
  pattern: string
  hitsToClear: number
  /** When true, boss activates a blue power shield broken only by Superkracht. */
  shield?: boolean
}

export interface BossDef {
  id: string
  name: string
  maxHits: number
  patrolWidth: number
  speed: number
  phases?: BossPhaseDef[]
  spriteKey?: string
}

export interface PanelDef {
  index: number
  title: string
  width: number
  platforms: PlatformDef[]
  springPads?: SpringPadDef[]
  gaps?: GapDef[]
  movingPlatforms?: MovingPlatformDef[]
  updrafts?: UpdraftDef[]
  rhythmBlocks?: RhythmBlockDef[]
  crumbles?: CrumbleDef[]
  hazards?: HazardDef[]
  switches?: SwitchDef[]
  breakableWalls?: BreakableWallDef[]
  /** Optional free Superkracht pickup placed in this panel (e.g. Ch1-L4 tutorial). */
  freeSuperPickupXRatio?: number
  checkpointXRatio?: number
  enemies: EnemySpawn[]
  sparks: Array<{ xRatio: number; elevation: number }>
  bolt?: BoltDef
  boss?: BossDef
}

export interface LevelDef {
  id: string
  chapterId: string
  seasonId: string
  number: number
  title: string
  subtitle: string
  /** Calendar day index in the season (1-based). Never tied to protein budget. */
  unlockDayIndex: number
  /** Required previously completed level ID, or null for the first level. */
  requiresLevelId: string | null
  isBossLevel?: boolean
  panels: PanelDef[]
  storyCard: {
    title: string
    lines: StoryPanelLine[]
  }
}

export interface ChapterDef {
  id: string
  seasonId: string
  number: number
  title: string
  districtName: string
  accentColor: string
  /** Sky/panel tint for district variety. */
  panelBg?: string
  /** Weekday the chapter opens (1 = Monday). */
  opensOnWeekday?: 1
  /** Earliest weekday the chapter boss opens (5 = Friday). */
  bossEarliestWeekday?: 5
  levels: LevelDef[]
}

export interface SeasonDef {
  id: string
  title: string
  chapters: ChapterDef[]
}
