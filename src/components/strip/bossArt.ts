import type { ArtName } from '@/assets/manifest'

const BOSS_ART: Record<string, ArtName> = {
  stroomhuis: 'boss-mega-vonk',
  havenbrug: 'boss-anker-bot',
  parkweide: 'boss-storm-sproeier',
  kometenplein: 'boss-komeet-krak',
  wolkenpiek: 'boss-donder-reus',
  toren_duister: 'boss-dr-duister',
}

export function bossArt(chapterId: string): ArtName | undefined {
  return BOSS_ART[chapterId]
}
