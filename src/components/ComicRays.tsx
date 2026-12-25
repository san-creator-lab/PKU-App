/** Light rays behind a hero moment; fills the nearest positioned parent. */
export function ComicRays({
  cx = 50,
  cy = 45,
  spin = false,
  className = 'text-night-ray',
}: {
  cx?: number
  cy?: number
  spin?: boolean
  className?: string
}) {
  const rays = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2
    const w = 0.105
    const p = (t: number) => `${(Math.cos(t) * 160).toFixed(1)},${(Math.sin(t) * 160).toFixed(1)}`
    return `0,0 ${p(a - w)} ${p(a + w)}`
  })
  return (
    <span className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      <svg
        viewBox="-100 -100 200 200"
        className="absolute aspect-square w-[max(220vw,220vh)] max-w-none -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${cx}%`, top: `${cy}%` }}
      >
        <g fill="currentColor" className={spin ? 'hf-spin-slow' : undefined}>
          {rays.map((points) => (
            <polygon key={points} points={points} />
          ))}
        </g>
      </svg>
    </span>
  )
}
