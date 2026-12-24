import type { ReactNode } from 'react'

const K = '#141414'
const Y = '#FFD60A'
const R = '#D92B2A'
const B = '#00A8E8'
const G = '#2ECC71'
const P = '#8B5CF6'
const W = '#FFFFFF'

type Glyph =
  | 'medal' | 'spark' | 'flame' | 'bolt' | 'moon' | 'rocket' | 'hundred' | 'scanner' | 'week' | 'duo'
  | 'apple' | 'trophy' | 'cape' | 'mask' | 'armor' | 'gamepad' | 'joystick' | 'invader' | 'bag'
  | 'target' | 'star' | 'bottle' | 'flask' | 'spring' | 'planet' | 'diary' | 'burst' | 'crystal'
  | 'lamp' | 'bridge' | 'tree' | 'comet' | 'cloud' | 'cup' | 'wings' | 'robot' | 'loop' | 'page'
  | 'bolts' | 'city' | 'crown'

const BADGE_GLYPH: Record<string, Glyph> = {
  first_mission: 'medal',
  streak_3: 'spark',
  on_fire: 'flame',
  streak_14: 'bolt',
  streak_30: 'moon',
  streak_60: 'rocket',
  century_hero: 'hundred',
  scanner_pro: 'scanner',
  perfect_week: 'week',
  sidekick_helper: 'duo',
  fruit_hero: 'apple',
  challenge_champion: 'trophy',
  level_5: 'cape',
  level_10: 'mask',
  level_20: 'armor',
  gamer_first: 'gamepad',
  gamer_100: 'joystick',
  gamer_250: 'invader',
  shopper: 'bag',
  missions_5: 'target',
  rich_500: 'star',
  potion_first: 'bottle',
  potion_master: 'flask',
  jumper_100: 'spring',
  jumper_300: 'planet',
  diary_day_4: 'diary',
  lucky_crit: 'burst',
  crystal_opener: 'crystal',
  district_stroomhuis: 'lamp',
  district_havenbrug: 'bridge',
  district_parkweide: 'tree',
  district_kometenplein: 'comet',
  district_wolkenpiek: 'cloud',
  season1_hero: 'cup',
  flight_first: 'wings',
  flight_boss: 'robot',
  flight_stunt: 'loop',
  flight_pages: 'page',
  flight_bolts_45: 'bolts',
  flight_city: 'city',
  flight_bolts_90: 'crown',
}

const star = (cx: number, cy: number, r: number): string =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const q = i % 2 ? r * 0.46 : r
    return `${(cx + Math.cos(a) * q).toFixed(1)},${(cy + Math.sin(a) * q).toFixed(1)}`
  }).join(' ')

const GLYPHS: Record<Glyph, ReactNode> = {
  medal: (
    <>
      <path d="M15 4 H33 L29 22 H19 Z" fill={R} />
      <path d="M24 4 V20" fill="none" stroke={W} strokeWidth="4" />
      <circle cx="24" cy="31" r="12" fill={Y} />
      <polygon points={star(24, 31, 6.5)} fill={W} strokeWidth="2" />
    </>
  ),
  spark: (
    <>
      <path d="M22 4 L27 19 L42 24 L27 29 L22 44 L17 29 L2 24 L17 19 Z" fill={Y} />
      <path d="M38 4 L40 10 L46 12 L40 14 L38 20 L36 14 L30 12 L36 10 Z" fill={B} strokeWidth="2.4" />
    </>
  ),
  flame: (
    <>
      <path d="M25 3 C27 13 39 18 38 31 C37 40 31 45 24 45 C16 45 10 39 10 31 C10 24 15 21 16 14 C19 16 20 19 20 22 C24 17 25 10 25 3 Z" fill={R} />
      <path d="M24 26 C26 31 31 32 30 37 C29 41 27 43 24 43 C20 43 17 40 18 36 C19 32 23 31 24 26 Z" fill={Y} strokeWidth="2.4" />
    </>
  ),
  bolt: <polygon points="28,2 9,27 21,27 17,46 39,19 26,19" fill={R} />,
  moon: (
    <>
      <path d="M31 5 C16 6 8 16 9 27 C10 38 20 45 31 43 C38 42 42 38 44 34 C32 38 22 31 22 21 C22 14 26 8 31 5 Z" fill={Y} />
      <path d="M36 11 L38 17 L44 19 L38 21 L36 27 L34 21 L28 19 L34 17 Z" fill={W} strokeWidth="2.2" />
    </>
  ),
  rocket: (
    <g transform="rotate(38 24 24)">
      <path d="M19 38 H29 L24 48 Z" fill={Y} strokeWidth="2.4" />
      <path d="M15 24 L7 36 L16 35 Z M33 24 L41 36 L32 35 Z" fill={R} />
      <path d="M24 0 C33 7 35 20 32 38 H16 C13 20 15 7 24 0 Z" fill={W} />
      <path d="M24 0 C29 4 31 8 32 13 H16 C17 8 19 4 24 0 Z" fill={R} />
      <circle cx="24" cy="21" r="4.5" fill={B} strokeWidth="2.4" />
    </g>
  ),
  hundred: (
    <>
      <path d="M24 3 L42 9 V23 C42 34 34 41 24 46 C14 41 6 34 6 23 V9 Z" fill={Y} />
      <path d="M12 19 L15 16.5 V32 M21 20 C21 15 27 15 27 20 V28 C27 33 21 33 21 28 Z M31 20 C31 15 37 15 37 20 V28 C37 33 31 33 31 28 Z" fill={W} strokeWidth="2.8" />
    </>
  ),
  scanner: (
    <>
      <rect x="4" y="12" width="40" height="29" rx="5" fill={B} />
      <path d="M16 12 L19 6 H29 L32 12 Z" fill={B} />
      <circle cx="24" cy="26" r="9.5" fill={W} />
      <circle cx="24" cy="26" r="4" fill={K} />
      <path d="M36 18 H39" fill="none" />
      <path d="M2 26 H46" fill="none" stroke={R} strokeWidth="2.5" />
    </>
  ),
  week: (
    <>
      <rect x="5" y="8" width="38" height="36" rx="5" fill={W} />
      <path d="M5 13 C5 10 7 8 10 8 H38 C41 8 43 10 43 13 V18 H5 Z" fill={R} />
      <path d="M15 4 V12 M33 4 V12" fill="none" />
      <path d="M14 30 L21 37 L35 23" fill="none" strokeWidth="8" />
      <path d="M14 30 L21 37 L35 23" fill="none" stroke={G} strokeWidth="4" />
    </>
  ),
  duo: (
    <>
      <circle cx="33" cy="16" r="8" fill={W} />
      <path d="M20 44 C20 33 26 28 33 28 C40 28 46 33 46 44 Z" fill={B} />
      <circle cx="16" cy="18" r="9" fill="#F7CDA8" />
      <path d="M7 17 H25 V21 C21 24 18 21 16 20 C14 21 11 24 7 21 Z" fill={K} strokeWidth="1.5" />
      <path d="M2 45 C2 35 8 31 16 31 C24 31 30 35 30 45 Z" fill={Y} />
      <path d="M18 33 L12 40 H16 L14 45" fill="none" stroke={R} strokeWidth="3" />
    </>
  ),
  apple: (
    <>
      <path d="M24 14 C16 8 5 13 6 26 C7 38 15 46 21 44 C23 43 25 43 27 44 C33 46 41 38 42 26 C43 13 32 8 24 14 Z" fill={R} />
      <path d="M24 14 C24 9 25 6 28 3" fill="none" />
      <path d="M27 9 C31 3 38 4 40 5 C38 10 32 12 27 9 Z" fill={G} strokeWidth="2.4" />
      <path d="M12 24 C12 20 14 18 17 17" fill="none" stroke={W} strokeWidth="3" />
    </>
  ),
  trophy: (
    <>
      <path d="M12 9 H4 C4 19 8 24 15 24 M36 9 H44 C44 19 40 24 33 24" fill="none" />
      <path d="M11 4 H37 V16 C37 25 32 30 24 30 C16 30 11 25 11 16 Z" fill={Y} />
      <path d="M21 30 H27 V37 H21 Z" fill={Y} />
      <rect x="13" y="37" width="22" height="7" rx="2" fill={R} />
      <path d="M17 9 V16" fill="none" stroke={W} strokeWidth="3" />
    </>
  ),
  cape: (
    <>
      <path d="M17 6 C10 16 6 30 5 41 L13 37 L18 44 L24 38 L30 44 L35 37 L43 41 C42 30 38 16 31 6 Z" fill={R} />
      <path d="M17 18 L14 34 M31 18 L34 34" fill="none" stroke="#8F1514" />
      <path d="M15 6 C19 12 29 12 33 6" fill="none" stroke={K} strokeWidth="8" />
      <path d="M15 6 C19 12 29 12 33 6" fill="none" stroke={Y} strokeWidth="3.5" />
    </>
  ),
  mask: (
    <>
      <path d="M4 18 C12 11 19 13 24 18 C29 13 36 11 44 18 C45 29 38 35 31 34 C27 33 26 29 24 28 C22 29 21 33 17 34 C10 35 3 29 4 18 Z" fill="#1D243B" />
      <path d="M10 23 C14 19 18 21 20 25 C16 28 12 28 10 23 Z M38 23 C34 19 30 21 28 25 C32 28 36 28 38 23 Z" fill={W} strokeWidth="2" />
    </>
  ),
  armor: (
    <>
      <path d="M12 6 L20 10 H28 L36 6 L44 16 L37 22 L35 43 H13 L11 22 L4 16 Z" fill="#9FB0D8" />
      <path d="M13 34 H35" fill="none" />
      <circle cx="24" cy="22" r="7" fill={Y} />
      <polygon points="26,17 20.5,23 24,23 22.5,27.5 28,21.5 24.5,21.5" fill={R} strokeWidth="1.5" />
    </>
  ),
  gamepad: (
    <>
      <path d="M13 13 H35 C43 13 46 24 45 34 C44 41 37 41 33 34 H15 C11 41 4 41 3 34 C2 24 5 13 13 13 Z" fill={B} />
      <path d="M14 19 V28 M9.5 23.5 H18.5" fill="none" strokeWidth="4.5" />
      <circle cx="32" cy="21" r="3" fill={Y} strokeWidth="2" />
      <circle cx="37" cy="27" r="3" fill={R} strokeWidth="2" />
    </>
  ),
  joystick: (
    <>
      <path d="M24 32 V16" fill="none" strokeWidth="7" />
      <circle cx="24" cy="12" r="8" fill={R} />
      <path d="M21 9 C22 8 23 8 24 8" fill="none" stroke={W} />
      <path d="M8 44 C8 35 14 31 24 31 C34 31 40 35 40 44 Z" fill={Y} />
      <circle cx="34" cy="38" r="2.5" fill={B} strokeWidth="2" />
    </>
  ),
  invader: (
    <>
      <path d="M12 6 L17 13 M36 6 L31 13" fill="none" />
      <path d="M12 12 H36 V17 H41 V24 H45 V36 H40 V30 H36 V36 H29 V41 H22 V36 H12 V30 H8 V36 H3 V24 H7 V17 H12 Z" fill={G} />
      <rect x="15" y="19" width="5" height="6" fill={K} stroke="none" />
      <rect x="28" y="19" width="5" height="6" fill={K} stroke="none" />
    </>
  ),
  bag: (
    <>
      <path d="M8 16 H40 L43 44 H5 Z" fill={R} />
      <path d="M16 20 V13 C16 3 32 3 32 13 V20" fill="none" />
      <polygon points={star(24, 31, 7.5)} fill={Y} strokeWidth="2.2" />
    </>
  ),
  target: (
    <>
      <circle cx="22" cy="26" r="19" fill={R} />
      <circle cx="22" cy="26" r="12.5" fill={W} strokeWidth="2.2" />
      <circle cx="22" cy="26" r="6" fill={R} strokeWidth="2.2" />
      <path d="M22 26 L38 10" fill="none" strokeWidth="3.5" />
      <path d="M36 12 L36 5 L42 1 L43 6 L47 7 L43 12 Z" fill={Y} strokeWidth="2.4" />
    </>
  ),
  star: (
    <>
      <polygon points={star(24, 25, 21)} fill={Y} />
      <path d="M18 23 L22 14" fill="none" stroke={W} strokeWidth="3.5" />
    </>
  ),
  bottle: (
    <>
      <path d="M18 4 H30 V13 L36 21 V40 C36 43 34 45 31 45 H17 C14 45 12 43 12 40 V21 L18 13 Z" fill={W} />
      <path d="M12.5 27 H35.5 V40 C35.5 43 34 44.5 31 44.5 H17 C14 44.5 12.5 43 12.5 40 Z" fill={R} strokeWidth="2.4" />
      <rect x="17" y="2" width="14" height="6" rx="2" fill={Y} strokeWidth="2.4" />
      <polygon points="26,29 19,36.5 23.5,36.5 21.5,42 29,34.5 24.5,34.5" fill={Y} strokeWidth="1.8" />
    </>
  ),
  flask: (
    <>
      <path d="M18 4 H30 V17 L42 39 C44 43 42 45 38 45 H10 C6 45 4 43 6 39 L18 17 Z" fill={W} />
      <path d="M12.5 29 C18 25 28 33 36 28 L42 39 C44 43 42 45 38 45 H10 C6 45 4 43 6 39 Z" fill={P} strokeWidth="2.4" />
      <path d="M16 4 H32" fill="none" strokeWidth="4.5" />
      <circle cx="19" cy="37" r="2.5" fill={W} stroke="none" />
      <circle cx="29" cy="39" r="1.8" fill={W} stroke="none" />
      <circle cx="26" cy="22" r="2.4" fill={P} strokeWidth="2" />
    </>
  ),
  spring: (
    <>
      <path d="M12 44 H36 M14 38 L34 33 L14 28 L34 23" fill="none" strokeWidth="7" />
      <path d="M12 44 H36 M14 38 L34 33 L14 28 L34 23" fill="none" stroke={B} strokeWidth="3" />
      <path d="M24 2 L38 16 H30 V21 H18 V16 H10 Z" fill={Y} />
    </>
  ),
  planet: (
    <>
      <circle cx="24" cy="24" r="14" fill={P} />
      <path d="M13 18 C20 22 30 14 36 17 M11 28 C18 31 24 25 34 33" fill="none" stroke="#C9B3FF" strokeWidth="3" />
      <path d="M11 29 C2 35 1 40 6 40 C15 41 36 28 43 17 C47 11 44 8 36 12" fill="none" strokeWidth="7" />
      <path d="M11 29 C2 35 1 40 6 40 C15 41 36 28 43 17 C47 11 44 8 36 12" fill="none" stroke={Y} strokeWidth="3" />
    </>
  ),
  diary: (
    <>
      <rect x="9" y="4" width="32" height="40" rx="4" fill={R} />
      <path d="M16 4 V44" fill="none" />
      <path d="M5 12 H12 M5 24 H12 M5 36 H12" fill="none" />
      <rect x="21" y="11" width="15" height="12" rx="1.5" fill={W} strokeWidth="2.4" />
      <path d="M24 17 L27.5 20 L33 14" fill="none" stroke={G} strokeWidth="2.8" />
      <polygon points={star(28.5, 33, 6)} fill={Y} strokeWidth="2" />
    </>
  ),
  burst: (
    <>
      <polygon points="24,1 29,12 39,5 37,17 47,20 38,27 45,37 33,35 31,47 24,38 15,46 15,34 3,36 11,26 1,18 13,16 11,5 20,12" fill={Y} />
      <path d="M13.5 19 L21 30 M21 19 L13.5 30" fill="none" strokeWidth="4" />
      <path d="M26 21 C27 17 34 17 33.5 21.5 C33 25 27 27 26 30.5 H34" fill="none" stroke={R} strokeWidth="4" />
    </>
  ),
  crystal: (
    <>
      <path d="M10 45 L6 30 L13 22 L19 30 L17 45 Z M31 45 L30 32 L36 25 L43 33 L39 45 Z" fill="#7FE9FF" />
      <path d="M16 45 L13 18 L24 3 L35 18 L32 45 Z" fill={P} />
      <path d="M13 18 L24 23 L35 18 M24 23 V45" fill="none" strokeWidth="2.2" />
      <path d="M18 16 L23 9" fill="none" stroke={W} strokeWidth="2.8" />
    </>
  ),
  lamp: (
    <>
      <path d="M24 3 C34 3 40 10 40 18 C40 25 34 27 32 34 H16 C14 27 8 25 8 18 C8 10 14 3 24 3 Z" fill={Y} />
      <path d="M17 34 H31 V41 H17 Z" fill="#9FB0D8" />
      <path d="M20 45 H28" fill="none" strokeWidth="4" />
      <polygon points="27,9 17,21 23,21 21,30 31,17 25,17" fill={R} strokeWidth="2" />
    </>
  ),
  bridge: (
    <>
      <path d="M1 41 H47" fill="none" stroke={B} strokeWidth="7" />
      <path d="M12 6 V40 M36 6 V40" fill="none" strokeWidth="8" />
      <path d="M12 6 V40 M36 6 V40" fill="none" stroke={R} strokeWidth="3.5" />
      <path d="M1 22 C6 20 10 14 12 8 C18 26 30 26 36 8 C38 14 42 20 47 22" fill="none" strokeWidth="2.8" />
      <path d="M18 20 V28 M24 23 V28 M30 20 V28" fill="none" strokeWidth="2.2" />
      <rect x="1" y="27" width="46" height="6" fill={Y} strokeWidth="2.6" />
    </>
  ),
  tree: (
    <>
      <path d="M20 28 H28 V45 H20 Z" fill="#B4703A" />
      <path d="M24 2 C33 2 38 8 37 14 C44 16 45 27 36 30 C30 34 18 34 12 30 C3 27 4 16 11 14 C10 8 15 2 24 2 Z" fill={G} />
      <circle cx="17" cy="19" r="2.6" fill={R} strokeWidth="1.8" />
      <circle cx="30" cy="14" r="2.6" fill={R} strokeWidth="1.8" />
      <circle cx="29" cy="25" r="2.6" fill={R} strokeWidth="1.8" />
    </>
  ),
  comet: (
    <>
      <path d="M22 18 L43 3 L34 18 L46 16 L33 28 Z" fill={Y} />
      <circle cx="17" cy="31" r="14" fill="#9B7BE8" />
      <circle cx="12" cy="28" r="3.2" fill="#6938CF" strokeWidth="1.8" />
      <circle cx="21" cy="36" r="3.8" fill="#6938CF" strokeWidth="1.8" />
      <circle cx="21" cy="25" r="2" fill="#6938CF" stroke="none" />
    </>
  ),
  cloud: (
    <>
      <circle cx="33" cy="15" r="9" fill={Y} />
      <path d="M13 41 C4 41 1 34 4 29 C6 25 10 24 13 25 C15 17 28 15 31 25 C39 23 45 28 43 35 C42 39 39 41 34 41 Z" fill={W} />
      <path d="M12 33 C14 30 17 30 19 31" fill="none" stroke="#9FD8F5" strokeWidth="3" />
    </>
  ),
  cup: (
    <>
      <path d="M12 8 H4 C4 18 8 23 14 23 M36 8 H44 C44 18 40 23 34 23" fill="none" />
      <path d="M11 3 H37 V16 C37 26 32 31 24 31 C16 31 11 26 11 16 Z" fill={Y} />
      <polygon points="27,7 18,17.5 23,17.5 21,26 30,14.5 25,14.5" fill={R} strokeWidth="1.8" />
      <path d="M21 31 H27 V37 H21 Z" fill={Y} />
      <rect x="11" y="37" width="26" height="8" rx="2" fill={P} />
    </>
  ),
  wings: (
    <>
      <path d="M20 26 C16 14 8 10 1 12 C2 18 4 21 7 22 C5 23 5 26 9 29 C8 31 11 35 19 35 Z M28 26 C32 14 40 10 47 12 C46 18 44 21 41 22 C43 23 43 26 39 29 C40 31 37 35 29 35 Z" fill={W} />
      <path d="M24 8 L34 12 V24 C34 32 30 37 24 41 C18 37 14 32 14 24 V12 Z" fill={B} />
      <polygon points="26.5,14 18.5,24.5 23.5,24.5 21.5,33 30,21.5 25,21.5" fill={Y} strokeWidth="2" />
    </>
  ),
  robot: (
    <>
      <path d="M24 10 V4" fill="none" />
      <circle cx="24" cy="4" r="3" fill={R} strokeWidth="2.4" />
      <path d="M6 22 H2 V32 H6 M42 22 H46 V32 H42" fill={B} strokeWidth="2.6" />
      <rect x="7" y="10" width="34" height="33" rx="7" fill="#9FB0D8" />
      <rect x="12" y="17" width="24" height="10" rx="4" fill="#1D243B" strokeWidth="2.4" />
      <circle cx="19" cy="22" r="2.6" fill={R} stroke="none" />
      <circle cx="29" cy="22" r="2.6" fill={R} stroke="none" />
      <path d="M15 35 H33 M20 32.5 V37.5 M24 32.5 V37.5 M28 32.5 V37.5" fill="none" strokeWidth="2.2" />
    </>
  ),
  loop: (
    <>
      <path d="M3 41 C16 43 38 40 38 23 C38 12 30 7 23 8 C14 9 11 18 15 24 C20 31 31 28 32 20" fill="none" strokeWidth="9" />
      <path d="M3 41 C16 43 38 40 38 23 C38 12 30 7 23 8 C14 9 11 18 15 24 C20 31 31 28 32 20" fill="none" stroke={B} strokeWidth="4" />
      <path d="M24 21 L33 8 L41 21 Z" fill={Y} />
    </>
  ),
  page: (
    <>
      <rect x="7" y="3" width="34" height="42" rx="3" fill={W} />
      <rect x="11" y="7" width="26" height="14" fill={B} strokeWidth="2.2" />
      <rect x="11" y="24" width="11" height="17" fill={Y} strokeWidth="2.2" />
      <rect x="25" y="24" width="12" height="17" fill={R} strokeWidth="2.2" />
      <polygon points="26,8.5 20,15 24,15 22.5,19.5 29,13 25,13" fill={Y} strokeWidth="1.4" />
      <circle cx="16.5" cy="31" r="2.6" fill={K} stroke="none" />
    </>
  ),
  bolts: (
    <>
      <polygon points="17,4 4,23 12,23 9,40 25,17 16,17" fill={Y} />
      <polygon points="37,8 24,27 32,27 29,44 45,21 36,21" fill={R} />
    </>
  ),
  city: (
    <>
      <circle cx="35" cy="11" r="7" fill={Y} />
      <path d="M3 45 V23 H14 V45 Z M31 45 V26 H45 V45 Z" fill={B} />
      <path d="M13 45 V12 L22 4 L31 12 V45 Z" fill={P} />
      <path d="M18 17 H26 M18 24 H26 M18 31 H26 M7 29 H10 M7 36 H10 M36 32 H40 M36 38 H40" fill="none" stroke={Y} strokeWidth="3" />
    </>
  ),
  crown: (
    <>
      <polygon points="4,38 3,13 15,24 24,6 33,24 45,13 44,38" fill={Y} />
      <rect x="4" y="36" width="40" height="8" rx="2" fill={R} />
      <circle cx="24" cy="27" r="3.5" fill={B} strokeWidth="2.2" />
      <circle cx="24" cy="6" r="3" fill={W} strokeWidth="2.2" />
      <circle cx="3.5" cy="13" r="2.6" fill={W} strokeWidth="2.2" />
      <circle cx="44.5" cy="13" r="2.6" fill={W} strokeWidth="2.2" />
    </>
  ),
}

/** Drawn picture of a collectible card (replaces the emoji of `BADGES`). */
export function BadgeArt({ type, className = 'h-14 w-14' }: { type: string; className?: string }) {
  return (
    <svg
      viewBox="-1 -1 50 50"
      className={className}
      aria-hidden="true"
      stroke={K}
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {GLYPHS[BADGE_GLYPH[type] ?? 'medal']}
    </svg>
  )
}
