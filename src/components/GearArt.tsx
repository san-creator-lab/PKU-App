import type { ReactNode } from 'react'
import { PetShapes } from '@/components/PetArt'
import { capeLook, suitLook } from '@/lib/heroLook'

const K = '#141414'

/** Shop item drawn as the hero will wear it. 64×64. */
export function GearArt({ id, className = 'h-16 w-16' }: { id: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      stroke={K}
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {id.startsWith('suit_') && <Suit id={id} />}
      {id.startsWith('cape_') && <Cape id={id} />}
      {id.startsWith('helm_') && (HELMETS[id] ?? HELMETS.helm_klassiek)}
      {id.startsWith('aura_') && (AURAS[id] ?? AURAS.aura_geen)}
      {id.startsWith('pet_') && (
        <g transform="scale(.89)">
          <PetShapes id={id} />
        </g>
      )}
      {id === 'shield' && (
        <>
          <path d="M32 5 L54 12 V30 C54 44 44 53 32 59 C20 53 10 44 10 30 V12 Z" fill="#00A8E8" />
          <path d="M32 5 L54 12 V30 C54 44 44 53 32 59 Z" fill="#0C79C4" stroke="none" />
          <path d="M32 5 L54 12 V30 C54 44 44 53 32 59 C20 53 10 44 10 30 V12 Z" fill="none" />
          <polygon points="36,15 21,34 30,34 26,49 43,28 33,28" fill="#FFD60A" strokeWidth="2.5" />
        </>
      )}
    </svg>
  )
}

function Suit({ id }: { id: string }) {
  const s = suitLook(id)
  return (
    <>
      <path d="M17 8 L25 5 Q32 11 39 5 L47 8 L60 24 L50 33 L46 28 L45 47 H19 L18 28 L14 33 L4 24 Z" fill={s.main} />
      <path d="M41 13 L40 46" stroke={s.shade} strokeWidth="4" fill="none" />
      <path d="M4 24 L14 33 L18.5 28.5 L9 18 Z M60 24 L50 33 L45.5 28.5 L55 18 Z" fill={s.accent} strokeWidth="2.5" />
      <path d="M24 5 Q32 12 40 5" fill="none" strokeWidth="7" />
      <path d="M24 5 Q32 12 40 5" fill="none" stroke={s.accent} strokeWidth="3" />
      <path d="M19 45 H45 V59 H34 L32 54 L30 59 H19 Z" fill={s.legs} />
      <path d="M18 45.5 H46" strokeWidth="6" />
      <rect x="28.5" y="42" width="7" height="7" fill={s.trim} strokeWidth="2" />
      <polygon points="34.5,15 24,29 30.5,29 27.5,39 39,25 32,25" fill={s.emblem} strokeWidth="2.2" />
    </>
  )
}

function Cape({ id }: { id: string }) {
  const c = capeLook(id)
  const shape = 'M22 8 C13 21 7 40 5 56 L14 50 L20 60 L27 51 L32 60 L37 51 L44 60 L50 50 L59 56 C57 40 51 21 42 8 Z'
  return (
    <>
      <defs>
        <linearGradient id={`g-${id}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#FF3D9A" />
          <stop offset=".5" stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#00D8FF" />
        </linearGradient>
        <clipPath id={`c-${id}`}>
          <path d={shape} />
        </clipPath>
      </defs>
      <path d={shape} fill={c.pattern === 'plasma' ? `url(#g-${id})` : c.main} />
      <g clipPath={`url(#c-${id})`} stroke="none">
        {c.pattern === 'bolt' && (
          <path d="M5 56 L14 50 L20 60 L27 51 L32 60 L37 51 L44 60 L50 50 L59 56" stroke="#FFD60A" strokeWidth="8" fill="none" />
        )}
        {c.pattern === 'plasma' && (
          <path d="M4 40 C16 32 22 46 34 38 S52 44 60 34 M8 52 C20 44 28 56 40 48" stroke="#FFFFFF" strokeOpacity=".75" strokeWidth="3" fill="none" />
        )}
        {c.pattern === 'stars' &&
          [
            [20, 34, 1],
            [42, 30, 0.8],
            [32, 46, 1],
            [15, 47, 0.7],
            [48, 46, 0.9],
            [31, 24, 0.6],
          ].map(([x, y, k]) => (
            <path key={`${x}${y}`} transform={`translate(${x} ${y}) scale(${k})`} fill="#FFD60A" d="M0-6 L1.7-1.8 L6-1.5 L2.7 1.3 L3.7 5.7 L0 3.3 L-3.7 5.7 L-2.7 1.3 L-6-1.5 L-1.7-1.8 Z" />
          ))}
      </g>
      <path d="M21 22 L16 44 M43 22 L48 44" stroke={c.fold} strokeWidth="2.8" fill="none" />
      <path d={shape} fill="none" />
      <path d="M20 8 C26 16 38 16 44 8" fill="none" strokeWidth="9" />
      <path d="M20 8 C26 16 38 16 44 8" fill="none" stroke={id === 'cape_geel' ? '#D92B2A' : '#FFD60A'} strokeWidth="4" />
    </>
  )
}

const HELMETS: Record<string, ReactNode> = {
  helm_klassiek: (
    <>
      <path d="M4 24 C15 13 26 17 32 24 C38 17 49 13 60 24 C61 40 51 48 42 46 C37 45 35 39 32 37 C29 39 27 45 22 46 C13 48 3 40 4 24 Z" fill="#1D243B" />
      <path d="M12 30 C18 24 24 27 27 34 C21 38 15 37 12 30 Z M52 30 C46 24 40 27 37 34 C43 38 49 37 52 30 Z" fill="#FFFFFF" strokeWidth="2.2" />
    </>
  ),
  helm_vizier: (
    <>
      <path d="M4 22 C18 14 46 14 60 22 L61 38 C50 47 40 46 32 40 C24 46 14 47 3 38 Z" fill="#00A8E8" />
      <path d="M11 26 C22 21 36 20 46 22" stroke="#BFF0FF" strokeWidth="4" fill="none" />
      <path d="M13 36 H25 M40 36 H50" stroke="#5CE7FF" fill="none" />
      <circle cx="58" cy="30" r="5" fill="#D92B2A" strokeWidth="2.5" />
    </>
  ),
  helm_ninja: (
    <>
      <path d="M46 28 C54 18 60 22 63 14 C64 30 56 34 46 34 Z M46 32 C52 40 58 42 62 50 C52 50 46 44 44 36 Z" fill="#B3221C" />
      <path d="M2 30 C12 18 38 16 50 26 L49 40 C38 30 14 32 3 44 Z" fill="#D92B2A" />
      <path d="M16 23 L35 21 L36 34 L18 36 Z" fill="#DFE5F5" strokeWidth="2.5" />
      <polygon points="28,23 21,30 25.5,30 23.5,34.5 31,27.5 26.5,27.5" fill="#D92B2A" strokeWidth="1.5" />
    </>
  ),
  helm_ruimte: (
    <>
      <path d="M50 13 L56 4" fill="none" />
      <circle cx="57" cy="4" r="3" fill="#FFD60A" strokeWidth="2.5" />
      <path d="M14 50 C22 56 42 56 50 50 V57 C42 63 22 63 14 57 Z" fill="#F6F8FF" />
      <circle cx="32" cy="31" r="23" fill="#F6F8FF" />
      <path d="M14 30 C14 20 22 16 32 16 C42 16 50 20 50 30 C50 40 42 45 32 45 C22 45 14 40 14 30 Z" fill="#1D243B" />
      <path d="M20 28 C21 23 25 21 30 21" stroke="#5CE7FF" strokeWidth="4" fill="none" />
      <rect x="4" y="25" width="7" height="14" rx="3" fill="#D92B2A" strokeWidth="2.5" />
      <rect x="53" y="25" width="7" height="14" rx="3" fill="#D92B2A" strokeWidth="2.5" />
    </>
  ),
  helm_kroon: (
    <>
      <polygon points="6,50 4,18 20,33 32,8 44,33 60,18 58,50" fill="#FFC21A" />
      <path d="M8 43 H56" stroke="#E08A00" strokeWidth="4" fill="none" />
      <circle cx="32" cy="36" r="5" fill="#8B5CF6" strokeWidth="2.5" />
      <circle cx="4.5" cy="17" r="4" fill="#00A8E8" strokeWidth="2.5" />
      <circle cx="32" cy="8" r="4.5" fill="#D92B2A" strokeWidth="2.5" />
      <circle cx="59.5" cy="17" r="4" fill="#00A8E8" strokeWidth="2.5" />
      <rect x="6" y="49" width="52" height="7" rx="2" fill="#FFD60A" />
    </>
  ),
}

const ring = [0, 45, 90, 135, 180, 225, 270, 315]
const AURAS: Record<string, ReactNode> = {
  aura_geen: (
    <>
      <circle cx="32" cy="32" r="21" fill="none" strokeDasharray="3 8" />
      <path d="M19 45 L45 19" fill="none" />
    </>
  ),
  aura_bliksem: (
    <>
      <circle cx="32" cy="32" r="12" fill="#5CE7FF" />
      {ring.map((d, i) => (
        <path
          key={d}
          transform={`rotate(${d} 32 32)`}
          d="M34 2 L27.5 10.5 L32 10.5 L30 18 L37 8.5 L32.5 8.5 Z"
          fill={i % 2 ? '#5CE7FF' : '#FFD60A'}
          strokeWidth="2.2"
        />
      ))}
    </>
  ),
  aura_vuur: (
    <>
      {ring.map((d, i) => (
        <path
          key={d}
          transform={`rotate(${d} 32 32)`}
          d="M22 19 C22 11 29 10 32 1 C35 10 42 11 42 19 Z"
          fill={i % 2 ? '#FF9F1C' : '#D92B2A'}
          strokeWidth="2.5"
        />
      ))}
      <circle cx="32" cy="32" r="14" fill="#FFD60A" />
    </>
  ),
  aura_kristal: (
    <>
      <circle cx="32" cy="32" r="20" fill="none" stroke="#00A8E8" strokeDasharray="2 6" />
      {[0, 60, 120, 180, 240, 300].map((d, i) => (
        <path
          key={d}
          transform={`rotate(${d} 32 32)`}
          d="M32 2 L38 11 L32 22 L26 11 Z"
          fill={i % 2 ? '#7FE9FF' : '#C9A6FF'}
          strokeWidth="2.5"
        />
      ))}
    </>
  ),
}
