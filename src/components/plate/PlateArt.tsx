import { AnimatePresence, motion } from 'framer-motion'
import { FoodGlyphIcon } from '@/components/FoodIcon'
import { foodGlyph } from '@/lib/foodGlyph'
import type { PlateItem } from '@/lib/plate'

/** Where food lies on the plate, by how many things there are: x, y (percent) and size. */
const SPOTS: Record<number, Array<[number, number, number]>> = {
  1: [[50, 50, 56]],
  2: [[36, 48, 44], [64, 52, 44]],
  3: [[50, 33, 38], [33, 62, 38], [67, 62, 38]],
  4: [[36, 36, 34], [64, 36, 34], [36, 64, 34], [64, 64, 34]],
  5: [[50, 28, 30], [29, 45, 30], [71, 45, 30], [37, 70, 30], [63, 70, 30]],
  6: [[36, 30, 28], [64, 30, 28], [26, 52, 28], [74, 52, 28], [38, 73, 28], [62, 73, 28]],
  7: [[50, 50, 27], [36, 28, 26], [64, 28, 26], [24, 51, 26], [76, 51, 26], [37, 74, 26], [63, 74, 26]],
}
const tilt = (i: number) => [-6, 5, -3, 7, -8, 4, 0][i % 7]

/**
 * The plate as a picture: whatever is chosen drops onto it. Decoration only;
 * the list next to it says the same in words.
 */
export function PlateArt({ items, zap = false, className = '' }: { items: readonly PlateItem[]; zap?: boolean; className?: string }) {
  const shown = items.slice(0, 7)
  const spots = SPOTS[Math.max(1, shown.length)]
  return (
    <div className={`relative aspect-square ${className}`} aria-hidden="true">
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full overflow-visible">
        <circle cx="106" cy="108" r="92" fill="#141414" />
        <circle cx="100" cy="100" r="92" fill="#FFFFFF" stroke="#141414" strokeWidth="6" />
        <circle cx="100" cy="100" r="70" fill="#FFF8DC" stroke="#141414" strokeWidth="3" />
        <path d="M22 74a82 82 0 0 1 34-40" fill="none" stroke="#00A8E8" strokeWidth="7" strokeLinecap="round" />
        <path d="M178 126a82 82 0 0 1-34 40" fill="none" stroke="#00A8E8" strokeWidth="7" strokeLinecap="round" />
        {items.length === 0 && (
          <polygon
            points="108,58 74,106 98,106 90,144 128,92 104,92"
            fill="#FFFFFF"
            stroke="#8A8472"
            strokeWidth="4"
            strokeDasharray="9 7"
            strokeLinejoin="round"
          />
        )}
      </svg>
      <AnimatePresence>
        {shown.map((item, i) => {
          const [x, y, size] = spots[i]
          return (
            <motion.span
              key={item.key}
              className="absolute"
              style={{ width: `${size}%`, height: `${size}%`, marginLeft: `${-size / 2}%`, marginTop: `${-size / 2}%` }}
              initial={{ left: `${x}%`, top: '-30%', scale: 1.5, rotate: -30, opacity: 0 }}
              animate={
                zap
                  ? { left: '50%', top: '-60%', scale: 0.2, rotate: 40, opacity: 0 }
                  : { left: `${x}%`, top: `${y}%`, scale: 1, rotate: tilt(i), opacity: 1 }
              }
              exit={{ scale: 0, opacity: 0 }}
              transition={
                zap ? { duration: 0.32, delay: i * 0.03, ease: 'easeIn' } : { type: 'spring', stiffness: 420, damping: 22 }
              }
            >
              <FoodGlyphIcon glyph={foodGlyph(item.name, item.category, item.emoji)} className="h-full w-full" />
            </motion.span>
          )
        })}
      </AnimatePresence>
      {items.length > 7 && (
        <span className="absolute bottom-0 right-0 rounded-[6px] border-2 border-ink bg-comic-yellow px-1.5 text-xs font-black leading-5">
          +{items.length - 7}
        </span>
      )}
    </div>
  )
}
