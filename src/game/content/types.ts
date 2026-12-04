export interface StoryPanelLine {
  speaker: 'flits' | 'verteller' | 'dr_duister'
  /** Max ~8 words per line (8-year-old reading level). */
  text: string
  voiceClip?: string
}

export interface EnemySpawn {
  id: string
  kind: 'vonk_kruiper'
  /** X offset inside the panel (0..1 normalized). */
  xRatio: number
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

export interface BoltDef {
  index: number
  xRatio: number
  elevation: number
}

export interface PanelDef {
  index: number
  title: string
  width: number
  platforms: PlatformDef[]
  enemies: EnemySpawn[]
  sparks: Array<{ xRatio: number; elevation: number }>
  bolt?: BoltDef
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
  levels: LevelDef[]
}

export interface SeasonDef {
  id: string
  title: string
  chapters: ChapterDef[]
}
