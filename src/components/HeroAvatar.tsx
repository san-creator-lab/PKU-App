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
 * Unified comic-book hero ("Flits" — Variant A with long blonde hair) used
 * identically on the Home Dashboard, Hero Hub, and inside the Stripgame,
 * with equipped shop cosmetics rendered as crisp layered overlays.
 */
export function HeroAvatar({ state, level, size = 180, gear }: Props) {
  const tired = state === 'over'
  const helmet = gear?.helmet ?? 'helm_klassiek'
  const aura = gear?.aura ?? null
  const pet = gear?.pet ?? null
  const suitFilter = SUIT_FILTERS[gear?.suit ?? 'suit_classic'] ?? ''
  const cosmic = level >= 30

  return (
    <motion.div
      style={{ width: size, height: size * 1.15 }}
      className="relative flex items-center justify-center select-none"
      animate={tired ? { y: [0, 2, 0] } : { y: [0, -5, 0] }}
      transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
    >
      {/* Back Layer: Equipped Shop Aura */}
      {(aura === 'aura_bliksem' || aura === 'aura_vuur' || aura === 'aura_kristal' || cosmic) && (
        <svg
          viewBox="0 0 220 250"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {aura === 'aura_vuur' && (
            <motion.circle
              cx="110"
              cy="130"
              r="86"
              fill="none"
              stroke="#FF6B35"
              strokeWidth="5"
              strokeDasharray="16 12"
              animate={{ rotate: 360 }}
              style={{ transformOrigin: '110px 130px' }}
              transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
            />
          )}
          {aura === 'aura_bliksem' && (
            <g>
              {[
                [26, 86, -18],
                [192, 74, 20],
                [30, 184, 14],
              ].map(([x, y, rot], idx) => (
                <motion.path
                  key={idx}
                  d="M0 -14 L-8 2 L-1 2 L-5 15 L9 -2 L1 -2 Z"
                  fill="#FFD60A"
                  stroke={INK}
                  strokeWidth="2.5"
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
              cx="110"
              cy="130"
              r="90"
              fill="none"
              stroke={cosmic ? '#FFD60A' : '#00A8E8'}
              strokeWidth="4"
              strokeDasharray="10 10"
              animate={{ rotate: -360 }}
              style={{ transformOrigin: '110px 130px' }}
              transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
            />
          )}
        </svg>
      )}

      {/* Middle Layer: Official Blonde-Haired Flits Sprite */}
      <div
        className="relative z-10 flex h-full w-full items-center justify-center"
        style={suitFilter ? { filter: suitFilter } : undefined}
      >
        <Art
          name="flits-hero"
          className="h-full w-auto max-w-full drop-shadow-[0_4px_0_rgba(20,20,20,0.22)]"
        />
      </div>

      {/* Top Cosmetic Layer: Equipped Visor / Crown / Space Helmet / Ninja Band */}
      {helmet !== 'helm_klassiek' && (
        <svg
          viewBox="0 0 220 250"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
          aria-hidden="true"
        >
          {helmet === 'helm_vizier' && (
            <g transform="translate(89, 39)">
              <rect
                x="0"
                y="0"
                width="48"
                height="14"
                rx="6"
                fill="#00D4FF"
                fillOpacity="0.82"
                stroke={INK}
                strokeWidth="2.8"
              />
              <line x1="7" y1="5" x2="21" y2="5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
            </g>
          )}
          {helmet === 'helm_kroon' && (
            <g transform="translate(86, 12) rotate(-4)">
              <polygon
                points="4,24 8,4 20,16 30,2 40,16 52,4 56,24"
                fill="#FFD60A"
                stroke={INK}
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <circle cx="30" cy="17" r="3.5" fill="#E62E2D" stroke={INK} strokeWidth="1.5" />
            </g>
          )}
          {helmet === 'helm_ruimte' && (
            <circle
              cx="114"
              cy="64"
              r="38"
              fill="#BAE6FD"
              fillOpacity="0.28"
              stroke={INK}
              strokeWidth="3.2"
            />
          )}
          {helmet === 'helm_ninja' && (
            <g transform="translate(82, 42)">
              <rect x="0" y="0" width="64" height="10" rx="4" fill="#E62E2D" stroke={INK} strokeWidth="2.6" />
              <path d="M62 5 L82 0 L77 10 Z" fill="#E62E2D" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
            </g>
          )}
        </svg>
      )}

      {/* Floating Pet Sidekick */}
      {pet && PET_EMOJI[pet] && (
        <motion.div
          className="pointer-events-none absolute -right-1 bottom-8 z-20 flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-ink bg-white text-2xl shadow-comic-sm"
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
