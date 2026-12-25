import type { CrystalReward } from '@/hooks/useAppStore'

type Tone = CrystalReward['rarity'] | 'geheim'

const FACETS: Record<Tone, [string, string, string]> = {
  geheim: ['#C4B5FD', '#8B5CF6', '#6D3FE0'],
  zeldzaam: ['#BAE9FF', '#38BDF2', '#0B8CC4'],
  episch: ['#E4D4FF', '#A77BFA', '#7440E0'],
  legendarisch: ['#FFF3A8', '#FFD60A', '#F0A500'],
}

/**
 * The energy crystal on its rock, 96×96. `cracks` 0–2 shows how far it is,
 * and the light inside grows with it.
 */
export function CrystalArt({
  tone = 'geheim',
  cracks = 0,
  className = 'h-16 w-16',
}: {
  tone?: Tone
  cracks?: number
  className?: string
}) {
  const [light, mid, dark] = FACETS[tone]
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true" stroke="#141414" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round">
      <path d="M14 88c-3-9 6-15 14-13 4-6 13-7 20-5 8-4 18-1 21 5 9-1 16 5 13 13z" fill="#5B6478" />
      <path d="M26 77L16 58l7-13 11 8 3 20z" fill={mid} />
      <path d="M16 58l10 1 8-6" fill="none" strokeWidth="2.4" />
      <path d="M70 77l12-16-5-14-13 6-4 20z" fill={dark} />
      <path d="M82 61l-11 0-7-8" fill="none" strokeWidth="2.4" />
      <path d="M48 6L30 27v42l18 10 18-10V27z" fill={mid} />
      <path d="M48 6L30 27l18 7z" fill={light} />
      <path d="M48 6l18 21-18 7z" fill={mid} />
      <path d="M30 27l18 7v45L30 69z" fill={light} />
      <path d="M66 27l-18 7v45l18-10z" fill={dark} />
      <path d="M36 36v20" fill="none" stroke="#fff" strokeWidth="4" />
      {cracks > 0 && (
        <g fill="none" stroke="#141414">
          <path d="M48 34l-8 11 6 8-7 13" strokeWidth="7" />
          <path d="M48 34l-8 11 6 8-7 13" stroke="#FFF7C2" strokeWidth="3" />
        </g>
      )}
      {cracks > 1 && (
        <g fill="none">
          <path d="M62 30l-7 13 8 9-10 14M46 53l9-10" strokeWidth="7" />
          <path d="M62 30l-7 13 8 9-10 14M46 53l9-10" stroke="#FFF7C2" strokeWidth="3" />
        </g>
      )}
    </svg>
  )
}
