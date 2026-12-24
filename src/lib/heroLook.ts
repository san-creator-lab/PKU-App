/** Colours of the shop items on the drawn hero; the 3D game uses the same ones. */

export interface SuitLook {
  main: string
  shade: string
  legs: string
  /** Gloves, boots and collar. */
  accent: string
  emblem: string
  trim: string
}

export const SUIT_LOOKS: Record<string, SuitLook> = {
  suit_classic: { main: '#FFD60A', shade: '#E0B300', legs: '#1D243B', accent: '#D92B2A', emblem: '#D92B2A', trim: '#FFD60A' },
  suit_blauw: { main: '#15A6E8', shade: '#0C79C4', legs: '#16264F', accent: '#FFD60A', emblem: '#FFFFFF', trim: '#FFFFFF' },
  suit_rood: { main: '#E63A2C', shade: '#B3221C', legs: '#3A1420', accent: '#FF9F1C', emblem: '#FFD60A', trim: '#FFD60A' },
  suit_groen: { main: '#2FBF68', shade: '#1D8F52', legs: '#17392F', accent: '#FF9F1C', emblem: '#FFD60A', trim: '#FFF8DC' },
  suit_zwart: { main: '#3A4364', shade: '#262D48', legs: '#161A2C', accent: '#00C2E8', emblem: '#5CE7FF', trim: '#5CE7FF' },
  suit_paars: { main: '#8B5CF6', shade: '#6938CF', legs: '#241A4C', accent: '#FF6FAE', emblem: '#FFE45C', trim: '#FFE45C' },
  suit_goud: { main: '#FFC21A', shade: '#E08A00', legs: '#5A3208', accent: '#FFF3B8', emblem: '#FFFFFF', trim: '#FFFFFF' },
}

export interface CapeLook {
  main: string
  fold: string
  pattern: 'plain' | 'bolt' | 'stars' | 'plasma'
}

/** Without a bought cape the hero wears the red one he started with. */
export const CLASSIC_CAPE: CapeLook = { main: '#D92B2A', fold: '#A81D1C', pattern: 'plain' }

export const CAPE_LOOKS: Record<string, CapeLook> = {
  cape_geel: { main: '#FFC21A', fold: '#D98E00', pattern: 'plain' },
  cape_rood: { main: '#D92B2A', fold: '#8F1514', pattern: 'bolt' },
  cape_sterren: { main: '#2B2F7A', fold: '#1A1C52', pattern: 'stars' },
  cape_plasma: { main: '#FF3D9A', fold: '#7A2BD9', pattern: 'plasma' },
}

export function suitLook(id?: string): SuitLook {
  return SUIT_LOOKS[id ?? 'suit_classic'] ?? SUIT_LOOKS.suit_classic
}

export function capeLook(id?: string): CapeLook {
  return (id && CAPE_LOOKS[id]) || CLASSIC_CAPE
}
