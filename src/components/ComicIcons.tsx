/**
 * High-contrast comic-book SVG icons with thick ink outlines (#141414).
 * Replaces shell & button emojis across the app; always safe on yellow (#FFD60A),
 * white, paper (#FFF8DC), and dark surfaces (red uses #D92B2A for WCAG AA contrast).
 */

export interface IconProps {
  className?: string
}

const DEF = 'inline-block h-5 w-5 shrink-0'
const INK = '#141414'

export function ComicHome({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M3 10.5 L12 3 L21 10.5 L21 20.5 L15 20.5 L15 14.5 L9 14.5 L9 20.5 L3 20.5 Z"
        fill="currentColor"
        stroke={INK}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ComicBolt({
  className = 'inline-block h-4 w-4 shrink-0',
  fill = '#D92B2A',
}: IconProps & { fill?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="14,1 4,13 11,13 9,23 20,10 13,10"
        fill={fill}
        stroke={INK}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ComicPerson({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="7.5" r="4" fill="currentColor" stroke={INK} strokeWidth="2.3" />
      <path
        d="M4.5 21 C4.5 16 7.5 13.5 12 13.5 C16.5 13.5 19.5 16 19.5 21 Z"
        fill="currentColor"
        stroke={INK}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ComicLockClosed({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M7.5 10.5 V7.5 C7.5 4.8 9.5 3 12 3 C14.5 3 16.5 4.8 16.5 7.5 V10.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <rect
        x="4.5"
        y="10.5"
        width="15"
        height="10.5"
        rx="2.5"
        fill="currentColor"
        stroke={INK}
        strokeWidth="2.3"
      />
      <circle cx="12" cy="15.7" r="1.6" fill="#FFFFFF" />
    </svg>
  )
}

export function ComicLockOpen({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M7.5 10.5 V7.2 C7.5 4.6 9.5 3 12 3 C14.2 3 15.9 4.3 16.3 6.3"
        fill="none"
        stroke={INK}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <rect
        x="4.5"
        y="10.5"
        width="15"
        height="10.5"
        rx="2.5"
        fill="currentColor"
        stroke={INK}
        strokeWidth="2.3"
      />
      <circle cx="12" cy="15.7" r="1.6" fill={INK} />
    </svg>
  )
}

export function ComicFlame({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12.5 2 C15 6 19 8.8 19 14 C19 18.2 15.9 21.5 12 21.5 C8.1 21.5 5 18.2 5 14 C5 11.4 6.3 9.2 8.2 7.5 C8.2 9.4 9.2 10.4 10.2 10.4 C9.6 7.4 10.6 4.5 12.5 2 Z"
        fill="#FF9F1C"
        stroke={INK}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path
        d="M12 13 C13.6 14.5 14.5 16 14.5 17.5 C14.5 19 13.4 20 12 20 C10.6 20 9.5 19 9.5 17.5 C9.5 16 10.4 14.5 12 13 Z"
        fill="#FFD60A"
      />
    </svg>
  )
}

export function ComicShield({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2.5 L20 5.5 V11.5 C20 16.4 16.5 19.9 12 21.8 C7.5 19.9 4 16.4 4 11.5 V5.5 Z"
        fill="#00A8E8"
        stroke={INK}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path
        d="M12 5.2 V18.6"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  )
}

export function ComicStar({ className = 'inline-block h-4 w-4 shrink-0' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="12,2 15.1,8.3 22,9.3 17,14.1 18.2,21 12,17.7 5.8,21 7,14.1 2,9.3 8.9,8.3"
        fill="#FFD60A"
        stroke={INK}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ComicCheck({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M4.5 12.5 L9.8 18 L19.5 6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ComicPlus({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 4.5 V19.5 M4.5 12 H19.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function ComicMinus({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M5 12 H19"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function ComicCross({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M6 6 L18 18 M18 6 L6 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function ComicBottle({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="9" y="2.5" width="6" height="3" rx="0.8" fill="#FFFFFF" stroke={INK} strokeWidth="2.1" />
      <path
        d="M8.5 5.5 H15.5 L17 9.8 V20 C17 21.1 16.1 21.8 15 21.8 H9 C7.9 21.8 7 21.1 7 20 V9.8 Z"
        fill="#FFFFFF"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <rect x="8.1" y="13" width="7.8" height="7.7" fill="#00A8E8" />
      <line x1="7.4" y1="13" x2="16.6" y2="13" stroke={INK} strokeWidth="2" />
    </svg>
  )
}

export function ComicScanFrame({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M4 8.5 V5.5 C4 4.7 4.7 4 5.5 4 H8.5 M15.5 4 H18.5 C19.3 4 20 4.7 20 5.5 V8.5 M20 15.5 V18.5 C20 19.3 19.3 20 18.5 20 H15.5 M8.5 20 H5.5 C4.7 20 4 19.3 4 18.5 V15.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <line x1="6.5" y1="12" x2="17.5" y2="12" stroke="#D92B2A" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

export function ComicSearch({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" strokeWidth="2.6" />
      <line x1="15.2" y1="15.2" x2="20.5" y2="20.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function ComicPlate({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="2.4" />
    </svg>
  )
}

export function ComicBook({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M4.5 4.5 H17.5 C18.6 4.5 19.5 5.4 19.5 6.5 V19.5 H6.5 C5.4 19.5 4.5 18.6 4.5 17.5 Z"
        fill="#FFFFFF"
        stroke={INK}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <line x1="8" y1="4.5" x2="8" y2="19.5" stroke={INK} strokeWidth="2.2" />
      <line x1="11" y1="9" x2="16.5" y2="9" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <line x1="11" y1="13" x2="15.5" y2="13" stroke={INK} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function ComicChest({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="3" y="7" width="18" height="13" rx="2.5" fill="#FF9F1C" stroke={INK} strokeWidth="2.3" />
      <path d="M3 12 H21" stroke={INK} strokeWidth="2.3" />
      <rect x="10" y="10" width="4" height="5" rx="1" fill="#FFD60A" stroke={INK} strokeWidth="2" />
    </svg>
  )
}

export function ComicPencil({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M4 20 L5.5 14.5 L16.2 3.8 C17 3 18.3 3 19.1 3.8 L20.2 4.9 C21 5.7 21 7 20.2 7.8 L9.5 18.5 Z"
        fill="#FFD60A"
        stroke={INK}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <line x1="14" y1="6" x2="18" y2="10" stroke={INK} strokeWidth="2.1" />
    </svg>
  )
}

export function ComicEye({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M2.5 12 C5 7.2 8.3 5.5 12 5.5 C15.7 5.5 19 7.2 21.5 12 C19 16.8 15.7 18.5 12 18.5 C8.3 18.5 5 16.8 2.5 12 Z"
        fill="#FFFFFF"
        stroke={INK}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" fill={INK} />
    </svg>
  )
}

export function ComicBell({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M18 16.5 H6 L7.5 14 V10 C7.5 7.2 9.5 5 12 5 C14.5 5 16.5 7.2 16.5 10 V14 Z"
        fill="#FFD60A"
        stroke={INK}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path d="M10 17.5 C10.4 19 11.1 19.8 12 19.8 C12.9 19.8 13.6 19 14 17.5" fill="none" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  )
}

export function ComicClock({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill="#FFFFFF" stroke={INK} strokeWidth="2.3" />
      <path d="M12 7.5 V12 L15.5 14" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ComicSliders({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4 7 H20 M4 12 H20 M4 17 H20" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="9" cy="7" r="2.5" fill="#FFD60A" stroke={INK} strokeWidth="2" />
      <circle cx="15" cy="12" r="2.5" fill="#00A8E8" stroke={INK} strokeWidth="2" />
      <circle cx="10" cy="17" r="2.5" fill="#2ECC71" stroke={INK} strokeWidth="2" />
    </svg>
  )
}

export function ComicDocument({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M6 3.5 H14.5 L18.5 7.5 V20.5 H6 Z"
        fill="#FFFFFF"
        stroke={INK}
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path d="M14.5 3.5 V7.5 H18.5" fill="none" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      <line x1="9" y1="11.5" x2="15.5" y2="11.5" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <line x1="9" y1="15.5" x2="14" y2="15.5" stroke={INK} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** Hand it to somebody: the arrow out of the box. */
export function ComicShare({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 9.5 H5.5 V20.5 H18.5 V9.5 H16" />
        <path d="M12 14.5 V3.5 M8 7 L12 3 L16 7" />
      </g>
    </svg>
  )
}

/** Keep it on this device. */
export function ComicSave({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3.5 V14.5 M7.5 10.5 L12 15 L16.5 10.5" />
        <path d="M4 16.5 V20.5 H20 V16.5" />
      </g>
    </svg>
  )
}

export function ComicPrinter({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 8 V3.5 H17 V8 M7 17 H3.5 V8.5 H20.5 V17 H17" />
        <path d="M7 13.5 H17 V20.5 H7 Z" />
      </g>
    </svg>
  )
}

export function ComicArrowLeft({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M19 12 H5.5 M11 6.5 L5.5 12 L11 17.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ComicArrowRight({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M5 12 H18.5 M13 6.5 L18.5 12 L13 17.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ComicSun({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="4.4" fill="#FFD60A" stroke={INK} strokeWidth="2.2" />
      <path
        d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"
        fill="none"
        stroke={INK}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function ComicApple({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 8c-3-2-7 0-7 5 0 4 3 8 5 8 1 0 1-.6 2-.6s1 .6 2 .6c2 0 5-4 5-8 0-5-4-7-7-5z"
        fill="#D92B2A"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M12 8c0-2 1-4 3-5" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

export function ComicGamepad({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M7 7h10c3 0 5 3 5 7s-2 5-3.6 5c-1.7 0-2.4-3-4-3H9.6c-1.6 0-2.3 3-4 3C4 19 2 18 2 14s2-7 5-7z"
        fill="#00A8E8"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M8 10v4M6 12h4" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="16" cy="12" r="1.5" fill="#FFD60A" stroke={INK} strokeWidth="1.4" />
    </svg>
  )
}

export function ComicSpeaker({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path
        d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
        stroke="currentColor"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function ComicTeam({ className = DEF }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="8" r="3.5" />
        <circle cx="17" cy="9" r="3" />
        <path d="M2 20c0-4 3-6 7-6s7 2 7 6M16 14c3 0 6 1.5 6 5" />
      </g>
    </svg>
  )
}
