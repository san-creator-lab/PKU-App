import type { MissionKind } from '../sim/missions'

const INK = '#141414'
interface P {
  className?: string
}
const D = 'h-6 w-6 shrink-0'
const base = { stroke: INK, strokeWidth: 2.2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

export function BoltMark({ on, className = 'h-6 w-6' }: { on: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon points="14.5,1 3.5,13.2 10.8,13.2 8.6,23 20.5,9.8 13,9.8" fill={on ? '#FFD60A' : '#FFFFFF'} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" opacity={on ? 1 : 0.55} />
    </svg>
  )
}

export function Heart({ full, className = 'h-8 w-8' }: { full: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 21 C4 14.8 2 11 2 7.6 C2 4.6 4.2 2.8 6.8 2.8 C9.2 2.8 11 4.2 12 6.2 C13 4.2 14.8 2.8 17.2 2.8 C19.8 2.8 22 4.6 22 7.6 C22 11 20 14.8 12 21 Z" fill={full ? '#D92B2A' : '#FFFFFF'} opacity={full ? 1 : 0.6} {...base} />
      {full && <path d="M6 8 C6 6.4 6.8 5.8 7.8 5.6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />}
    </svg>
  )
}

export function PauseIcon({ className = D }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="5" y="4" width="5" height="16" rx="1" fill={INK} />
      <rect x="14" y="4" width="5" height="16" rx="1" fill={INK} />
    </svg>
  )
}

export function PlayIcon({ className = D }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon points="6,3 21,12 6,21" fill="currentColor" {...base} />
    </svg>
  )
}

export function MapIcon({ className = D }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M2.5 5.5 L9 3 L15 5.5 L21.5 3 V18.5 L15 21 L9 18.5 L2.5 21 Z" fill="#fff" {...base} />
      <path d="M9 3 V18.5 M15 5.5 V21" fill="none" {...base} />
      <circle cx="18" cy="10" r="1.8" fill="#D92B2A" stroke={INK} strokeWidth="1.4" />
    </svg>
  )
}

export function CloudIcon({ className = D }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M6 18.5 C3.4 18.5 1.8 16.8 1.8 14.8 C1.8 12.7 3.4 11.2 5.3 11.1 C5.6 7.8 8.2 5.5 11.4 5.5 C14.4 5.5 16.7 7.4 17.4 10.2 C20 10.2 22.2 12 22.2 14.5 C22.2 16.8 20.4 18.5 18 18.5 Z" fill="#fff" {...base} />
    </svg>
  )
}

export function CalendarIcon({ className = D }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" fill="#fff" {...base} />
      <path d="M3 10 H21" {...base} />
      <path d="M8 2.5 V6.5 M16 2.5 V6.5" {...base} />
      <polygon points="13,11 8.5,16 11.5,16 10.8,19.5 15.5,14.2 12.4,14.2" fill="#D92B2A" />
    </svg>
  )
}

export function VersusIcon({ className = D }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="7.5" cy="8" r="3.6" fill="#D92B2A" {...base} />
      <circle cx="16.5" cy="8" r="3.6" fill="#00A8E8" {...base} />
      <path d="M1.8 20 C1.8 15.8 4 13.8 7.5 13.8 C10 13.8 11.5 15 12 16.6 C12.5 15 14 13.8 16.5 13.8 C20 13.8 22.2 15.8 22.2 20 Z" fill="#fff" {...base} />
    </svg>
  )
}

export function CameraIcon({ className = D }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M2.5 7.5 H7 L8.8 4.5 H15.2 L17 7.5 H21.5 V19.5 H2.5 Z" fill="#fff" {...base} />
      <circle cx="12" cy="13" r="4" fill="#00A8E8" {...base} />
    </svg>
  )
}

export function GearIcon({ className = D }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4 7 H20 M4 12 H20 M4 17 H20" {...base} />
      <circle cx="9" cy="7" r="2.6" fill="#FFD60A" {...base} />
      <circle cx="15.5" cy="12" r="2.6" fill="#FFD60A" {...base} />
      <circle cx="8" cy="17" r="2.6" fill="#FFD60A" {...base} />
    </svg>
  )
}

export function ReplayIcon({ className = D }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4.5 12 A7.5 7.5 0 1 1 7 17.6" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <polygon points="1,9.5 8,9.5 4.5,15" fill={INK} />
    </svg>
  )
}

export function FilmIcon({ className = D }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="1.5" fill="#fff" {...base} />
      <path d="M6 5 V19 M18 5 V19" {...base} />
      <polygon points="10,9 15,12 10,15" fill="#D92B2A" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  )
}

/** One symbol per mission kind. */
export function KindIcon({ kind, className = D }: { kind: MissionKind; className?: string }) {
  const art = {
    race: <><circle cx="12" cy="12" r="8" fill="none" stroke={INK} strokeWidth="6.4" /><circle cx="12" cy="12" r="8" fill="none" stroke="#FFD60A" strokeWidth="2.8" /></>,
    stroom: <><path d="M2 17 C7 17 7 7 12 7 C17 7 17 15 22 15" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="1 4" strokeLinecap="round" /><polygon points="13,2.5 7,11 11,11 10,18 17,9.4 12.8,9.4" fill="#FFD60A" {...base} /></>,
    lampen: <><path d="M8 15.5 C6 14 5 12 5 9.8 C5 6 8 3 12 3 C16 3 19 6 19 9.8 C19 12 18 14 16 15.5 V18 H8 Z" fill="#FFD60A" {...base} /><path d="M9 21.5 H15" {...base} /></>,
    redding: <><circle cx="12" cy="12" r="9" fill="#fff" {...base} /><circle cx="12" cy="12" r="4" fill="#BFE8F9" {...base} /><path d="M5.6 5.6 L9.2 9.2 M18.4 5.6 L14.8 9.2 M5.6 18.4 L9.2 14.8 M18.4 18.4 L14.8 14.8" stroke="#D92B2A" strokeWidth="4" /></>,
    foto: <><path d="M2.5 7.5 H7 L8.8 4.5 H15.2 L17 7.5 H21.5 V19.5 H2.5 Z" fill="#fff" {...base} /><circle cx="12" cy="13" r="4" fill="#00A8E8" {...base} /></>,
    jacht: <><path d="M3 9 H21 V14 C21 17 17.5 18.5 12 15.8 C6.5 18.5 3 17 3 14 Z" fill="#8B5CF6" {...base} /><circle cx="8" cy="12.4" r="1.7" fill="#fff" /><circle cx="16" cy="12.4" r="1.7" fill="#fff" /></>,
    zwerm: <><rect x="4.5" y="7.5" width="15" height="12" rx="3" fill="#8B5CF6" {...base} /><path d="M12 7.5 V3.5" {...base} /><circle cx="12" cy="3.4" r="1.7" fill="#D92B2A" {...base} strokeWidth={1.6} /><circle cx="9" cy="13" r="1.9" fill="#FFD60A" /><circle cx="15" cy="13" r="1.9" fill="#FFD60A" /></>,
    baas: <><path d="M3 20 V11 L6 4 L10 8.5 H14 L18 4 L21 11 V20 Z" fill="#8B5CF6" {...base} /><path d="M6.5 12 L10.5 14 M17.5 12 L13.5 14" stroke="#FFD60A" strokeWidth="2.6" strokeLinecap="round" /><path d="M8 17.5 H16" {...base} /></>,
  }[kind]
  return <svg viewBox="0 0 24 24" className={className} aria-hidden="true">{art}</svg>
}

export function PowerIcon({ id, className = D }: { id: 'boots' | 'shield' | 'magnet' | 'extraHeart' | 'super'; className?: string }) {
  const art = {
    boots: <><path d="M7 2.5 H14 V12 L20.5 15 V20.5 H7 Z" fill="#D92B2A" {...base} /><path d="M7 16.5 H20" {...base} /><path d="M1.5 8 H4.5 M1.5 12.5 H4.5" {...base} /></>,
    shield: <><path d="M12 2 L20.5 5 V12 C20.5 17 17 20.4 12 22.2 C7 20.4 3.5 17 3.5 12 V5 Z" fill="#00A8E8" {...base} /><polygon points="13,6.5 8.5,13 11.5,13 10.8,17.5 15.5,11 12.4,11" fill="#FFD60A" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" /></>,
    magnet: <><path d="M4 3 H9 V12 C9 13.8 10.2 15 12 15 C13.8 15 15 13.8 15 12 V3 H20 V12 C20 17 16.5 20.5 12 20.5 C7.5 20.5 4 17 4 12 Z" fill="#D92B2A" {...base} /><path d="M4 7.5 H9 M15 7.5 H20" {...base} /></>,
    extraHeart: <><path d="M12 21 C4 14.8 2 11 2 7.6 C2 4.6 4.2 2.8 6.8 2.8 C9.2 2.8 11 4.2 12 6.2 C13 4.2 14.8 2.8 17.2 2.8 C19.8 2.8 22 4.6 22 7.6 C22 11 20 14.8 12 21 Z" fill="#D92B2A" {...base} /><path d="M12 8.5 V15 M8.8 11.7 H15.2" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" /></>,
    super: <><circle cx="12" cy="12" r="10" fill="#FFD60A" {...base} /><polygon points="13.5,4 7,13 11.2,13 10,20 17,11 12.6,11" fill="#D92B2A" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" /></>,
  }[id]
  return <svg viewBox="0 0 24 24" className={className} aria-hidden="true">{art}</svg>
}
