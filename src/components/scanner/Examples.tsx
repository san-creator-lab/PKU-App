/** Drawn label: shows which line to look for, without any reading. */
export function ExampleLabel({ className = 'h-full max-h-[250px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 236" className={className} aria-hidden="true">
      <g transform="rotate(-3 100 118)" stroke="#141414" strokeWidth="4" strokeLinejoin="round">
        <rect x="16" y="12" width="168" height="212" rx="5" fill="#FFFDF4" />
        <rect x="30" y="28" width="92" height="12" rx="3" fill="#141414" stroke="none" />
        <path d="M30 54h140" />
        {[72, 98, 124, 186].map((y) => (
          <g key={y} stroke="none" fill="#8A8472">
            <rect x="30" y={y - 5} width={y === 98 ? 48 : 64} height="9" rx="3" />
            <rect x="144" y={y - 5} width="26" height="9" rx="3" />
          </g>
        ))}
        <rect x="24" y="140" width="152" height="30" rx="4" fill="#FFD60A" />
        <rect x="32" y="150" width="58" height="10" rx="3" fill="#141414" stroke="none" />
        <rect x="140" y="150" width="28" height="10" rx="3" fill="#141414" stroke="none" />
      </g>
    </svg>
  )
}

const BARS = [3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 1, 4, 1, 1, 2, 3, 1, 1, 2, 1, 3, 1, 1, 2, 1, 2, 1, 3, 2, 1, 1, 2, 3]

/** Drawn barcode sticker with the digits below it. */
export function ExampleBarcode({ code }: { code?: string | null }) {
  const bars: Array<{ x: number; w: number }> = []
  let x = 24
  BARS.forEach((w, i) => {
    if (i % 2 === 0) bars.push({ x, w: w * 3 })
    x += w * 3
  })
  return (
    <svg viewBox="0 0 216 132" className="h-full max-h-[150px] w-auto max-w-full" aria-hidden="true">
      <g transform="rotate(-2 108 66)">
        <rect x="6" y="6" width="204" height="118" rx="6" fill="#FFFDF4" stroke="#141414" strokeWidth="4" />
        {bars.map((b) => (
          <rect key={b.x} x={b.x} y="22" width={b.w} height="68" fill="#141414" />
        ))}
        <text x="108" y="112" textAnchor="middle" fontSize="17" fontWeight="800" letterSpacing="2" fill="#141414">
          {code ?? '8 710000 000000'}
        </text>
      </g>
    </svg>
  )
}
