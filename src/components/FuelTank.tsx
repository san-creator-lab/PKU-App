import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { zoneFor } from '@/lib/gamification'

interface Props {
  total: number
  limit: number
}

function fmt(v: number): string {
  return v.toFixed(1).replace('.', ',')
}

/**
 * Comic-book segmented block fuel bar ("BRANDSTOF VANDAAG · 5,0 van 8"):
 * Shows discrete square fuel blocks with thick black ink borders so an
 * 8-year-old can count his remaining squares at a glance, with a comic pop
 * whenever new fuel is logged.
 */
export function FuelTank({ total, limit }: Props) {
  const zone = zoneFor(total, limit)
  const blockCount = Math.max(4, Math.min(12, Math.round(limit)))
  const unitPerBlock = limit / blockCount

  const fillColor =
    zone === 'over'
      ? '#94A3B8'
      : zone === 'red'
        ? '#FF6B6B'
        : zone === 'yellow'
          ? '#FF9F1C'
          : '#FFD60A'

  const prev = useRef(total)
  const [popKey, setPopKey] = useState(0)
  useEffect(() => {
    if (total > prev.current + 1e-9) setPopKey((k) => k + 1)
    prev.current = total
  }, [total])

  const niceLimit = Number.isInteger(limit) ? String(limit) : fmt(limit)

  return (
    <section
      className="comic-panel relative flex flex-col gap-2.5 px-4 py-3.5 shadow-[5px_5px_0_#141414]"
      role="img"
      aria-label={`${fmt(total)} van ${fmt(limit)} brandstof gebruikt vandaag`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="comic-heading text-lg text-ink sm:text-xl">
          Brandstof vandaag
        </span>
        <span className="font-display text-xl font-black tabular-nums text-ink">
          {fmt(total)}{' '}
          <span className="text-sm font-extrabold text-stone-500">
            van {niceLimit}
          </span>
        </span>
      </div>

      {/* Discrete square comic blocks */}
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${blockCount}, minmax(0, 1fr))` }}>
        {Array.from({ length: blockCount }).map((_, idx) => {
          const blockStart = idx * unitPerBlock
          const fraction = Math.max(0, Math.min(1, (total - blockStart) / unitPerBlock))
          return (
            <div
              key={idx}
              className="relative aspect-square overflow-hidden rounded-[3px] border-[3px] border-ink bg-white"
            >
              {fraction > 0 && (
                <motion.div
                  className="absolute inset-y-0 left-0"
                  style={{ backgroundColor: fillColor }}
                  initial={{ width: 0 }}
                  animate={{ width: `${fraction * 100}%` }}
                  transition={{ type: 'spring', stiffness: 180, damping: 20 }}
                />
              )}
            </div>
          )
        })}
      </div>

      {/* Comic splash badge on fresh log */}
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
            ZAP! ⚡
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
