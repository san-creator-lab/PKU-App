import { useMemo } from 'react'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { cardProgress, cardStats, type CardProgress } from '@/lib/cards'
import { todayISO, toISODate } from '@/lib/dates'
import { BADGES, type BadgeDef } from '@/lib/gamification'

export interface BookCard {
  badge: BadgeDef
  earnedAt: string | null
  isNew: boolean
  progress: CardProgress | null
}

export interface CardBookData {
  groups: Array<{ title: string; cards: BookCard[] }>
  earned: number
  total: number
  find: (type: string) => BookCard | undefined
}

/** All cards of the hero, in three readable groups. */
export function useCardBook(): CardBookData {
  const badges = useAppStore((s) => s.badges)
  const entries = useAppStore((s) => s.entries)
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const hero = heroProfileOf({ familyProfiles, myProfile })

  return useMemo(() => {
    const today = todayISO()
    const stats = hero ? cardStats(hero, entries, today) : null
    const earnedAt = new Map(
      badges.filter((b) => b.profile_id === hero?.id).map((b) => [b.badge_type, b.earned_at]),
    )
    const all = BADGES.map((badge): BookCard => {
      const at = earnedAt.get(badge.type) ?? null
      return {
        badge,
        earnedAt: at,
        isNew: at !== null && toISODate(new Date(at)) === today,
        progress: at || !stats ? null : cardProgress(badge.type, stats),
      }
    })
    const earned = all
      .filter((c) => c.earnedAt)
      .sort((a, b) => (b.earnedAt ?? '').localeCompare(a.earnedAt ?? ''))
    const ratio = (c: BookCard) => (c.progress ? c.progress.current / c.progress.target : 0)
    const near = all
      .filter((c) => !c.earnedAt && ratio(c) > 0)
      .sort((a, b) => ratio(b) - ratio(a))
      .slice(0, 5)
    const rest = all.filter((c) => !c.earnedAt && !near.includes(c))
    return {
      groups: [
        { title: 'Verdiend', cards: earned },
        { title: 'Bijna binnen', cards: near },
        { title: 'Nog te vinden', cards: rest },
      ].filter((g) => g.cards.length > 0),
      earned: earned.length,
      total: BADGES.length,
      find: (type) => all.find((c) => c.badge.type === type),
    }
  }, [badges, entries, hero])
}
