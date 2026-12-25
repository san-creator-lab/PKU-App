import { ComicCheck } from '@/components/ComicIcons'

export interface StampProps {
  done: boolean
  /** Diameter in px (ONTWERP.md: 40–56 px). */
  size?: 40 | 48 | 56
  label?: string
  highlight?: boolean
  className?: string
}

const SIZE_MAP: Record<NonNullable<StampProps['size']>, string> = {
  40: 'h-10 w-10',
  48: 'h-12 w-12',
  56: 'h-14 w-14',
}

export function Stamp({
  done,
  size = 48,
  label,
  highlight = false,
  className = '',
}: StampProps) {
  return (
    <div className={`inline-flex flex-col items-center gap-1 ${className}`}>
      <span
        className={`flex items-center justify-center rounded-full border-[3px] transition ${SIZE_MAP[size]} ${
          done
            ? '-rotate-6 border-ink bg-comic-green text-ink shadow-[2px_2px_0_#141414]'
            : 'border-dashed border-ink/55 bg-white text-muted'
        } ${highlight ? 'ring-4 ring-comic-yellow' : ''}`}
        aria-hidden="true"
      >
        {done && <ComicCheck className="h-5 w-5" />}
      </span>
      {label && (
        <span className="font-display text-[11px] font-black leading-none text-ink">
          {label}
        </span>
      )}
    </div>
  )
}
