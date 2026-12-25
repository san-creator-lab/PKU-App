import { useId } from 'react'
import { EYE_PATH, EYES, FACE_COLORS as C, FACE_PATHS as F } from '@/lib/heroFace'
import { capeLook, suitLook } from '@/lib/heroLook'

const K = '#141414'
const CAPE =
  'M94 152 C62 172 34 232 24 312 L42 300 L54 328 L74 304 L92 332 L110 306 L124 334 L140 306 L158 332 L176 304 L196 328 L208 298 L226 314 C220 236 190 172 156 152 Z'

/** Short cape every hero starts with; it grows into the long one at level 5. */
const STARTER_CAPE =
  'M94 152 C74 164 58 190 50 226 L66 218 L74 238 L92 222 L106 240 L124 224 L142 240 L156 222 L174 238 L184 218 L200 226 C192 190 176 164 156 152 Z'

export interface HeroFigureProps {
  /** Level upgrades from `AVATAR_STAGES` show on the figure itself. */
  level?: number
  suit?: string
  helmet?: string
  cape?: string
  /** Waving arm (high-five, celebration). */
  wave?: boolean
  className?: string
}

/**
 * The hero as an inline drawing (`public/assets/hero/loek-held.svg`), so the
 * suit, cape and helmet from the shop really change instead of tinting the
 * whole picture, face included. Moving parts carry `hf-*` classes; the
 * motion lives in `index.css` and stops with reduced motion.
 */
export function HeroFigure({
  level = 5,
  suit,
  helmet = 'helm_klassiek',
  cape,
  wave = false,
  className = '',
}: HeroFigureProps) {
  const uid = useId().replace(/:/g, '')
  const s = suitLook(suit)
  const c = capeLook(cape)
  const visor = helmet === 'helm_vizier'
  const starter = level < 5 && !cape
  const capePath = starter ? STARTER_CAPE : CAPE
  const proMask = level >= 10
  const armor = level >= 20
  const plate = level >= 25 ? '#FFC21A' : '#C9D3EE'
  const plateShade = level >= 25 ? '#E08A00' : '#8F9FC8'

  return (
    <svg
      viewBox="10 28 225 350"
      className={`hero-figure overflow-visible ${wave ? 'hf-waving' : ''} ${className}`}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={`${uid}cape`}>
          <path d={capePath} />
        </clipPath>
        <clipPath id={`${uid}eye`}>
          <path d={EYE_PATH} />
        </clipPath>
        {c.pattern === 'plasma' && (
          <linearGradient id={`${uid}plasma`} x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0" stopColor="#FF3D9A" />
            <stop offset=".5" stopColor="#8B5CF6" />
            <stop offset="1" stopColor="#00D8FF" />
          </linearGradient>
        )}
      </defs>
      <g stroke={K} strokeLinejoin="round" strokeLinecap="round">
        {/* cape */}
        <g className="hf-cape">
          <path d={capePath} fill={c.pattern === 'plasma' ? `url(#${uid}plasma)` : c.main} strokeWidth="4" />
          <g clipPath={`url(#${uid}cape)`}>
            {c.pattern === 'stars' && (
              <g fill="#FFD60A" stroke="none">
                {[
                  [52, 262, 1],
                  [40, 296, 0.6],
                  [70, 292, 0.7],
                  [206, 274, 1],
                  [188, 246, 0.65],
                  [214, 300, 0.6],
                  [184, 296, 0.75],
                  [62, 232, 0.6],
                  [124, 312, 0.7],
                ].map(([x, y, k]) => (
                  <path
                    key={`${x}-${y}`}
                    transform={`translate(${x} ${y}) scale(${k})`}
                    d="M0-10 L2.8-3 L10-2.5 L4.5 2.2 L6.2 9.5 L0 5.5 L-6.2 9.5 L-4.5 2.2 L-10-2.5 L-2.8-3 Z"
                  />
                ))}
              </g>
            )}
            {c.pattern === 'plasma' && (
              <path
                d="M20 270 C60 250 60 300 100 280 M150 290 C180 262 200 310 232 276 M36 232 C60 220 70 246 90 236 M168 232 C188 220 200 246 220 230"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity=".7"
                strokeWidth="4"
              />
            )}
            {c.pattern === 'bolt' && (
              <path
                d="M24 312 L42 300 L54 328 L74 304 L92 332 L110 306 L124 334 L140 306 L158 332 L176 304 L196 328 L208 298 L226 314"
                fill="none"
                stroke="#FFD60A"
                strokeWidth="15"
              />
            )}
          </g>
          {!starter && (
            <path
              d="M60 250 C58 276 54 300 54 322 M190 250 C192 276 196 300 196 322 M124 262 L124 328"
              fill="none"
              stroke={c.fold}
              strokeWidth="3"
            />
          )}
          {c.pattern === 'bolt' && <path d={capePath} fill="none" strokeWidth="4" />}
        </g>

        {/* legs and boots stay planted */}
        <g>
          <path d="M110 252 L104 330" fill="none" strokeWidth="34" />
          <path d="M140 252 L148 330" fill="none" strokeWidth="34" />
          <path d="M110 252 L104 330" fill="none" stroke={s.legs} strokeWidth="26" />
          <path d="M140 252 L148 330" fill="none" stroke={s.legs} strokeWidth="26" />
          <path
            d="M88 316 L122 316 L120 356 L122 362 C122 370 118 374 110 374 L78 374 C72 374 70 368 74 362 L90 352 Z"
            fill={s.accent}
            strokeWidth="4"
          />
          <path
            d="M132 316 L166 316 L164 352 L178 362 C182 368 180 374 174 374 L142 374 C134 374 130 370 130 362 L132 356 Z"
            fill={s.accent}
            strokeWidth="4"
          />
          <path d="M86 316 L124 316 M130 316 L168 316" fill="none" strokeWidth="7" />
          <path d="M86 316 L124 316 M130 316 L168 316" fill="none" stroke={s.trim} strokeWidth="3" />
          {armor && (
            <>
              <path d="M94 288 Q107 280 120 288 L118 304 Q107 312 96 304 Z" fill={plate} strokeWidth="3.5" />
              <path d="M131 288 Q144 280 157 288 L156 304 Q145 312 133 304 Z" fill={plate} strokeWidth="3.5" />
              <path d="M101 296 H113 M138 296 H150" stroke={plateShade} strokeWidth="3" />
            </>
          )}
        </g>

        {/* everything above the belt breathes */}
        <g className="hf-body">
          <path className="hf-hair-back" d={F.hairBack} fill={C.hairBack} strokeWidth="4" />
          {/* arm on the hip */}
          <path d="M154 168 L190 206 L164 238" fill="none" strokeWidth="29" />
          <path d="M154 168 L190 206 L176 223" fill="none" stroke={s.main} strokeWidth="21" />
          <path d="M176 223 L164 238" fill="none" stroke={s.accent} strokeWidth="21" />
          <path d="M183 214 L170 204" fill="none" strokeWidth="3.5" />
          {/* torso */}
          <path d="M90 160 C100 148 148 148 158 160 L154 250 L96 250 Z" fill={s.main} strokeWidth="4" />
          <path d="M146 162 L143 238" fill="none" stroke={s.shade} strokeWidth="5" />
          <path d="M96 250 L154 250 L152 268 L125 262 L98 268 Z" fill={s.legs} strokeWidth="4" />
          <rect x="94" y="238" width="62" height="13" rx="2" fill={K} strokeWidth="3" />
          <rect x="116" y="237" width="18" height="15" rx="2" fill={s.trim} strokeWidth="3" />
          <polygon
            points="134,170 108,204 122,204 113,230 144,194 128,194"
            fill={s.emblem}
            strokeWidth="3.5"
          />
          <path d="M96 158 Q124 172 152 158" fill="none" strokeWidth="12" />
          <path d="M96 158 Q124 172 152 158" fill="none" stroke={s.accent} strokeWidth="6" />
          {/* raised arm: upper arm fixed, forearm waves around the elbow */}
          <path d="M94 170 L48 152" fill="none" strokeWidth="29" />
          <g className="hf-forearm">
            <path d="M48 152 L38 100" fill="none" strokeWidth="29" />
            <path d="M48 152 L39 106" fill="none" stroke={s.main} strokeWidth="21" />
            <path d="M23 94 L53 90 L56 110 L26 114 Z" fill={s.accent} strokeWidth="4" />
            <path
              d="M18 62 C18 50 28 44 38 46 C50 44 58 52 56 64 L54 84 C52 94 22 96 20 84 Z"
              fill={s.accent}
              strokeWidth="4"
            />
            <path d="M24 62 L50 60 M30 52 L30 61 M38 50 L38 60 M46 51 L46 60" fill="none" strokeWidth="3" />
          </g>
          <path d="M94 170 L48 152" fill="none" stroke={s.main} strokeWidth="21" />
          {armor && (
            <>
              <path d="M72 172 C68 152 82 142 102 148 C108 156 106 172 98 184 C88 186 78 182 72 172 Z" fill={plate} strokeWidth="4" />
              <path d="M146 150 C166 142 182 156 182 176 C174 184 160 182 152 176 C146 168 144 158 146 150 Z" fill={plate} strokeWidth="4" />
              <path d="M80 170 C80 160 88 154 98 156 M152 158 C164 154 172 162 174 172" fill="none" stroke={plateShade} strokeWidth="4" />
            </>
          )}
          {level >= 15 && (
            <g transform="translate(180 222) rotate(-8)">
              <path d="M0 -30 L23 -22 V-2 C23 14 13 25 0 32 C-13 25 -23 14 -23 -2 V-22 Z" fill={level >= 25 ? '#FFC21A' : '#00A8E8'} strokeWidth="4" />
              <path d="M0 -22 L16 -16 V-2 C16 9 10 17 0 23 C-10 17 -16 9 -16 -2 V-16 Z" fill="none" stroke="#FFFFFF" strokeOpacity=".75" strokeWidth="2.5" />
              <polygon points="4,-15 -10,4 -1,4 -4,17 10,-1 1,-1" fill={level >= 25 ? '#D92B2A' : '#FFD60A'} strokeWidth="3" />
            </g>
          )}

          {/* head */}
          <g className="hf-head">
            <path d={F.neck} fill={C.skin} strokeWidth="4" />
            <path d={F.neckShade} fill={C.skinShade} stroke="none" />
            <path d={F.head} fill={C.skin} strokeWidth="4" />
            <ellipse cx="94.5" cy="119" rx="9" ry="6.5" fill={C.cheek} stroke="none" opacity="0.55" />
            <ellipse cx="154" cy="118" rx="8.5" ry="6.5" fill={C.cheek} stroke="none" opacity="0.55" />
            <path d={F.browLeft} fill="none" stroke={C.brow} strokeWidth="4.2" />
            <path d={F.browRight} fill="none" stroke={C.brow} strokeWidth="4.2" />
            {!visor && (
              <>
                <path d={F.mask} fill={C.mask} strokeWidth="3.5" />
                {proMask && (
                  <path d="M89 94 C99 89 114 90.5 124 97 C134 90.5 149 89 159 94" fill="none" stroke="#5CE7FF" strokeWidth="2.6" />
                )}
              </>
            )}
            <g className="hf-eyes">
              {EYES.map(({ x, y }) => (
                <g key={x} transform={`translate(${x} ${y})`}>
                  <path d={EYE_PATH} fill="#FFFFFF" stroke="none" />
                  <g clipPath={`url(#${uid}eye)`}>
                    <circle cx="1" cy="-1.2" r="5.6" fill={C.iris} stroke={C.irisRing} strokeWidth="1.5" />
                    <circle cx="1" cy="-1.2" r="2.7" fill={K} stroke="none" />
                    <circle cx="3" cy="-3.4" r="1.6" fill="#FFFFFF" stroke="none" />
                  </g>
                  <path d={EYE_PATH} fill="none" strokeWidth="2.5" />
                </g>
              ))}
            </g>
            <path d={F.nose} fill="none" stroke={C.nose} strokeWidth="3" />
            <path d={F.smileLines} fill="none" stroke={C.nose} strokeWidth="2" />
            <path d={F.mouth} fill={C.mouth} strokeWidth="3" />
            <path d={F.tongue} fill={C.tongue} stroke="none" />
            {F.teeth.map((d) => (
              <path key={d} d={d} fill={C.teeth} stroke="none" />
            ))}
            {proMask && !visor && (
              <path d="M84 91 L58 72 L66 90 L60 93 L83 107 Z M164 91 L191 72 L182 90 L188 93 L165 107 Z" fill={C.mask} strokeWidth="3.5" />
            )}
            <path d={F.hairStrands} fill="none" stroke={C.hairShade} strokeWidth="2.4" />
            <path d={F.hairShort} fill={C.hair} strokeWidth="4" />
            <path d={F.hairLong} fill={C.hair} strokeWidth="4" />
            <path d={F.hairShadeLines} fill="none" stroke={C.hairShade} strokeWidth="2.5" />
            <path d={F.hairLightLines} fill="none" stroke={C.hairLight} strokeWidth="3.5" />
            {visor && (
              <>
                <path
                  d="M76 86 C94 77 154 77 172 86 L173 104 C156 115 134 113 124 107 C114 113 92 115 75 104 Z"
                  fill="#00B8F0"
                  fillOpacity=".5"
                  strokeWidth="4"
                />
                <path d="M84 90 C102 84.5 126 84.5 142 86.5" fill="none" stroke="#E4FAFF" strokeWidth="4" />
                <circle cx="173" cy="95" r="7" fill="#D92B2A" strokeWidth="3" />
              </>
            )}

            {helmet === 'helm_kroon' && (
              <g transform="translate(88 6) rotate(-4 32 20)">
                <polygon
                  points="2,42 6,12 21,28 34,4 47,28 62,12 66,42"
                  fill="#FFC21A"
                  strokeWidth="4"
                />
                <path d="M4 36 H64" stroke="#E08A00" strokeWidth="4" />
                <circle cx="34" cy="29" r="5" fill="#D92B2A" strokeWidth="2.5" />
                <circle cx="6" cy="11" r="4" fill="#00A8E8" strokeWidth="2.5" />
                <circle cx="34" cy="4" r="4.5" fill="#D92B2A" strokeWidth="2.5" />
                <circle cx="62" cy="11" r="4" fill="#00A8E8" strokeWidth="2.5" />
              </g>
            )}
            {helmet === 'helm_ninja' && (
              <g>
                <g className="hf-knot">
                  <path d="M171 74 C190 66 204 74 214 66 C212 80 196 84 176 82 Z" fill="#D92B2A" strokeWidth="3.5" />
                  <path d="M171 78 C186 84 194 96 208 96 C200 106 182 98 170 86 Z" fill="#B3221C" strokeWidth="3.5" />
                </g>
                <path d="M76 82 C94 62 146 56 173 70 L174 86 C146 72 98 78 76 98 Z" fill="#D92B2A" strokeWidth="4" />
                <path d="M106 66 L136 62 L138 78 L108 82 Z" fill="#DFE5F5" strokeWidth="3" />
                <path d="M124 65 L117 74 H123 L120 80 L129 71 H123 Z" fill="#D92B2A" stroke="none" />
              </g>
            )}
            {helmet === 'helm_ruimte' && (
              <g>
                <path d="M84 146 C104 160 146 160 166 146 L166 156 C146 170 104 170 84 156 Z" fill="#F6F8FF" strokeWidth="4" />
                <circle cx="124" cy="90" r="66" fill="#BFEEFF" fillOpacity=".28" strokeWidth="4.5" />
                <path d="M78 74 C82 58 94 46 108 40" fill="none" stroke="#FFFFFF" strokeWidth="7" />
                <path d="M72 92 v6" fill="none" stroke="#FFFFFF" strokeWidth="6" />
                <path d="M184 44 L196 20" fill="none" strokeWidth="4" />
                <circle cx="197" cy="18" r="6" fill="#FFD60A" strokeWidth="3.5" />
                <rect x="182" y="78" width="14" height="28" rx="6" fill="#D92B2A" strokeWidth="4" />
              </g>
            )}
          </g>
        </g>
        {level >= 25 && (
          <g fill="#FFFFFF" strokeWidth="2.5">
            {[
              [70, 206, 1, 0],
              [206, 132, 1.2, 0.5],
              [92, 344, 0.8, 0.9],
            ].map(([x, y, k, delay]) => (
              <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
                <path className="hf-flicker" style={{ animationDelay: `${delay}s` }} d="M0-13 L3-3 L13 0 L3 3 L0 13 L-3 3 L-13 0 L-3-3 Z" />
              </g>
            ))}
          </g>
        )}
      </g>
    </svg>
  )
}
