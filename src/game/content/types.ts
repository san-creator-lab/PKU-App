export interface StoryPanelLine {
  speaker: 'flits' | 'verteller' | 'dr_duister'
  /** Max ~8 words per line (8-year-old reading level). */
  text: string
  voiceClip?: string
}

export type EnemyKind = 'vonk_kruiper' | 'knetter_wolk'

export interface EnemySpawn {
  id: string
  kind: EnemyKind
  /** X offset inside the panel (0..1 normalized). */
  xRatio: number
  /** Optional height above ground (used for flying knetter_wolk). */
  elevation?: number
  patrolWidth: number
  speed: number
}

export interface PlatformDef {
  /** X offset inside the panel (0..1 normalized). */
  xRatio: number
  /** Height above ground in px. */
  elevation: number
  width: number
}

export interface SpringPadDef {
  /** X offset inside the panel (0..1 normalized). */
  xRatio: number
}

export interface BoltDef {
  index: number
  xRatio: number
  elevation: number
}

export interface BossDef {
  id: string
  name: string
  maxHits: number
  patrolWidth: number
  speed: number
}

export interface PanelDef {
  index: number
  title: string
  width: number
  platforms: PlatformDef[]
  springPads?: SpringPadDef[]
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
  levels: LevelDef[]
}

export interface SeasonDef {
  id: string
  title: string
  chapters: ChapterDef[]
}
