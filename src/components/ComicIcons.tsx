/**
 * High-contrast comic-book SVG icons with thick ink outlines (#141414).
 * Always safe on yellow (#FFD60A), white, paper (#FFF8DC), and dark surfaces —
 * avoids low-contrast yellow-emoji-on-yellow-background violations.
 */
export function ComicBolt({ className = 'inline-block h-4 w-4 shrink-0' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
    >
      <polygon
        points="14,1 4,13 11,13 9,23 20,10 13,10"
        fill="#E62E2D"
        stroke="#141414"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ComicStar({ className = 'inline-block h-4 w-4 shrink-0' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
    >
      <polygon
        points="12,2 15.1,8.3 22,9.3 17,14.1 18.2,21 12,17.7 5.8,21 7,14.1 2,9.3 8.9,8.3"
        fill="#FFD60A"
        stroke="#141414"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  )
}
