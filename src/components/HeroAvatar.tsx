import { motion } from 'framer-motion'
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

const SUITS: Record<string, { main: string; bolt: string; cowl: string }> = {
  suit_classic: { main: '#FFD60A', bolt: '#E62E2D', cowl: '#1D243B' },
  suit_blauw: { main: '#00A8E8', bolt: '#FFD60A', cowl: '#14213D' },
  suit_rood: { main: '#E62E2D', bolt: '#FFD60A', cowl: '#1D243B' },
  suit_groen: { main: '#2ECC71', bolt: '#FFD60A', cowl: '#143625' },
  suit_zwart: { main: '#334155', bolt: '#00D4FF', cowl: '#0F172A' },
  suit_paars: { main: '#8B5CF6', bolt: '#FFD60A', cowl: '#2E1065' },
  suit_goud: { main: '#F59E0B', bolt: '#FFFFFF', cowl: '#1D243B' },
}

const CAPES: Record<string, string> = {
  cape_geel: '#E62E2D',
  cape_rood: '#E62E2D',
  cape_sterren: '#3B4C9B',
  cape_plasma: '#EC4899',
}

const INK = '#141414'

/**
 * Dynamic comic-book ("stripheld") SVG hero with thick ink outlines, raised
 * power fist, flowing jagged cape, masked comic eyes, and full support for
 * unlocked levels and shop cosmetics.
 */
export function HeroAvatar({ state, level, size = 180, gear }: Props) {
  const equippedCape = gear?.cape ?? null
  const hasCape = level >= 1 || equippedCape !== null
  const hasShieldGear = level >= 15
  const hasArmor = level >= 20
  const cosmic = level >= 30

  const tired = state === 'over'
  const alert = state === 'yellow' || state === 'red'
  const showShield = hasShieldGear || alert

  const suitCfg = SUITS[gear?.suit ?? 'suit_classic'] ?? SUITS.suit_classic
  const capeColor = equippedCape ? (CAPES[equippedCape] ?? '#E62E2D') : '#E62E2D'
  const helmet = gear?.helmet ?? 'helm_klassiek'
  const aura = gear?.aura ?? null
  const pet = gear?.pet ?? null

  return (
    <motion.div
      style={{ width: size, height: size * 1.12 }}
      className="relative select-none"
      animate={
        tired
          ? { y: [0, 2, 0] }
          : { y: [0, -5, 0] }
      }
      transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
    >
      <svg
        viewBox="0 0 220 246"
        width={size}
        height={size * 1.12}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="plasmaCapeComic" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#00A8E8" />
            <stop offset="50%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>

        {/* Shop Auras (comic ink style) */}
        {aura === 'aura_bliksem' && (
          <g>
            {[
              [28, 76, -18],
              [188, 66, 20],
              [34, 174, 14],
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
        {aura === 'aura_vuur' && (
          <motion.circle
            cx="106"
            cy="128"
            r="86"
            fill="none"
            stroke="#FF6B35"
            strokeWidth="5"
            strokeDasharray="16 12"
            animate={{ rotate: 360 }}
            style={{ transformOrigin: '106px 128px' }}
            transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
          />
        )}
        {aura === 'aura_kristal' && (
          <g>
            {[0, 120, 240].map((deg) => (
              <motion.polygon
                key={deg}
                points="0,-10 8,0 0,10 -8,0"
                fill="#38BDF8"
                stroke={INK}
                strokeWidth="2.5"
                transform={`translate(${106 + 86 * Math.cos((deg * Math.PI) / 180)}, ${
                  126 + 86 * Math.sin((deg * Math.PI) / 180)
                })`}
                animate={{ scale: [0.85, 1.15, 0.85] }}
                transition={{ duration: 1.6, repeat: Infinity, delay: deg / 250 }}
              />
            ))}
          </g>
        )}

        {/* Flowing jagged comic cape (sweeps dynamically to the right!) */}
        {hasCape && (
          <motion.path
            d={
              tired
                ? 'M116 112 Q152 128 164 176 L138 172 L124 184 L106 138 Z'
                : 'M116 112 Q166 96 194 64 Q182 104 158 118 Q182 118 202 102 Q178 140 128 142 Z'
            }
            fill={equippedCape === 'cape_plasma' ? 'url(#plasmaCapeComic)' : capeColor}
            stroke={INK}
            strokeWidth="5"
            strokeLinejoin="round"
            style={{ transformOrigin: '120px 116px' }}
            animate={tired ? { rotate: 0 } : { rotate: [0, -3.5, 0, 2.5, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}
        {hasCape && equippedCape === 'cape_sterren' && !tired && (
          <g fill="#FFD60A" stroke={INK} strokeWidth="1.5">
            <circle cx="156" cy="108" r="4" />
            <circle cx="174" cy="92" r="3.5" />
          </g>
        )}

        {/* Comic action triangle near head when energized */}
        {!tired && (
          <motion.polygon
            points="148,54 170,38 158,66"
            fill="#E62E2D"
            stroke={INK}
            strokeWidth="4"
            strokeLinejoin="round"
            animate={{ scale: [1, 1.12, 1], rotate: [0, 4, 0] }}
            style={{ transformOrigin: '158px 52px' }}
            transition={{ duration: 1.6, repeat: Infinity }}
          />
        )}

        {/* Wide heroic legs */}
        <polygon
          points="80,178 100,178 90,218 68,218"
          fill={suitCfg.cowl}
          stroke={INK}
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <polygon
          points="106,178 126,178 138,218 116,218"
          fill={suitCfg.cowl}
          stroke={INK}
          strokeWidth="5"
          strokeLinejoin="round"
        />

        {/* Red comic boots */}
        <path
          d="M60 226 Q60 212 88 214 L92 228 L58 228 Z"
          fill="#E62E2D"
          stroke={INK}
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M114 214 Q142 210 148 224 L116 228 Z"
          fill="#E62E2D"
          stroke={INK}
          strokeWidth="5"
          strokeLinejoin="round"
        />

        {/* Raised Left Arm (heroic skyward punch!) */}
        {tired ? (
          <g>
            <path
              d="M78 122 Q56 140 60 166"
              fill="none"
              stroke={suitCfg.main}
              strokeWidth="16"
              strokeLinecap="round"
            />
            <path
              d="M78 122 Q56 140 60 166"
              fill="none"
              stroke={INK}
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="60" cy="168" r="11" fill={suitCfg.cowl} stroke={INK} strokeWidth="5" />
          </g>
        ) : (
          <g>
            {/* Outer ink stroke + inner suit fill for crisp comic sleeve */}
            <path
              d="M80 124 Q60 92 54 54"
              fill="none"
              stroke={INK}
              strokeWidth="22"
              strokeLinecap="round"
            />
            <path
              d="M80 124 Q60 92 54 54"
              fill="none"
              stroke={suitCfg.main}
              strokeWidth="12"
              strokeLinecap="round"
            />
            {/* Raised power fist */}
            <circle cx="52" cy="46" r="13" fill={suitCfg.cowl} stroke={INK} strokeWidth="5" />
          </g>
        )}

        {/* Right Arm (curved hand on hip!) */}
        <path
          d="M124 122 Q154 142 132 166"
          fill="none"
          stroke={INK}
          strokeWidth="22"
          strokeLinecap="round"
        />
        <path
          d="M124 122 Q154 142 132 166"
          fill="none"
          stroke={suitCfg.main}
          strokeWidth="12"
          strokeLinecap="round"
        />

        {/* Heroic Torso */}
        <path
          d="M74 114 Q103 106 132 114 L126 178 L80 178 Z"
          fill={suitCfg.main}
          stroke={INK}
          strokeWidth="5"
          strokeLinejoin="round"
        />

        {/* Utility Belt */}
        <rect
          x="79"
          y="168"
          width="48"
          height="12"
          rx="2"
          fill={INK}
        />
        {hasArmor && (
          <rect
            x="96"
            y="167"
            width="14"
            height="14"
            rx="2"
            fill="#FFD60A"
            stroke={INK}
            strokeWidth="3"
          />
        )}

        {/* Chest Lightning Bolt + Hip Fist */}
        <polygon
          points="108,120 90,145 103,145 96,166 118,138 105,138"
          fill={suitCfg.bolt}
          stroke={INK}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <circle cx="122" cy="154" r="12" fill={suitCfg.cowl} stroke={INK} strokeWidth="5" />

        {/* Optional Power Shield */}
        {showShield && (
          <g>
            <circle
              cx="62"
              cy="148"
              r="20"
              fill="#00A8E8"
              stroke={INK}
              strokeWidth="4.5"
            />
            <circle
              cx="62"
              cy="148"
              r="10"
              fill="#FFD60A"
              stroke={INK}
              strokeWidth="3.5"
            />
          </g>
        )}

        {/* Head / Masked Comic Cowl */}
        <circle
          cx="104"
          cy="74"
          r="38"
          fill={suitCfg.cowl}
          stroke={INK}
          strokeWidth="5"
        />

        {/* Angled Peach Face Cutout */}
        <polygon
          points="80,62 138,68 136,94 80,86"
          fill="#FFD5B5"
          stroke={INK}
          strokeWidth="4.5"
          strokeLinejoin="round"
        />

        {/* Bold ComicMasked Eyes & Eyebrows */}
        {tired ? (
          <g stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none">
            <path d="M88 76 Q95 81 102 76" />
            <path d="M114 78 Q121 83 128 78" />
          </g>
        ) : (
          <g>
            {/* Left comic eye */}
            <polygon
              points="86,70 105,75 104,84 86,81"
              fill="#FFFFFF"
              stroke={INK}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Right comic eye */}
            <polygon
              points="112,75 131,72 130,83 112,84"
              fill="#FFFFFF"
              stroke={INK}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Determined eyebrow accent */}
            <line
              x1="86"
              y1="67"
              x2="106"
              y2="72"
              stroke={INK}
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Shop Helmets */}
        {helmet === 'helm_vizier' && (
          <polygon
            points="78,66 140,70 138,85 78,82"
            fill="#00D4FF"
            fillOpacity="0.82"
            stroke={INK}
            strokeWidth="4"
            strokeLinejoin="round"
          />
        )}
        {helmet === 'helm_ninja' && (
          <g>
            <path
              d="M67 60 Q104 52 141 62 L140 72 Q104 64 67 70 Z"
              fill="#E62E2D"
              stroke={INK}
              strokeWidth="4"
              strokeLinejoin="round"
            />
          </g>
        )}
        {helmet === 'helm_ruimte' && (
          <circle
            cx="104"
            cy="74"
            r="45"
            fill="#7DE9FF"
            fillOpacity="0.22"
            stroke={INK}
            strokeWidth="4"
          />
        )}
        {helmet === 'helm_kroon' && (
          <polygon
            points="76,44 82,20 96,34 106,16 116,34 130,20 134,44"
            fill="#FFD60A"
            stroke={INK}
            strokeWidth="4"
            strokeLinejoin="round"
          />
        )}

        {cosmic && (
          <circle cx="104" cy="44" r="5" fill="#FFD60A" stroke={INK} strokeWidth="2.5" />
        )}

        {/* Companion Pets (comic ink outlines) */}
        {pet === 'pet_robo' && (
          <motion.g
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <rect
              x="156"
              y="168"
              width="34"
              height="26"
              rx="6"
              fill="#94A3B8"
              stroke={INK}
              strokeWidth="4"
            />
            <rect
              x="163"
              y="175"
              width="20"
              height="7"
              rx="2"
              fill="#00D4FF"
              stroke={INK}
              strokeWidth="2.5"
            />
          </motion.g>
        )}
        {pet === 'pet_draak' && (
          <motion.g
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 1.8, repeat: Infinity }}
          >
            <circle
              cx="174"
              cy="178"
              r="16"
              fill="#2ECC71"
              stroke={INK}
              strokeWidth="4"
            />
            <circle cx="179" cy="174" r="3" fill={INK} />
          </motion.g>
        )}
        {pet === 'pet_uil' && (
          <motion.g
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 2.3, repeat: Infinity }}
          >
            <ellipse
              cx="174"
              cy="178"
              rx="15"
              ry="18"
              fill="#B45309"
              stroke={INK}
              strokeWidth="4"
            />
            <circle cx="169" cy="174" r="5" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" />
            <circle cx="179" cy="174" r="5" fill="#FFFFFF" stroke={INK} strokeWidth="2.5" />
          </motion.g>
        )}
        {pet === 'pet_kat' && (
          <motion.g
            animate={{ y: [0, -7, 0] }}
            transition={{ duration: 1.7, repeat: Infinity }}
          >
            <circle
              cx="174"
              cy="178"
              r="15"
              fill="#FB923C"
              stroke={INK}
              strokeWidth="4"
            />
            <polygon
              points="162,168 165,156 172,165"
              fill="#FB923C"
              stroke={INK}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <polygon
              points="176,165 183,156 186,168"
              fill="#FB923C"
              stroke={INK}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <circle cx="170" cy="177" r="2.5" fill={INK} />
            <circle cx="178" cy="177" r="2.5" fill={INK} />
          </motion.g>
        )}
      </svg>
    </motion.div>
  )
}
