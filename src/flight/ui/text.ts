import type { MissionDef, MissionKind } from '../sim/missions'

export const clockText = (s: number): string => {
  const m = Math.floor(s / 60)
  const rest = s - m * 60
  const tenths = rest.toFixed(1).replace('.', ',')
  return m ? `${m}:${tenths.padStart(4, '0')}` : tenths
}

/** "42.1 s" or "1:03.5". */
export const clockWithUnit = (s: number): string => (s >= 60 ? clockText(s) : `${clockText(s)} s`)

/** Goals still within reach right now. */
export function liveGoals(m: MissionDef, time: number, progress: number, hits: number): [boolean, boolean, boolean] {
  if (m.kind === 'stroom') return [true, progress >= 70, progress >= 92]
  const [two, three] = m.times ?? [Infinity, Infinity]
  const fight = m.kind === 'zwerm' || m.kind === 'baas'
  return [true, time <= two, fight ? hits <= (m.maxHits ?? 2) : time <= three]
}

export const KIND_NAME: Record<MissionKind, string> = {
  race: 'Ringenrace', stroom: 'Vonken vangen', lampen: 'Lampen aan', redding: 'Reddingsactie', foto: 'Fotojacht', jacht: 'Achtervolging', zwerm: 'Luchtgevecht', baas: 'Eindbaas',
}
