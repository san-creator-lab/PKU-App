import { A4, type Page } from '@/lib/export/pdf'

/** One page of the report, drawn from the same marks as the PDF itself. */
export function PagePreview({ page, className = '' }: { page: Page; className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${A4.width} ${A4.height}`}
      className={`block bg-white ${className}`}
      fontFamily="Helvetica, Arial, 'Liberation Sans', sans-serif"
      aria-hidden="true"
    >
      {page.map((m, i) => {
        if (m.kind === 'text') {
          return (
            <text key={i} x={m.x} y={m.y} fontSize={m.size} fontWeight={m.bold ? 700 : 400} fill={m.color}>
              {m.text}
            </text>
          )
        }
        if (m.kind === 'box') return <rect key={i} x={m.x} y={m.y} width={m.w} height={m.h} fill={m.color} stroke={m.line} />
        if (m.kind === 'line') {
          return (
            <line key={i} x1={m.x1} y1={m.y1} x2={m.x2} y2={m.y2} stroke={m.color} strokeWidth={m.width} strokeDasharray={m.dash ? '4 3' : undefined} />
          )
        }
        return <polygon key={i} points={m.points.map((p) => p.join(',')).join(' ')} fill={m.color} stroke={m.line} strokeWidth="1.2" strokeLinejoin="round" />
      })}
    </svg>
  )
}
