/**
 * Central art manifest for Hero Fuel Season 1 (all 7 enemies + all 6 unique bosses).
 * All assets live under `public/assets/` and resolve through `artUrl(name)`
 * so Vite's `BASE_URL` works identically locally and on GitHub Pages.
 */
export const ART_MANIFEST = {
  'loek-held': { path: 'assets/hero/loek-held.svg', alt: 'Loek de stripheld', width: 225, height: 350 },
  'flits-hero': { path: 'assets/game/ch1/flits-hero.webp', alt: 'Flits de stripheld', width: 247, height: 384 },
  'vonk-kruiper': { path: 'assets/game/ch1/vonk-kruiper.webp', alt: 'Vonk-Kruiper kortsluit-bot', width: 192, height: 192 },
  'knetter-wolk': { path: 'assets/game/ch1/knetter-wolk.webp', alt: 'Knetter-Wolk stormwolk', width: 212, height: 192 },
  'meeuw-drone': { path: 'assets/game/ch1/meeuw-drone.webp', alt: 'Meeuw-Drone', width: 222, height: 134 },
  'sproei-bot': { path: 'assets/game/ch1/sproei-bot.webp', alt: 'Sproei-Bot', width: 148, height: 235 },
  'kometen-bot': { path: 'assets/game/ch1/kometen-bot.webp', alt: 'Kometen-Bot', width: 192, height: 192 },
  'donder-wolk': { path: 'assets/game/ch1/donder-wolk.webp', alt: 'Donder-Wolk', width: 192, height: 192 },
  'schaduw-bot': { path: 'assets/game/ch1/schaduw-bot.webp', alt: 'Schaduw-Bot', width: 200, height: 224 },
  'boss-mega-vonk': { path: 'assets/game/ch1/boss-mega-vonk.webp', alt: 'Eindbaas Mega-Vonk', width: 256, height: 256 },
  'boss-anker-bot': { path: 'assets/game/ch1/boss-anker-bot.webp', alt: 'Eindbaas Anker-Bot', width: 199, height: 228 },
  'boss-storm-sproeier': { path: 'assets/game/ch1/boss-storm-sproeier.webp', alt: 'Eindbaas Storm-Sproeier', width: 236, height: 230 },
  'boss-komeet-krak': { path: 'assets/game/ch1/boss-komeet-krak.webp', alt: 'Eindbaas Komeet-Krak', width: 256, height: 256 },
  'boss-donder-reus': { path: 'assets/game/ch1/boss-donder-reus.webp', alt: 'Eindbaas Donder-Reus', width: 256, height: 256 },
  'boss-dr-duister': { path: 'assets/game/ch1/boss-dr-duister.webp', alt: 'Eindbaas Dr. Duister', width: 244, height: 256 },
} as const

export type ArtName = keyof typeof ART_MANIFEST

export function artUrl(name: ArtName): string {
  const base = import.meta.env.BASE_URL || '/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  return `${normalizedBase}${ART_MANIFEST[name].path}`
}
