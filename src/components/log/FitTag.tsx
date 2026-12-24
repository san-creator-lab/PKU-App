/** "Past" when one portion still fits today, otherwise a neutral nudge. Never red. */
export function FitTag({ fits, chosen = false, className = '' }: { fits: boolean; chosen?: boolean; className?: string }) {
  if (chosen) {
    return (
      <span className={`shrink-0 rounded-[6px] border-2 border-ink bg-ink px-2 py-0.5 text-xs font-black leading-4 text-white ${className}`}>
        Gekozen
      </span>
    )
  }
  return (
    <span
      className={`shrink-0 whitespace-nowrap rounded-[6px] border-2 border-ink px-2 py-0.5 text-center text-xs font-black leading-4 text-ink ${
        fits ? 'min-w-[52px] bg-comic-green' : 'bg-white'
      } ${className}`}
    >
      {fits ? 'Past' : 'Samen kijken'}
    </span>
  )
}
