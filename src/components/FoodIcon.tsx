import type { ReactNode } from 'react'
import { foodGlyph, type FoodGlyph } from '@/lib/foodGlyph'

/**
 * Hand-drawn comic food pictures (32×32, ink outline). They replace the
 * platform emoji on food tiles and rows, so every device shows the same art.
 */

const INK = '#141414'

function P({ d, f = 'none', w = 2.2 }: { d: string; f?: string; w?: number }) {
  return (
    <path d={d} fill={f} stroke={INK} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" />
  )
}
function C({ x, y, r, f, w = 2.2 }: { x: number; y: number; r: number; f: string; w?: number }) {
  return <circle cx={x} cy={y} r={r} fill={f} stroke={w ? INK : 'none'} strokeWidth={w} />
}
/** Soft highlight without outline. */
function H({ d }: { d: string }) {
  return <path d={d} fill="none" stroke="#FFFFFF" strokeOpacity=".75" strokeWidth="2.2" strokeLinecap="round" />
}

const GLYPHS: Record<FoodGlyph, ReactNode> = {
  apple: (
    <>
      <P d="M16 10c-4-3-10-1-10 6 0 6 4 11 7 11 1.5 0 1.8-.8 3-.8s1.5.8 3 .8c3 0 7-5 7-11 0-7-6-9-10-6z" f="#E5342F" />
      <P d="M16 10c0-3 1-5 3-6" />
      <P d="M18 7c2-3 5-3 6-2-1 2-4 3-6 2z" f="#2ECC71" w={1.8} />
      <H d="M10 14c.3-1.5 1.2-2.3 2.3-2.6" />
    </>
  ),
  pear: (
    <>
      <P d="M16 8c-3 0-4 2-4 5 0 3-5 4-5 9 0 4 4 6 9 6s9-2 9-6c0-5-5-6-5-9 0-3-1-5-4-5z" f="#A6D84A" />
      <P d="M16 8c0-2 .8-3 2-4" />
      <H d="M11 21c0-1.5.8-2.5 1.8-3.2" />
    </>
  ),
  banana: (
    <>
      <P d="M7 5c-1 10 5 20 18 20 1.5 0 2.5-2 1.5-3C18 21 12 14 11 5c-.5-1.5-3.5-1.5-4 0z" f="#FFD60A" />
      <P d="M7 5l1-2h2l1 2" f="#8A6A2A" w={1.8} />
      <P d="M11 14c2.5 5 6 7.5 11 8.5" w={1.5} />
    </>
  ),
  strawberry: (
    <>
      <P d="M16 28C10 25 5 18 6 12c.5-3 4-4 10-4s9.5 1 10 4c1 6-4 13-10 16z" f="#E5342F" />
      <P d="M8 9c3 0 4 2 8 2s5-2 8-2c-1.5-3-5-3-6.5-2.5L16 4l-1.5 2.5C13 6 9.5 6 8 9z" f="#2ECC71" w={2} />
      <path d="M12 15v1.5M20 15v1.5M16 18v1.5M12.5 21v1.5M19.5 21v1.5" stroke="#FFF3B0" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  grapes: (
    <>
      <C x={11} y={13} r={4} f="#8B5CF6" />
      <C x={20} y={13} r={4} f="#8B5CF6" />
      <C x={15.5} y={19} r={4} f="#A078FA" />
      <C x={8.5} y={20} r={4} f="#8B5CF6" />
      <C x={22.5} y={20} r={4} f="#8B5CF6" />
      <C x={15.5} y={25} r={4} f="#8B5CF6" />
      <P d="M16 11c0-3 .5-5 2-7M18 5c3-2 6 0 6 2-2 1.5-5 1-6-2z" f="#2ECC71" w={1.8} />
    </>
  ),
  citrus: (
    <>
      <C x={16} y={17} r={10.5} f="#FF9F1C" />
      <C x={16} y={17} r={6.8} f="#FFD27A" w={0} />
      <path d="M16 10.5v13M10 14l12 6.5M22 14l-12 6.5" stroke="#FF9F1C" strokeWidth="1.8" />
      <P d="M17 6c1-3 4-4 6-3 0 2-3 4-6 3z" f="#2ECC71" w={1.8} />
    </>
  ),
  melon: (
    <>
      <P d="M4 12c0 9 5.5 15 12 15s12-6 12-15z" f="#2ECC71" />
      <path d="M7 13.2c.3 6 4 10.3 9 10.3s8.7-4.3 9-10.3z" fill="#FF5C5C" />
      <path d="M12 16v1.8M16 18.5v1.8M20 16v1.8" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
      <P d="M4 12h24" />
    </>
  ),
  kiwi: (
    <>
      <C x={16} y={16} r={11} f="#8A5A2B" />
      <C x={16} y={16} r={8.2} f="#8BD346" w={0} />
      <C x={16} y={16} r={2.8} f="#F6F3C4" w={0} />
      <path d="M16 10.5v1.2M16 20.3v1.2M10.5 16h1.2M20.3 16h1.2M12.2 12.2l.8.8M19 19l.8.8M19.8 12.2l-.8.8M12.2 19.8l.8-.8" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  pineapple: (
    <>
      <P d="M16 12c-5 0-8 3-8 8s3 9 8 9 8-4 8-9-3-8-8-8z" f="#FFC21A" />
      <path d="M10 16l11 10M22 16L11 26M9 21l7 7M23 21l-7 7" stroke="#B87400" strokeWidth="1.5" />
      <P d="M16 12c-4-1-6-4-6-7 2 0 3 1 4 2 0-2 1-4 2-5 1 1 2 3 2 5 1-1 2-2 4-2 0 3-2 6-6 7z" f="#2ECC71" w={2} />
    </>
  ),
  peach: (
    <>
      <P d="M16 9c-6-3-11 1-11 8 0 6 5 10 11 10s11-4 11-10c0-7-5-11-11-8z" f="#FFA45C" />
      <P d="M16 9c-3 4-3 9 0 13" w={1.8} />
      <P d="M16 9c1-4 5-6 8-5 0 3-4 6-8 5z" f="#2ECC71" w={1.8} />
      <H d="M21 13c1.3.6 2.2 1.7 2.4 3" />
    </>
  ),
  cherry: (
    <>
      <P d="M10 20C11 12 16 6 23 4M22 21C22 14 22 9 23 4" w={2} />
      <C x={10} y={22} r={5.5} f="#D92B2A" />
      <C x={22} y={23} r={5.5} f="#D92B2A" />
      <P d="M23 4c-4-1-7 0-8 3 3 1 6 0 8-3z" f="#2ECC71" w={1.8} />
      <H d="M8 20.5c.4-.7 1-1 1.7-1.1" />
    </>
  ),
  blueberry: (
    <>
      <C x={11} y={12} r={6} f="#4C6FFF" />
      <C x={21} y={15} r={6} f="#3C5BE0" />
      <C x={13} y={22} r={6} f="#3C5BE0" />
      <path d="M9.5 11l1.5 1.5 1.5-1.5M19.5 14l1.5 1.5 1.5-1.5M11.5 21l1.5 1.5 1.5-1.5" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  carrot: (
    <>
      <P d="M20 12c-3-3-7-2-8 1L5 27l14-7c3-1 4-5 1-8z" f="#FF8A1F" />
      <path d="M13 17l2.5 2M11 21l2 1.5" stroke={INK} strokeWidth="1.7" strokeLinecap="round" />
      <P d="M19.5 12.5C19 9 20 6 22 5c1 1 1 3 .5 4.5C24 8 26 7.5 27.5 8.5c-.5 2.5-4 4.5-8 4z" f="#2ECC71" w={2} />
    </>
  ),
  tomato: (
    <>
      <P d="M16 9C9 6 4 11 5 18c1 6 6 9 11 9s10-3 11-9c1-7-4-12-11-9z" f="#EF3B36" />
      <P d="M16 9c-2-1-5 0-6 2 2 .5 3 0 4 1 .5 1 1 2 2 2.5 1-.5 1.5-1.5 2-2.5 1-1 2-.5 4-1-1-2-4-3-6-2zM16 9V5" f="#2ECC71" w={1.8} />
      <H d="M9 17c0-1.2.3-2.2 1-3" />
    </>
  ),
  cucumber: (
    <>
      <P d="M7 25c-3-3-2-7 1-10L17 6c3-3 6-3 8.5-.5S28 11 25 14l-9 9c-3 3-6.5 4.5-9 2z" f="#2FA84F" />
      <path d="M13 13l1.5 1.5M17 11l1.5 1.5M11 18l1.5 1.5M20 14l1 1M15 18l1 1" stroke="#C8F2A8" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  pepper: (
    <>
      <P d="M16 11c-3-3-10-2-10 5 0 6 3 11 6 11 2 0 2.5-1 4-1s2 1 4 1c3 0 6-5 6-11 0-7-7-8-10-5z" f="#FFC21A" />
      <P d="M16 12v8" w={1.7} />
      <P d="M16 11c-.5-3 0-5-2-7h4c1 2 .5 4-2 7z" f="#2ECC71" w={2} />
    </>
  ),
  leaf: (
    <>
      <P d="M16 28C8 28 4 23 5 17c-2-3 0-6 3-6 0-4 4-6 8-5 4-1 8 1 8 5 3 0 5 3 3 6 1 6-3 11-11 11z" f="#7ED957" />
      <P d="M16 28V13M16 20l-5-4M16 23l5-5M16 17l3.5-3.5" w={1.8} />
    </>
  ),
  broccoli: (
    <>
      <P d="M13 18h6l1 9c-2 1.5-6 1.5-8 0z" f="#B8E986" />
      <P d="M9 20c-5 0-6-6-2-8 0-5 5-7 9-5 4-2 9 0 9 5 4 2 3 8-2 8-2 1.5-4 1.5-7 .5-3 1-5 1-7-.5z" f="#2FA84F" />
      <path d="M11 13c.8-1.2 2-1.5 3-1M18 15c.8-1.2 2-1.5 3-1" fill="none" stroke="#9BE57E" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  mushroom: (
    <>
      <P d="M12 17h8l1 8c0 2-2 3-5 3s-5-1-5-3z" f="#FFF3D6" />
      <P d="M4 16C4 9 9 5 16 5s12 4 12 11c0 2-4 3-12 3S4 18 4 16z" f="#C98B52" />
      <path d="M11 11h2M18 9h2.5M21 14h2" stroke="#FFE9C4" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  beans: (
    <>
      <P d="M5 9c4 11 11 17 21 18 2 0 2-3 0-4C18 21 12 15 9 7 8 5 4 6 5 9z" f="#59C24A" />
      <path d="M10.5 14.5l.6.8M14 18.5l.8.7M18.5 21.8l1 .5" stroke="#E6FFD0" strokeWidth="2.6" strokeLinecap="round" />
      <P d="M16 5c2 8 6 12 12 14" w={2} />
    </>
  ),
  corn: (
    <>
      <P d="M16 4c-4 0-6 5-6 11s2 10 6 10 6-4 6-10-2-11-6-11z" f="#FFD60A" />
      <path d="M12 11h8M11 15h10M11 19h10M14 6v17M18 6v17" stroke="#C98F00" strokeWidth="1.3" />
      <P d="M16 29C9 29 6 23 7 14c5 2 8 7 9 15zM16 29c7 0 10-6 9-15-5 2-8 7-9 15z" f="#2ECC71" />
    </>
  ),
  root: (
    <>
      <P d="M16 11c-7 0-11 3-10 8 1 5 6 6 8 9 .6 1 1.4 1 2 0 .6 1 1.4 1 2 0 2-3 7-4 8-9 1-5-3-8-10-8z" f="#C2477F" />
      <P d="M16 11c-1-4-4-6-7-6 0 4 3 6 7 6zM16 11c1-4 4-6 7-6 0 4-3 6-7 6z" f="#2ECC71" w={2} />
      <H d="M10 18c.3-1.3 1.2-2 2.4-2.4" />
    </>
  ),
  avocado: (
    <>
      <P d="M16 4c-4 0-5 5-7 9-3 6-2 15 7 15s10-9 7-15c-2-4-3-9-7-9z" f="#2F8F46" />
      <path d="M16 7.5c-2.3 0-3.3 4-5 7.3-2 4.5-1.2 10 5 10s7-5.5 5-10c-1.7-3.3-2.7-7.3-5-7.3z" fill="#DDF29A" />
      <C x={16} y={19.5} r={3.8} f="#9A5B2C" w={1.8} />
    </>
  ),
  potato: (
    <>
      <P d="M7 13c3-6 9-8 14-6 6 2 8 8 5 13-3 6-9 8-14 6-7-2-8-8-5-13z" f="#D9A860" />
      <path d="M13 13h1.5M19 11h1.5M20 18h1.5M13 20h1.5" stroke="#8A5A2B" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  fries: (
    <>
      <P d="M9 15V6h3v9M12 15V4h4v11M16 15V6h3v9M19 15V5h4v10" f="#FFD60A" w={2} />
      <P d="M6 13c3 3 17 3 20 0l-3 15H9z" f="#E5342F" />
      <path d="M13 20l3 3.5 3-3.5" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
    </>
  ),
  chips: (
    <>
      <P d="M7 5h18l-1.5 4 1.5 15-1 4H8l-1-4 1.5-15z" f="#00A8E8" />
      <P d="M7 5h18l-1.5 4h-15z" f="#FFFFFF" w={2} />
      <P d="M11 19c0-3 2-5 5-5s5 2 5 4c0 3-2 5-5 5s-5-1-5-4z" f="#FFD60A" w={1.9} />
    </>
  ),
  popcorn: (
    <>
      <P d="M8 13c-4 0-4-5 0-5 0-4 5-5 7-2 2-3 8-2 8 2 5 0 5 5 1 5z" f="#FFF1B8" />
      <P d="M7 13h18l-2.5 15h-13z" f="#FFFFFF" />
      <path d="M11.5 14.5l1 12h2.5l-.4-12zM17.5 14.5l-.4 12h2.5l1.2-12z" fill="#E5342F" />
      <P d="M7 13h18l-2.5 15h-13z" />
    </>
  ),
  popsicle: (
    <>
      <P d="M14 23h4v5c0 2-4 2-4 0z" f="#E8C48A" w={2} />
      <P d="M9 11c0-5 3-8 7-8s7 3 7 8v11c0 1-1 2-2 2H11c-1 0-2-1-2-2z" f="#FF6B9A" />
      <path d="M10.2 14h11.6v7.5c0 .8-.6 1.3-1.3 1.3h-9c-.7 0-1.3-.5-1.3-1.3z" fill="#FFD60A" />
      <P d="M13 9v8M19 9v8" w={1.7} />
    </>
  ),
  icecream: (
    <>
      <P d="M9 15h14l-7 14z" f="#E8B36A" />
      <path d="M12 17l5 7M20 17l-5 7" stroke={INK} strokeWidth="1.4" />
      <P d="M8 15c-3-1-2-5 1-5 0-4 3-7 7-7s7 3 7 7c3 0 4 4 1 5-2 1-3-.5-4 0s-2 1.5-4 1-2-1-4-1-2 .8-4 0z" f="#FFC4DA" />
      <H d="M12.5 8c.7-1.2 1.7-1.7 2.8-1.9" />
    </>
  ),
  lolly: (
    <>
      <P d="M16 18v11" w={3} />
      <C x={16} y={11} r={8.5} f="#FF6B9A" />
      <path d="M16 11c0-2 3-2 3 .5S16 15 13.5 13.5 12 7 16 6.5s6.5 3 6 6" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  candy: (
    <>
      <P d="M10 13L3 9l1 7-1 7 7-4zM22 13l7-4-1 7 1 7-7-4z" f="#FFD60A" />
      <C x={16} y={16} r={7} f="#E5342F" />
      <path d="M12.5 13c3 0 5.5 2 6.5 5.5M16 10.5c2.5.5 4.5 2.3 5.5 4.5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  cookie: (
    <>
      <P d="M16 5c1 3 3 4 5 3.5.5 3 3 4.5 6 4.5 1 8-4 14-11 14S5 22 5 16 10 5 16 5z" f="#D99A4E" />
      <C x={12} y={13} r={1.9} f="#5A3416" w={0} />
      <C x={18} y={16} r={1.9} f="#5A3416" w={0} />
      <C x={12} y={20} r={1.9} f="#5A3416" w={0} />
      <C x={20} y={22} r={1.7} f="#5A3416" w={0} />
    </>
  ),
  cracker: (
    <>
      <C x={16} y={16} r={11} f="#F3D9A0" />
      <path d="M12 11h.01M17 10h.01M21 13h.01M10 16h.01M15 15h.01M20 18h.01M12 21h.01M17 21h.01M16 25h.01" stroke="#A9762E" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  bread: (
    <>
      <P d="M8 13c-4-1-4-8 3-8h10c7 0 7 7 3 8v12c0 1-1 2-2 2H10c-1 0-2-1-2-2z" f="#C9853C" />
      <path d="M10.5 12c-3-.8-2.5-4.5 1-4.5h9c3.5 0 4 3.7 1 4.5v12h-11z" fill="#FBE6B8" />
    </>
  ),
  baguette: (
    <>
      <P d="M5 27c-3-3-2-6 1-9L18 6c3-3 6-4 9-1s2 6-1 9L14 26c-3 3-6 4-9 1z" f="#E0A050" />
      <path d="M10 17l4 3M14.5 12.5l4 3M19 8l4 3" stroke="#FFF0C8" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  pancake: (
    <>
      <P d="M4 22c0 3 5 5 12 5s12-2 12-5v-3H4z" f="#D99A4E" />
      <P d="M4 18c0 3 5 5 12 5s12-2 12-5-5-5-12-5-12 2-12 5z" f="#F2C078" />
      <P d="M12 10h7l2 6-3 1v4c-1 1-2 1-2-1v-3l-6-1z" f="#FFD60A" w={2} />
    </>
  ),
  bowl: (
    <>
      <P d="M7 15c0-5 4-8 9-8s9 3 9 8z" f="#FFFFFF" />
      <path d="M12 12h.01M16 10h.01M20 12h.01M14 14h.01M18 14h.01" stroke="#C9BFA0" strokeWidth="2.4" strokeLinecap="round" />
      <P d="M3 15h26c0 7-5 12-10 12h-6C8 27 3 22 3 15z" f="#00A8E8" />
      <H d="M8 20c.6 1.7 1.7 2.9 3.2 3.6" />
    </>
  ),
  pasta: (
    <>
      <P d="M6 15c0-3 2-4 4-4 0-3 4-4 6-2 2-2 6-1 6 2 2 0 4 1 4 4z" f="#FFD27A" />
      <path d="M10 14c1-2 4-2 5 0M16 13c1-2 4-2 5 0" fill="none" stroke="#C98F00" strokeWidth="1.6" strokeLinecap="round" />
      <C x={16} y={9} r={3} f="#E5342F" w={2} />
      <P d="M3 15h26c0 7-5 12-10 12h-6C8 27 3 22 3 15z" f="#2ECC71" />
    </>
  ),
  soup: (
    <>
      <path d="M12 4c-1.5 2 1.5 3 0 5.5M18 4c-1.5 2 1.5 3 0 5.5" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <P d="M3 14h26c0 8-5 13-10 13h-6C8 27 3 22 3 14z" f="#FFFFFF" />
      <P d="M3 14c0-2 6-3 13-3s13 1 13 3-6 3-13 3-13-1-13-3z" f="#FF7A3D" />
    </>
  ),
  pizza: (
    <>
      <P d="M4 9c7-5 17-5 24 0L16 29z" f="#FFD27A" />
      <P d="M4 9c7-5 17-5 24 0l-2 3.5c-6-4-14-4-20 0z" f="#D99A4E" />
      <C x={13} y={16} r={2.3} f="#E5342F" w={1.6} />
      <C x={19} y={17} r={2.3} f="#E5342F" w={1.6} />
      <C x={16} y={23} r={2} f="#E5342F" w={1.6} />
    </>
  ),
  wrap: (
    <>
      <P d="M5 20c2-3 4-1 5-4 3 1 4-3 6-1 3-2 4 2 6 1 1 3 3 1 5 4z" f="#7ED957" w={2} />
      <P d="M3 23C3 14 9 9 16 9s13 5 13 14c-2 2-24 2-26 0z" f="#F3D08A" />
      <path d="M10 17h.01M16 14h.01M21 18h.01M14 20h.01" stroke="#B87A2A" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  glass: (
    <>
      <P d="M8 5h16l-2 22H10z" f="#FFFFFF" />
      <path d="M9.7 12.5h12.6L21 25.8H11z" fill="#8FDBFA" />
      <P d="M8 5h16l-2 22H10z" />
      <H d="M13 16v5" />
    </>
  ),
  juice: (
    <>
      <P d="M17 9V4l5-1" w={2.2} />
      <P d="M8 9h16v18c0 1-1 1.5-1.5 1.5h-13C9 28.5 8 28 8 27z" f="#FFB03A" />
      <path d="M9.2 10.2h13.6v4H9.2z" fill="#FFFFFF" />
      <C x={16} y={20.5} r={3.8} f="#E5342F" w={1.9} />
    </>
  ),
  soda: (
    <>
      <P d="M17 9l1-6 5-1" w={2.2} />
      <P d="M8 11h16l-2 17H10z" f="#E5342F" />
      <P d="M7 8h18v4H7z" f="#FFFFFF" />
      <path d="M10 18h12l-.5 4h-11z" fill="#FFFFFF" />
    </>
  ),
  tea: (
    <>
      <path d="M12 3.5c-1.5 2 1.5 3 0 5M17 3.5c-1.5 2 1.5 3 0 5" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <P d="M23 14c6-1 6 8-1 8" w={2.4} />
      <P d="M5 12h18v8c0 4-3 7-7 7h-4c-4 0-7-3-7-7z" f="#FFFFFF" />
      <path d="M6.5 13.3h15v3h-15z" fill="#D98A3C" />
    </>
  ),
  carton: (
    <>
      <P d="M9 12l3-6h8l3 6v16H9z" f="#FFFFFF" />
      <P d="M12 6V3h8v3zM9 12h14" f="#00A8E8" w={2} />
      <path d="M10.2 18c2-1.5 4 1.5 6 0s4 1.5 5.7 0v8.8H10.2z" fill="#8FDBFA" />
    </>
  ),
  coconut: (
    <>
      <C x={16} y={16} r={11} f="#7A4A22" />
      <C x={16} y={16} r={7.8} f="#FFFFFF" w={0} />
      <C x={16} y={16} r={4.2} f="#DDF3FB" w={0} />
      <path d="M8 9.5l-2-1.5M24 9.5l2-1.5M16 5V3" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  dessert: (
    <>
      <P d="M7 13h18l-2.5 14h-13z" f="#FF6B9A" />
      <P d="M6 9h20v4H6z" f="#FFFFFF" />
      <path d="M11 18c1.5-1.3 3 1.3 5 0s3.5 1.3 5 0" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      <P d="M19 9l4-6" w={2.4} />
    </>
  ),
  jar: (
    <>
      <P d="M7 12c0-2 1-3 3-3h12c2 0 3 1 3 3v13c0 2-1 3-3 3H10c-2 0-3-1-3-3z" f="#E5342F" />
      <P d="M9 4h14v5H9z" f="#FFD60A" />
      <path d="M10 15h12v7H10z" fill="#FFFFFF" />
      <path d="M13 18.5h6" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  honey: (
    <>
      <P d="M7 13c0-2 1-3 3-3h12c2 0 3 1 3 3v12c0 2-1 3-3 3H10c-2 0-3-1-3-3z" f="#FFB31A" />
      <P d="M9 5h14v5H9z" f="#8A5A2B" />
      <P d="M16 14l4 2.5v4.5L16 23.5 12 21v-4.5z" f="#FFE58A" w={1.9} />
    </>
  ),
  sprinkles: (
    <>
      <P d="M8 11h16l-1 17H9z" f="#FFFFFF" />
      <P d="M9 5h14l1 6H8z" f="#8B5CF6" />
      <path d="M12 16l2 1M18 15l1.5 1.5M15 20l2-1M12 23l1.5-1.5M19 21l1.5 1.5M16 24.5h2" stroke="#E5342F" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M20 18.5l-1.5.8M12 19.5h1.5M14.5 14l1.2.8" stroke="#00A8E8" strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  chocolate: (
    <>
      <P d="M7 4h18v13H7z" f="#7A4320" />
      <path d="M13 5v11M19 5v11M8 10.5h16" stroke="#4A2510" strokeWidth="1.8" />
      <P d="M6 15l3 2 3-2 4 2 4-2 3 2 3-2v13H6z" f="#E5342F" />
      <path d="M10 22.5h12" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  butter: (
    <>
      <P d="M4 24h24l-2 4H6z" f="#FFFFFF" />
      <P d="M6 14l6-5h14v11l-4 4H6z" f="#FFE36B" />
      <P d="M6 14h15v10M21 14l5-5" w={2} />
    </>
  ),
  cheese: (
    <>
      <P d="M4 17L20 6c5 0 8 4 8 9v11H4z" f="#FFC93C" />
      <P d="M4 17h24" w={2} />
      <C x={11} y={21.5} r={2} f="#E09A00" w={1.6} />
      <C x={20} y={22} r={2.4} f="#E09A00" w={1.6} />
    </>
  ),
  sauce: (
    <>
      <P d="M14 3h4l1 6h-6z" f="#FFFFFF" w={2} />
      <P d="M11 9h10c2 3 3 5 3 9v8c0 2-1 3-3 3H11c-2 0-3-1-3-3v-8c0-4 1-6 3-9z" f="#E5342F" />
      <C x={16} y={20} r={4} f="#FFD60A" w={1.9} />
    </>
  ),
  mayo: (
    <>
      <P d="M14 3h4l1 6h-6z" f="#00A8E8" w={2} />
      <P d="M11 9h10c2 3 3 5 3 9v8c0 2-1 3-3 3H11c-2 0-3-1-3-3v-8c0-4 1-6 3-9z" f="#FFF6D0" />
      <C x={16} y={20} r={4} f="#FFD60A" w={1.9} />
    </>
  ),
  flour: (
    <>
      <P d="M9 8c-2 6-3 12-3 18 0 1 1 2 2 2h16c1 0 2-1 2-2 0-6-1-12-3-18z" f="#F0E2BE" />
      <P d="M9 8c-1-2-1-3 0-4h14c1 1 1 2 0 4z" f="#C9853C" />
      <path d="M16 24v-9M16 18l-3-2M16 18l3-2M16 22l-3-2M16 22l3-2" stroke="#B87400" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  egg: (
    <>
      <P d="M16 4c-5 0-9 8-9 14s4 10 9 10 9-4 9-10S21 4 16 4z" f="#FFF3DC" />
      <C x={16} y={19} r={4.5} f="#FFC21A" w={1.9} />
    </>
  ),
  meat: (
    <>
      <P d="M19 5c6 0 9 4 8 9-1 6-7 9-11 8l-4 4c1 3-3 4-4 2-2 1-4-1-3-3 1-1 2-1 3 0l3-4c-3-6 1-16 8-16z" f="#C9693A" />
      <H d="M17 9.5c1.2-.8 2.5-1 3.8-.8" />
    </>
  ),
  fish: (
    <>
      <P d="M21 16l8-6v12z" f="#0088CC" />
      <P d="M3 16c4-7 14-9 20 0-6 9-16 7-20 0z" f="#6CCBF2" />
      <C x={9} y={15} r={1.6} f={INK} w={0} />
      <P d="M13.5 12c1.5 2.5 1.5 5.5 0 8" w={1.8} />
    </>
  ),
  nuts: (
    <>
      <P d="M10 6c5-3 8 2 7 5s2 4 5 6 5 8 0 10-9-1-10-5-2-3-4-5-3-9 2-11z" f="#D9A860" />
      <path d="M11 10l1.5 1.5M13 14.5l1.5 1.5M17.5 19l1.5 1.5M20 23l1 1" stroke="#8A5A2B" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  plate: (
    <>
      <C x={16} y={17} r={9.5} f="#FFFFFF" />
      <C x={16} y={17} r={5.5} f="#FFD60A" w={2} />
      <P d="M3 5v6c0 2 3 2 3 0V5M4.5 12v15M28 5c-2 2-2.5 7-.5 9v13" w={2.2} />
    </>
  ),
  star: (
    <>
      <P d="M16 3l4 8.5 9 1.2-6.6 6.3 1.7 9.2L16 23.7 7.9 28.2l1.7-9.2L3 12.7l9-1.2z" f="#FFD60A" />
    </>
  ),
  bag: (
    <>
      <P d="M6 11h20l-1.5 17h-17z" f="#2ECC71" />
      <P d="M11 14V9c0-7 10-7 10 0v5" w={2.4} />
      <H d="M10.5 18l.4 5" />
    </>
  ),
}

export function FoodGlyphIcon({ glyph, className = 'h-7 w-7' }: { glyph: FoodGlyph; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden="true">
      {GLYPHS[glyph]}
    </svg>
  )
}

export interface FoodIconProps {
  name: string
  category?: string | null
  emoji?: string | null
  /** Box edge: 'sm' 40 px (rows), 'md' 48 px (tiles), 'lg' 56 px (choice panel). */
  size?: 'sm' | 'md' | 'lg'
  tone?: 'cream' | 'yellow'
  className?: string
}

const BOX: Record<NonNullable<FoodIconProps['size']>, [string, string]> = {
  sm: ['h-10 w-10 rounded-[8px] border-2', 'h-7 w-7'],
  md: ['h-12 w-12 rounded-[9px] border-2', 'h-8 w-8'],
  lg: ['h-14 w-14 rounded-[10px] border-[3px]', 'h-10 w-10'],
}

/** Food picture in its little comic frame. */
export function FoodIcon({ name, category, emoji, size = 'sm', tone = 'cream', className = '' }: FoodIconProps) {
  const [box, art] = BOX[size]
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center border-ink ${box} ${
        tone === 'yellow' ? 'bg-comic-yellow' : 'bg-paper-warm'
      } ${className}`}
    >
      <FoodGlyphIcon glyph={foodGlyph(name, category, emoji)} className={art} />
    </span>
  )
}
