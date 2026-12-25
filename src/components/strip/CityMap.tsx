import { Art } from '@/components/Art'
import { ComicLockClosed, ComicStar } from '@/components/ComicIcons'
import { HeroFigure } from '@/components/HeroFigure'
import type { ChapterDef, LevelDef } from '@/game/content/types'
import { bossArt } from './bossArt'

/** Node positions in percent, same zigzag as `reference/bliksemstad.html`. */
const SPOTS = [
  { x: 17, y: 73 },
  { x: 38, y: 55 },
  { x: 58, y: 72 },
  { x: 72, y: 47 },
  { x: 84, y: 26 },
]

export interface MapLevel {
  level: LevelDef
  unlocked: boolean
  done: boolean
  bolts: number
}

/** Night map of one district: five stops, the boss at the top right. */
export function CityMap({
  chapter,
  levels,
  selected,
  onSelect,
  hero,
}: {
  chapter: ChapterDef
  levels: MapLevel[]
  selected: string
  onSelect: (levelId: string) => void
  hero: { suit?: string; cape?: string; helmet?: string; level: number }
}) {
  const done = levels.filter((l) => l.done).length
  const stand = Math.max(0, levels.findIndex((l) => l.level.id === selected))

  return (
    <section
      aria-label={chapter.title}
      className="relative h-[430px] overflow-hidden rounded-[14px] border-[3px] border-ink bg-night shadow-[6px_6px_0_#141414] lg:h-[min(710px,calc(100dvh-124px))] lg:min-h-[540px]"
    >
      <NightSky />
      <Skyline lit={done} accent={chapter.accentColor} />
      <div className="absolute inset-x-4 top-4 flex items-start justify-between gap-3 lg:inset-x-6 lg:top-5">
        <div>
          <p className="log-label inline-block rounded-[6px] border-[2.5px] border-ink bg-comic-yellow px-2.5">
            Hoofdstuk {chapter.number}
          </p>
          <h2 className="comic-heading mt-2 text-[30px] text-white lg:text-[42px]">{chapter.districtName}</h2>
        </div>
        <p className="shrink-0 pt-1 text-sm font-extrabold text-white">
          {done} van {levels.length} <span className="hidden lg:inline">levels </span>gehaald
        </p>
      </div>

      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
        {SPOTS.slice(1).map((to, i) => {
          const from = SPOTS[i]
          return (
            <line
              key={to.x}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke={levels[i]?.done ? '#FFD60A' : '#7C86B4'}
              strokeWidth="5"
              strokeDasharray="10 8"
              vectorEffect="non-scaling-stroke"
            />
          )
        })}
      </svg>

      <ol>
        {levels.map(({ level, unlocked, done: cleared, bolts }, i) => {
          const spot = SPOTS[i]
          const active = level.id === selected
          const size = level.isBossLevel ? 'h-[84px] w-[84px] lg:h-[112px] lg:w-[112px]' : 'h-[60px] w-[60px] lg:h-[84px] lg:w-[84px]'
          return (
            <li key={level.id} className="absolute" style={{ left: `${spot.x}%`, top: `${spot.y}%` }}>
              <button
                type="button"
                aria-pressed={active}
                aria-label={`Level ${level.number}: ${level.title}${cleared ? ', gehaald' : unlocked ? '' : ', nog op slot'}`}
                onClick={() => onSelect(level.id)}
                className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-ink transition focus-visible:outline-white active:scale-95 ${size} ${
                  level.isBossLevel ? 'bg-comic-red' : cleared ? 'bg-comic-green' : unlocked ? 'bg-comic-yellow' : 'bg-night-ray'
                } ${active ? 'shadow-[0_0_0_5px_#fff]' : unlocked ? 'shadow-[0_0_0_5px_#D92B2A]' : 'shadow-[4px_4px_0_#0C1020]'}`}
              >
                {level.isBossLevel && bossArt(chapter.id) ? (
                  <Art name={bossArt(chapter.id)!} className={`h-[78%] w-[78%] ${unlocked ? '' : 'opacity-60 grayscale'}`} />
                ) : unlocked ? (
                  <span className="comic-heading text-[32px] text-ink lg:text-[44px]">{level.number}</span>
                ) : (
                  <ComicLockClosed className="h-6 w-6 text-white lg:h-7 lg:w-7" />
                )}
                {cleared && (
                  <span className="absolute -bottom-2 flex items-center gap-0.5 rounded-[5px] border-2 border-ink bg-white px-1 text-[11px] font-black leading-4 text-ink">
                    <ComicStar className="h-3 w-3" />
                    {bolts}/3
                  </span>
                )}
              </button>
              <span
                aria-hidden="true"
                className={`absolute top-[42px] w-max max-w-[104px] -translate-x-1/2 rounded-[6px] bg-night/90 px-1.5 text-center text-xs font-extrabold leading-4 lg:top-[58px] lg:max-w-[180px] lg:py-0.5 lg:text-sm ${
                  level.isBossLevel ? '!top-[50px] lg:!top-[72px]' : ''
                } ${active ? 'text-white' : 'text-[#C9CFEA] max-lg:hidden'}`}
              >
                {level.title}
              </span>
            </li>
          )
        })}
      </ol>
      {levels[stand] && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute w-[54px] -translate-x-1/2 transition-all duration-500 lg:w-[84px]"
          style={{
            left: `${SPOTS[stand].x}%`,
            bottom: `calc(${100 - SPOTS[stand].y}% + ${levels[stand].level.isBossLevel ? 34 : 22}px)`,
          }}
        >
          <HeroFigure {...hero} className="h-auto w-full" />
        </span>
      )}
    </section>
  )
}

const STARS = [
  [8, 34, 3], [22, 25, 2], [31, 38, 2.5], [44, 30, 3], [52, 44, 2], [64, 20, 2.5], [12, 52, 2], [93, 48, 2.5], [48, 58, 2],
] as const

function NightSky() {
  return (
    <>
      <span
        aria-hidden="true"
        className="absolute left-[34%] top-[27%] lg:left-[46%] lg:top-[17%] h-14 w-14 rounded-full bg-[#F7E9A8] opacity-90 shadow-[0_0_0_10px_rgba(247,233,168,0.12)] lg:h-24 lg:w-24 lg:shadow-[0_0_0_18px_rgba(247,233,168,0.1)]"
      />
      {STARS.map(([x, y, r]) => (
        <span
          key={x}
          aria-hidden="true"
          className="absolute rounded-full bg-white/70"
          style={{ left: `${x}%`, top: `${y}%`, width: r * 1.6, height: r * 1.6 }}
        />
      ))}
    </>
  )
}

const BLOCKS = [
  [0, 16, 82],
  [16, 13, 60],
  [29, 19, 96],
  [48, 14, 70],
  [62, 21, 104],
  [83, 17, 78],
] as const

/** City silhouette; every cleared level switches on more windows. */
function Skyline({ lit, accent }: { lit: number; accent: string }) {
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[26%] w-full" aria-hidden="true">
      {BLOCKS.map(([x, w, h], i) => (
        <g key={x}>
          <rect
            x={x}
            y={40 - h * 0.34}
            width={w + 0.3}
            height="40"
            fill="#161E3F"
            stroke="#0C1020"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          {[0, 1, 2].map((n) => (
            <rect
              key={n}
              x={x + 2.5 + n * (w / 3.4)}
              y={44 - h * 0.34 + ((n + i) % 2) * 7}
              width="1.9"
              height="4.6"
              fill={(i * 3 + n) % 6 < lit + 1 ? accent : '#2A3358'}
            />
          ))}
        </g>
      ))}
    </svg>
  )
}
