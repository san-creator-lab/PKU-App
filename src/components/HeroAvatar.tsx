import { HeroFigure } from '@/components/HeroFigure'
import { PetShapes } from '@/components/PetArt'
import type { Gear } from '@/lib/economy'
import type { PowerZone } from '@/lib/gamification'

export type AvatarState = 'charging' | PowerZone

interface Props {
  /** Fuel state; the hero stays cheerful in every zone. */
  state: AvatarState
  level: number
  size?: number
  /** Equipped shop cosmetics (suit, helmet, cape, pet, aura). */
  gear?: Gear['equipped']
  /** Waves with the raised arm (high-five, celebration). */
  wave?: boolean
}

/** Hero with everything he bought: aura behind, figure, pet floating beside him. */
export function HeroAvatar({ level, size = 180, gear, wave = false }: Props) {
  const height = Math.round(size * 1.15)
  const width = Math.round(height * (225 / 350))
  const aura = gear?.aura && gear.aura !== 'aura_geen' ? gear.aura : level >= 30 ? 'cosmic' : null

  return (
    <div
      style={{ width: Math.max(width, Math.round(size * 0.85)), height }}
      className="relative flex select-none items-end justify-center"
    >
      {aura && <AuraArt id={aura} />}
      <div className="relative z-10 h-full" style={{ width }}>
        <HeroFigure
          level={level}
          suit={gear?.suit}
          helmet={gear?.helmet}
          cape={gear?.cape}
          wave={wave}
          className="h-full w-full"
        />
        {gear?.pet && (
          <svg
            viewBox="0 0 72 72"
            className="hf-pet absolute overflow-visible"
            style={{ width: '36%', right: '-16%', bottom: '4%' }}
            aria-hidden="true"
          >
            <PetShapes id={gear.pet} />
          </svg>
        )}
      </div>
    </div>
  )
}

function AuraArt({ id }: { id: string }) {
  return (
    <svg
      viewBox="-120 -120 240 240"
      className="pointer-events-none absolute left-1/2 top-1/2 z-0 aspect-square h-[104%] -translate-x-1/2 -translate-y-1/2 overflow-visible"
      aria-hidden="true"
    >
      {id === 'aura_vuur' && (
        <g className="hf-spin-slow" stroke="#141414" strokeWidth="3" strokeLinejoin="round">
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${i * 30}) translate(0 -84)`}
              d="M-27 14 C-27 -6 -9 -10 0 -34 C9 -10 27 -6 27 14 Z"
              fill={i % 2 ? '#FF9F1C' : '#D92B2A'}
            />
          ))}
          <circle r="82" fill="#FFD60A" />
        </g>
      )}
      {id === 'aura_bliksem' && (
        <g stroke="#141414" strokeWidth="3" strokeLinejoin="round">
          {[18, 72, 126, 198, 252, 306].map((deg, i) => (
            <g key={deg} transform={`rotate(${deg}) translate(0 -100)`}>
              <path
                className="hf-flicker"
                style={{ animationDelay: `${(i * 0.37) % 1.3}s` }}
                d="M4 -20 L-10 4 L-1 4 L-5 22 L12 -5 L2 -5 Z"
                fill={i % 2 ? '#5CE7FF' : '#FFD60A'}
              />
            </g>
          ))}
        </g>
      )}
      {(id === 'aura_kristal' || id === 'cosmic') && (
        <g className="hf-spin-slow" stroke="#141414" strokeWidth="3" strokeLinejoin="round">
          <circle r="98" fill="none" stroke={id === 'cosmic' ? '#FFD60A' : '#7FE9FF'} strokeWidth="4" strokeDasharray="4 14" />
          {[0, 60, 120, 180, 240, 300].map((deg, i) => (
            <g key={deg} transform={`rotate(${deg}) translate(0 -98)`}>
              {id === 'cosmic' ? (
                <path d="M0 -14 L4 -4 L14 0 L4 4 L0 14 L-4 4 L-14 0 L-4 -4 Z" fill={i % 2 ? '#FFD60A' : '#C9A6FF'} />
              ) : (
                <>
                  <path d="M0 -18 L10 -4 L0 18 L-10 -4 Z" fill={i % 2 ? '#7FE9FF' : '#C9A6FF'} />
                  <path d="M-10 -4 H10 M0 -18 V18" strokeWidth="1.6" strokeOpacity=".5" />
                </>
              )}
            </g>
          ))}
        </g>
      )}
    </svg>
  )
}
