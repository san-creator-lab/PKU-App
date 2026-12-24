const INK = '#141414'
const base = {
  stroke: INK,
  strokeWidth: 2.2,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
}

export type PowerId = 'boots' | 'shield' | 'magnet' | 'extraHeart' | 'super'

/** The five hero powers, drawn the same way in the diary and in the games. */
export function PowerIcon({ id, className = 'h-6 w-6 shrink-0' }: { id: PowerId; className?: string }) {
  const art = {
    boots: <><path d="M7 2.5 H14 V12 L20.5 15 V20.5 H7 Z" fill="#D92B2A" {...base} /><path d="M7 16.5 H20" {...base} /><path d="M1.5 8 H4.5 M1.5 12.5 H4.5" {...base} /></>,
    shield: <><path d="M12 2 L20.5 5 V12 C20.5 17 17 20.4 12 22.2 C7 20.4 3.5 17 3.5 12 V5 Z" fill="#00A8E8" {...base} /><polygon points="13,6.5 8.5,13 11.5,13 10.8,17.5 15.5,11 12.4,11" fill="#FFD60A" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" /></>,
    magnet: <><path d="M4 3 H9 V12 C9 13.8 10.2 15 12 15 C13.8 15 15 13.8 15 12 V3 H20 V12 C20 17 16.5 20.5 12 20.5 C7.5 20.5 4 17 4 12 Z" fill="#D92B2A" {...base} /><path d="M4 7.5 H9 M15 7.5 H20" {...base} /></>,
    extraHeart: <><path d="M12 21 C4 14.8 2 11 2 7.6 C2 4.6 4.2 2.8 6.8 2.8 C9.2 2.8 11 4.2 12 6.2 C13 4.2 14.8 2.8 17.2 2.8 C19.8 2.8 22 4.6 22 7.6 C22 11 20 14.8 12 21 Z" fill="#D92B2A" {...base} /><path d="M12 8.5 V15 M8.8 11.7 H15.2" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" /></>,
    super: <><circle cx="12" cy="12" r="10" fill="#FFD60A" {...base} /><polygon points="13.5,4 7,13 11.2,13 10,20 17,11 12.6,11" fill="#D92B2A" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" /></>,
  }[id]
  return <svg viewBox="0 0 24 24" className={className} aria-hidden="true">{art}</svg>
}
