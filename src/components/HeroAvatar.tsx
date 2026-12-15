import { motion } from 'framer-motion'
import { Art } from '@/components/Art'
import type { Gear } from '@/lib/economy'
import type { PowerZone } from '@/lib/gamification'

export type AvatarState = 'charging' | PowerZone

interface Props {
  state: AvatarState
  level: number
  size?: number
  /** Equipped shop cosmetics (suit color, helmet, cape, pet, aura). */
  gear?: Gear['equipped']
}

const PET_EMOJI: Record<string, string> = {
  pet_robo: '🤖',
  pet_draak: '🐉',
  pet_uil: '🦉',
  pet_kat: '🐱',
}

const SUIT_FILTERS: Record<string, string> = {
  suit_classic: '',
  suit_blauw: 'hue-rotate(155deg) saturate(1.1)',
  suit_rood: 'hue-rotate(-22deg) saturate(1.15)',
  suit_groen: 'hue-rotate(78deg) saturate(1.05)',
  suit_zwart: 'saturate(0.35) contrast(1.15)',
  suit_paars: 'hue-rotate(230deg) saturate(1.1)',
  suit_goud: 'brightness(1.06) saturate(1.25)',
}

const INK = '#141414'

/**
 * Interface hero avatar using `public/assets/hero/loek-held.svg` (225×350).
 * All cosmetic layers (helmets, auras, pet) share the exact `10 28 225 350`
 * coordinate space so every shop item aligns cleanly at any size.
 * (The Phaser game keeps `flits-hero` untouched.)
 */
export function HeroAvatar({ state, level, size = 180, gear }: Props) {
  const tired = state === 'over'
  const helmet = gear?.helmet ?? 'helm_klassiek'
  const aura = gear?.aura ?? null
  const pet = gear?.pet ?? null
  const suitFilter = SUIT_FILTERS[gear?.suit ?? 'suit_classic'] ?? ''
  const cosmic = level >= 30

  const height = Math.round(size * 1.15)
  const width = Math.round(height * (225 / 350))

  return (
    <motion.div
      style={{ width: Math.max(width, Math.round(size * 0.85)), height }}
      className="relative flex items-center justify-center select-none"
      animate={tired ? { y: [0, 2, 0] } : { y: [0, -5, 0] }}
      transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
    >
      {/* Back Layer: Equipped Shop Aura */}
      {(aura === 'aura_bliksem' || aura === 'aura_vuur' || aura === 'aura_kristal' || cosmic) && (
        <svg
          viewBox="10 28 225 350"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {aura === 'aura_vuur' && (
            <motion.circle
              cx="124"
              cy="202"
              r="102"
              fill="none"
              stroke="#FF9F1C"
              strokeWidth="6"
              strokeDasharray="18 12"
              animate={{ rotate: 360 }}
              style={{ transformOrigin: '124px 202px' }}
              transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
            />
          )}
          {aura === 'aura_bliksem' && (
            <g>
              {[
                [30, 128, -18],
                [214, 118, 20],
                [34, 272, 14],
              ].map(([x, y, rot], idx) => (
                <motion.path
                  key={idx}
                  d="M0 -16 L-9 2 L-1 2 L-6 17 L10 -2 L1 -2 Z"
                  fill="#FFD60A"
                  stroke={INK}
                  strokeWidth="3"
                  strokeLinejoin="round"
                  transform={`translate(${x}, ${y}) rotate(${rot})`}
                  animate={{ scale: [0.9, 1.15, 0.9] }}
                  transition={{ duration: 1.2, repeat: Infinity, delay: idx * 0.25 }}
                />
              ))}
            </g>
          )}
          {(aura === 'aura_kristal' || cosmic) && (
            <motion.circle
              cx="124"
              cy="202"
              r="106"
              fill="none"
              stroke={cosmic ? '#FFD60A' : '#00A8E8'}
              strokeWidth="5"
              strokeDasharray="12 10"
              animate={{ rotate: -360 }}
              style={{ transformOrigin: '124px 202px' }}
              transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
            />
          )}
        </svg>
      )}

      {/* Middle Layer: Loek-Held SVG (225×350) */}
      <div
        className="relative z-10 flex h-full w-full items-center justify-center"
        style={suitFilter ? { filter: suitFilter } : undefined}
      >
        <Art
          name="loek-held"
          className="h-full w-auto max-w-full drop-shadow-[0_4px_0_rgba(20,20,20,0.22)]"
        />
      </div>

      {/* Top Cosmetic Layer: Aligned to loek-held.svg (viewBox 10 28 225 350) */}
      {helmet !== 'helm_klassiek' && (
        <svg
          viewBox="10 28 225 350"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
          aria-hidden="true"
        >
          {helmet === 'helm_vizier' && (
            <g transform="translate(86, 87)">
              <rect
                x="0"
                y="0"
                width="76"
                height="24"
                rx="10"
                fill="#00A8E8"
                fillOpacity="0.82"
                stroke={INK}
                strokeWidth="3.5"
              />
              <line
                x1="10"
                y1="8"
                x2="32"
                y2="8"
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>
          )}
          {helmet === 'helm_kroon' && (
            <g transform="translate(92, 16) rotate(-4)">
              <polygon
                points="4,28 9,5 22,19 32,2 42,19 55,5 60,28"
                fill="#FFD60A"
                stroke={INK}
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
              <circle cx="32" cy="20" r="4" fill="#D92B2A" stroke={INK} strokeWidth="2" />
            </g>
          )}
          {helmet === 'helm_ruimte' && (
            <circle
              cx="124"
              cy="96"
              r="52"
              fill="#BFE8F9"
              fillOpacity="0.3"
              stroke={INK}
              strokeWidth="4"
            />
          )}
          {helmet === 'helm_ninja' && (
            <g transform="translate(82, 68)">
              <rect
                x="0"
                y="0"
                width="84"
                height="13"
                rx="5"
                fill="#D92B2A"
                stroke={INK}
                strokeWidth="3.2"
              />
              <path
                d="M82 6 L108 0 L102 14 Z"
                fill="#D92B2A"
                stroke={INK}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
            </g>
          )}
        </svg>
      )}

      {/* Floating Pet Sidekick */}
      {pet && PET_EMOJI[pet] && (
        <motion.div
          className="pointer-events-none absolute -right-2 bottom-8 z-20 flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-ink bg-white text-2xl shadow-comic-sm"
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
          aria-hidden="true"
        >
          {PET_EMOJI[pet]}
        </motion.div>
      )}
    </motion.div>
  )
}
