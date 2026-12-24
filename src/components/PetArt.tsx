const K = '#141414'
const line = { stroke: K, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

/** Drawn sidekick pets, 72×72. */
export function PetArt({ id, className = 'h-16 w-16' }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 72 72" className={className} aria-hidden="true">
      <PetShapes id={id} />
    </svg>
  )
}

export function PetShapes({ id }: { id: string }) {
  switch (id) {
    case 'pet_robo':
      return (
        <g {...line}>
          <path d="M56 44 L64 32" fill="none" />
          <circle cx="65" cy="30" r="3.5" fill="#D92B2A" strokeWidth="2.5" />
          <path d="M20 54 V64 M30 56 V66 M46 56 V66 M55 53 V63" fill="none" strokeWidth="6" />
          <rect x="16" y="38" width="42" height="20" rx="9" fill="#DFE5F5" />
          <path d="M34 39 V57" fill="none" stroke="#00A8E8" strokeWidth="5" />
          <path d="M8 14 L15 24 L20 18 Z M44 14 L37 24 L32 18 Z" fill="#00A8E8" />
          <rect x="6" y="17" width="40" height="30" rx="11" fill="#FFFFFF" />
          <rect x="10" y="22" width="32" height="14" rx="7" fill="#1D243B" strokeWidth="2.5" />
          <circle cx="19" cy="29" r="3" fill="#5CE7FF" stroke="none" />
          <circle cx="33" cy="29" r="3" fill="#5CE7FF" stroke="none" />
          <path d="M23 40.5 Q26 43.5 29 40.5" fill="none" strokeWidth="2.5" />
        </g>
      )
    case 'pet_draak':
      return (
        <g {...line}>
          <path d="M40 34 C48 14 62 14 68 22 C62 24 62 28 63 32 C57 31 54 34 53 40 Z" fill="#FF9F1C" />
          <path d="M44 58 C56 62 66 56 64 46 L70 42 L60 40 C60 48 54 52 46 50 Z" fill="#2FBF68" />
          <path d="M18 44 C16 58 24 66 34 66 C44 66 51 58 49 46 Z" fill="#2FBF68" />
          <path d="M24 48 C23 58 28 63 34 63 C40 63 44 58 43 48 Z" fill="#FFF1A8" strokeWidth="2.5" />
          <path d="M15 18 L19 5 L25 16 Z M39 16 L45 5 L48 18 Z" fill="#FFF8DC" strokeWidth="2.5" />
          <path d="M10 32 C8 18 20 12 32 12 C44 12 55 18 53 32 C52 42 44 47 32 47 C20 47 11 42 10 32 Z" fill="#39CF78" />
          <ellipse cx="31" cy="38" rx="13" ry="7.5" fill="#8BEBB0" strokeWidth="2.5" />
          <circle cx="22" cy="26" r="5" fill="#FFFFFF" strokeWidth="2.5" />
          <circle cx="41" cy="26" r="5" fill="#FFFFFF" strokeWidth="2.5" />
          <circle cx="23" cy="27" r="2.2" fill={K} stroke="none" />
          <circle cx="40" cy="27" r="2.2" fill={K} stroke="none" />
          <path d="M26 39.5 Q31 43 37 39.5" fill="none" strokeWidth="2.5" />
        </g>
      )
    case 'pet_uil':
      return (
        <g {...line}>
          <path d="M14 34 C2 38 4 54 14 58 Z M58 34 C70 38 68 54 58 58 Z" fill="#5A3DA8" />
          <path d="M14 14 L24 20 H48 L58 14 L57 32 C62 52 52 66 36 66 C20 66 10 52 15 32 Z" fill="#7A5BC7" />
          <path d="M22 42 C20 56 27 63 36 63 C45 63 52 56 50 42 Z" fill="#E9DCFF" strokeWidth="2.5" />
          <path d="M29 50 l3 2.5 3-2.5 M38 50 l3 2.5 3-2.5 M33 57 l3 2.5 3-2.5" fill="none" stroke="#9C7FE0" strokeWidth="2.2" />
          <circle cx="26" cy="31" r="9.5" fill="#FFD60A" />
          <circle cx="46" cy="31" r="9.5" fill="#FFD60A" />
          <circle cx="26" cy="31" r="4.8" fill={K} stroke="none" />
          <circle cx="46" cy="31" r="4.8" fill={K} stroke="none" />
          <circle cx="28" cy="29" r="1.7" fill="#FFFFFF" stroke="none" />
          <circle cx="48" cy="29" r="1.7" fill="#FFFFFF" stroke="none" />
          <path d="M32 38 L40 38 L36 45 Z" fill="#FF9F1C" strokeWidth="2.5" />
        </g>
      )
    case 'pet_kat':
      return (
        <g {...line}>
          <path d="M47 62 l4 9 4-9 M58 60 l3 8 4-9" fill="#FFD60A" strokeWidth="2.5" />
          <rect x="44" y="34" width="11" height="26" rx="5" fill="#D92B2A" />
          <rect x="55" y="33" width="11" height="26" rx="5" fill="#D92B2A" />
          <path d="M17 44 C15 60 22 66 32 66 C43 66 50 59 47 44 Z" fill="#FF9F4A" />
          <path d="M25 52 C24 60 27 64 32 64 C37 64 40 60 39 52 Z" fill="#FFF8DC" strokeWidth="2.5" />
          <path d="M8 28 L9 8 L22 16 C28 14 36 14 42 16 L55 8 L56 28 C57 42 47 49 32 49 C17 49 7 42 8 28 Z" fill="#FFAB5E" />
          <path d="M32 14.5 V22 M25 15.5 L26.5 21 M39 15.5 L37.5 21" fill="none" stroke="#D9742A" strokeWidth="3" />
          <ellipse cx="21" cy="31" rx="4.2" ry="5" fill="#FFFFFF" strokeWidth="2.5" />
          <ellipse cx="43" cy="31" rx="4.2" ry="5" fill="#FFFFFF" strokeWidth="2.5" />
          <circle cx="22" cy="32" r="2.2" fill={K} stroke="none" />
          <circle cx="42" cy="32" r="2.2" fill={K} stroke="none" />
          <path d="M29.5 37 H34.5 L32 40 Z" fill="#D9476A" strokeWidth="2" />
          <path d="M32 40 C31 43 28 43.5 27 42 M32 40 C33 43 36 43.5 37 42 M4 34 L14 36 M4 42 L14 40 M60 34 L50 36 M60 42 L50 40" fill="none" strokeWidth="2.2" />
        </g>
      )
    default:
      return null
  }
}
