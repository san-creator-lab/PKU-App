import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { zoneFor } from '@/lib/gamification'

export interface FuelCellsProps {
  total: number
  limit: number
  /** Optional added fuel for the log preview (rendered with diagonal stripes). */
  previewDelta?: number
  /** Fuel that is kept for a meal laid out for later (blue dots, after the rest). */
  reserved?: number
  /** 'lg' = 64 px tall cells (Basis); 'sm' = 40 px tall cells (preview). */
  size?: 'lg' | 'sm'
  /** Show panel chrome + header (default true for backwards-compatible FuelTank usage). */
  framed?: boolean
}

function fmt(v: number): string {
  return v.toFixed(1).replace('.', ',')
}

/**
 * Segmented fuel meter (`FuelCells`, formerly `FuelTank`) per ONTWERP.md Ch. 5:
 * - `Math.ceil(limit)` discrete cells side-by-side, numbered 1..N in bottom-left.
 * - Solid green fill for already-logged fuel; optional diagonal-striped preview fill
 *   colored by the resulting `zoneFor(total + previewDelta, limit)` zone.
 * - Empty cells in the caution zone (>= 75%) use `zone-warn` (#FFEBC9);
 *   cells in the nearly-full zone (>= 87.5%) use `zone-full` (#FBD3D2).
 */
export function FuelCells({
  total,
  limit,
  previewDelta = 0,
  reserved = 0,
  size = 'lg',
  framed = true,
}: FuelCellsProps) {
  const safeLimit = Math.max(1, limit)
  const blockCount = Math.max(4, Math.min(12, Math.ceil(safeLimit)))
  const nextTotal = total + Math.max(0, previewDelta)
  const nextZone = zoneFor(nextTotal, safeLimit)

  const [stripe, stripeLight] =
    nextZone === 'over' || nextZone === 'red'
      ? ['#D92B2A', '#F1A3A2']
      : nextZone === 'yellow'
        ? ['#FF9F1C', '#FFC873']
        : ['#2ECC71', '#A5EBC2']

  const prev = useRef(total)
  const [popKey, setPopKey] = useState(0)
  useEffect(() => {
    if (total > prev.current + 1e-9) setPopKey((k) => k + 1)
    prev.current = total
  }, [total])

  const niceLimit = Number.isInteger(safeLimit) ? String(safeLimit) : fmt(safeLimit)
  const cellHeight = size === 'sm' ? 'h-10' : 'h-12 sm:h-16'

  const cellsGrid = (
    <div
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${blockCount}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: blockCount }).map((_, idx) => {
        const cellStart = idx
        const cellEnd = idx + 1
        const cellZone = zoneFor(cellStart + 0.01, safeLimit)
        const emptyBg =
          cellZone === 'red' || cellZone === 'over'
            ? '#FBD3D2'
            : cellZone === 'yellow'
              ? '#FFEBC9'
              : '#FFFFFF'

        const baseFrac = Math.max(0, Math.min(1, total - cellStart))
        const nextFrac = Math.max(baseFrac, Math.min(1, nextTotal - cellStart))
        const previewFrac = Math.max(0, nextFrac - baseFrac)
        const keptFrac = Math.max(0, Math.min(1, nextTotal + reserved - cellStart) - nextFrac)

        return (
          <div
            key={cellEnd}
            className={`relative ${cellHeight} overflow-hidden rounded-[6px] border-[3px] border-ink`}
            style={{ backgroundColor: emptyBg }}
          >
            {/* Existing logged fuel (solid green) */}
            {baseFrac > 0 && (
              <motion.div
                className="absolute inset-y-0 left-0 bg-comic-green"
                initial={{ width: 0 }}
                animate={{ width: `${baseFrac * 100}%` }}
                transition={{ type: 'spring', stiffness: 180, damping: 20 }}
              />
            )}

            {/* Preview delta (diagonal stripes in target zone color) */}
            {previewFrac > 0 && (
              <div
                className={`absolute inset-y-0 transition-[width] duration-200 ease-out ${
                  nextFrac < 0.99 ? 'border-r-2 border-ink' : ''
                }`}
                style={{
                  left: `${baseFrac * 100}%`,
                  width: `${previewFrac * 100}%`,
                  backgroundImage: `repeating-linear-gradient(135deg, ${stripe} 0 5px, ${stripeLight} 5px 10px)`,
                }}
              />
            )}

            {/* Kept for later: a laid-out meal that is not eaten yet */}
            {keptFrac > 0 && (
              <div
                className="absolute inset-y-0 bg-comic-blue-soft"
                style={{
                  left: `${nextFrac * 100}%`,
                  width: `${keptFrac * 100}%`,
                  backgroundImage: 'radial-gradient(#0077B6 1.6px, transparent 1.8px)',
                  backgroundSize: '8px 8px',
                }}
              />
            )}

            {/* Cell number bottom-left */}
            <span
              className={`pointer-events-none absolute bottom-0 left-0 rounded-tr-[5px] px-1 pb-0.5 pt-px font-display text-[11px] font-black leading-none ${
                keptFrac > 0 ? 'bg-white text-ink' : 'text-ink/80'
              }`}
              aria-hidden="true"
            >
              {cellEnd}
            </span>
          </div>
        )
      })}
    </div>
  )

  if (!framed) {
    return (
      <div
        role="img"
        aria-label={`${
          previewDelta > 0
            ? `Nu ${fmt(total)} gevuld, met deze keuze ${fmt(nextTotal)} van ${fmt(safeLimit)}`
            : `${fmt(total)} van ${fmt(safeLimit)} brandstof gebruikt vandaag`
        }${reserved > 0 ? `, ${fmt(reserved)} bewaard voor straks` : ''}`}
      >
        {cellsGrid}
      </div>
    )
  }

  return (
    <div
      className="comic-panel relative flex flex-col gap-2.5 px-4 py-3.5 shadow-[5px_5px_0_#141414]"
      role="img"
      aria-label={`${fmt(total)} van ${fmt(safeLimit)} brandstof gebruikt vandaag${
        reserved > 0 ? `, ${fmt(reserved)} bewaard voor straks` : ''
      }`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="comic-heading text-xl text-ink sm:text-2xl">
          Brandstof vandaag
        </span>
        <span className="font-display text-xl font-black tabular-nums text-ink">
          {fmt(total)}{' '}
          <span className="text-sm font-extrabold text-muted">
            van {niceLimit}
          </span>
        </span>
      </div>

      {cellsGrid}

      <AnimatePresence>
        {popKey > 0 && (
          <motion.div
            key={popKey}
            initial={{ scale: 0.4, opacity: 1, y: 0, rotate: -10 }}
            animate={{ scale: 1.15, opacity: 0, y: -26, rotate: 6 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75 }}
            className="pointer-events-none absolute -top-4 right-6 rounded border-2 border-ink bg-comic-yellow px-2 py-0.5 font-display text-xs font-black text-ink shadow-comic-sm"
            aria-hidden="true"
          >
            ZAP!
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Backwards-compatible alias for existing callers (HeroDashboard, etc.). */
export const FuelTank = FuelCells
