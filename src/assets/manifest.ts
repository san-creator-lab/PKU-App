/**
 * Central art manifest for Hero Fuel (M1+).
 * All custom comic-book assets live under `public/assets/` and are resolved
 * through `artUrl(name)` so Vite's `BASE_URL` (e.g. `/PKU-App/` on GitHub Pages)
 * always works cleanly offline and online.
 */
export const ART_MANIFEST = {
  'flits-hero': {
    path: 'assets/game/ch1/flits-hero.webp',
    alt: 'Flits de stripheld',
    width: 280,
    height: 384,
  },
  'vonk-kruiper': {
    path: 'assets/game/ch1/vonk-kruiper.webp',
    alt: 'Vonk-Kruiper kortsluit-bot',
    width: 192,
    height: 192,
  },
  'knetter-wolk': {
    path: 'assets/game/ch1/knetter-wolk.webp',
    alt: 'Knetter-Wolk stormwolk',
    width: 224,
    height: 192,
  },
  'boss-mega-vonk': {
    path: 'assets/game/ch1/boss-mega-vonk.webp',
    alt: 'Eindbaas Mega-Vonk',
    width: 256,
    height: 256,
  },
  'boss-dr-duister': {
    path: 'assets/game/ch1/boss-dr-duister.webp',
    alt: 'Eindbaas Dr. Duister',
    width: 256,
    height: 256,
  },
} as const

export type ArtName = keyof typeof ART_MANIFEST

export function artUrl(name: ArtName): string {
  const base = import.meta.env.BASE_URL || '/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  return `${normalizedBase}${ART_MANIFEST[name].path}`
}
