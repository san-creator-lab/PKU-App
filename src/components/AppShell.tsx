import { AnimatePresence, motion } from 'framer-motion'
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAlerts } from '@/hooks/useAlerts'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { useNow } from '@/hooks/useNow'
import { todayISO, toISODate } from '@/lib/dates'
import { parseGear, SHOP_ITEMS } from '@/lib/economy'
import { buzz } from '@/lib/haptics'
import { t } from '@/lib/i18n'
import { allMissionsClaimed, missionStates } from '@/lib/missions'
import { sfx } from '@/lib/sfx'
import { BadgeModal } from './BadgeModal'
import { Confetti } from './Confetti'
import { GameToastStack } from './GameToastStack'
import { LevelUpOverlay } from './LevelUpOverlay'
import { LootDialog } from './LootDialog'
import { NavRail } from './NavRail'
import { RewardCelebration } from './RewardCelebration'

export function AppShell() {
  const navigate = useNavigate()
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  const online = useAppStore((s) => s.online)
  const outboxPending = useAppStore((s) => s.outboxPending)
  const badgeQueue = useAppStore((s) => s.badgeQueue)
  const clearBadges = useAppStore((s) => s.clearBadges)
  const celebration = useAppStore((s) => s.celebration)
  const clearCelebration = useAppStore((s) => s.clearCelebration)
  const levelUpPending = useAppStore((s) => s.levelUpPending)
  const dismissLevelUp = useAppStore((s) => s.dismissLevelUp)
  const loot = useAppStore((s) => s.loot)
  const dismissLoot = useAppStore((s) => s.dismissLoot)
  const rewardBurst = useAppStore((s) => s.rewardBurst)
  const dismissRewardBurst = useAppStore((s) => s.dismissRewardBurst)
  const refresh = useAppStore((s) => s.refresh)
  const location = useLocation()
  useAlerts()

  // The tablet stays open on the counter: a new day closes yesterday.
  const day = toISODate(useNow(60_000))
  const openedOn = useRef(day)
  useEffect(() => {
    if (openedOn.current === day) return
    openedOn.current = day
    void refresh()
  }, [day, refresh])

  const parentMode =
    location.pathname.startsWith('/hq') || location.pathname.startsWith('/settings')

  // Parent screens stay calm: the table shows the result of a log or a drink.
  // New cards and levels wait until someone opens a hero screen.
  useEffect(() => {
    if (parentMode && rewardBurst) dismissRewardBurst()
    if (parentMode && celebration) clearCelebration()
  }, [parentMode, rewardBurst, celebration, dismissRewardBurst, clearCelebration])

  // Central modal queue: never show more than 1 modal at a time.
  // Order: 1) opened crystal or chest, 2) reward (new cards included),
  // 3) level-up, 4) cards earned elsewhere.
  const activeModal: 'loot' | 'reward' | 'levelup' | 'badge' | null = parentMode
    ? null
    : loot
      ? 'loot'
      : rewardBurst
        ? 'reward'
        : levelUpPending
          ? 'levelup'
          : badgeQueue.length > 0
            ? 'badge'
            : null

  // A new screen starts at the top, not where the previous one was scrolled to.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  // The celebration already shows new cards, so they leave the queue with it.
  const closeReward = useCallback(() => {
    clearBadges()
    dismissRewardBurst()
  }, [clearBadges, dismissRewardBurst])

  const hero = heroProfileOf({ familyProfiles, myProfile })

  const { homePips, heroPip } = useMemo(() => {
    if (!hero) return { homePips: 0, heroPip: false }
    const today = todayISO()
    const todayEntries = entries.filter((e) => e.date === today)
    const gear = parseGear(hero)
    const missions = missionStates(today, {
      entries: todayEntries,
      heroId: hero.id,
      gear,
    })

    let claimables = missions.filter((m) => m.completed && !m.claimed).length
    if (allMissionsClaimed(missions) && !gear.daily.chestOpened) claimables += 1
    if (todayEntries.length > 0 && !gear.daily.crystalOpened) claimables += 1
    const stamps = new Set(todayEntries.map((e) => e.meal_type)).size
    if (stamps >= 4 && !gear.daily.stampBonusClaimed) claimables += 1

    const coins = hero.coins ?? 0
    const canBuyNewGear = SHOP_ITEMS.some(
      (item) => !item.free && !gear.owned.includes(item.id) && coins >= item.price,
    )
    return {
      homePips: claimables,
      heroPip: canBuyNewGear || (hero.game_tokens ?? 0) >= 3,
    }
  }, [hero, entries])

  const hideMobileNav =
    location.pathname === '/scan' ||
    location.pathname === '/hq/scan' ||
    location.pathname === '/strip' ||
    location.pathname === '/strip/album'

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col lg:max-w-none lg:flex-row">
      <NavRail homePips={homePips} heroPip={heroPip} />

      <div
        className={`flex min-w-0 flex-1 flex-col ${
          parentMode ? 'lg:bg-paper-calm' : ''
        }`}
      >
        {activeModal === null && <GameToastStack />}

        <AnimatePresence>
          {(!online || outboxPending > 0) && (
            <motion.div
              initial={{ y: -40 }}
              animate={{ y: 0 }}
              exit={{ y: -40 }}
              className="sticky top-0 z-30 border-b-[3px] border-ink bg-comic-yellow px-4 py-1.5 text-center font-display text-sm font-black text-ink"
              role="status"
            >
              {!online
                ? t('common.offline')
                : `${outboxPending} ${t('common.pending')}`}
            </motion.div>
          )}
        </AnimatePresence>

        <main className={`flex-1 ${hideMobileNav ? 'pb-4' : 'pb-28'} lg:pb-6`}>
          {/* No exit animation: it would delay every tap and mount screens twice. */}
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            {/* Loading a screen must not take the shell away: a dialog that was on its
                way out would stay over the app for good. */}
            <Suspense fallback={<div className="min-h-[60dvh]" aria-busy="true" />}>
              <Outlet />
            </Suspense>
          </motion.div>
        </main>
      </div>

      {/* Comic-book bottom navigation bar (phone & portrait tablet < lg) */}
      {!hideMobileNav && (
      <nav
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t-[3px] border-ink bg-white lg:hidden"
        aria-label="Hoofdnavigatie"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 items-end px-2 pt-1.5">
          {/* 1. Basis */}
          <ComicNavTab to="/" end label={t('nav.home')} badge={homePips}>
            {(active) => (
              <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
                <polygon
                  points="14,3 3,13 6,13 6,25 22,25 22,13 25,13"
                  fill={active ? '#D92B2A' : '#FFFFFF'}
                  stroke="#141414"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
                <rect
                  x="11.5"
                  y="16"
                  width="5"
                  height="9"
                  fill={active ? '#FFD60A' : '#141414'}
                  stroke="#141414"
                  strokeWidth="2"
                />
              </svg>
            )}
          </ComicNavTab>

          {/* 2. Kaarten */}
          <ComicNavTab to="/badges" label={t('nav.badges')}>
            {(active) => (
              <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
                <rect
                  x="8"
                  y="3"
                  width="14"
                  height="19"
                  rx="2"
                  fill="#FFFFFF"
                  stroke="#141414"
                  strokeWidth="2.6"
                />
                <rect
                  x="5"
                  y="6"
                  width="14"
                  height="19"
                  rx="2"
                  fill={active ? '#FFD60A' : '#FFFFFF'}
                  stroke="#141414"
                  strokeWidth="2.8"
                />
              </svg>
            )}
          </ComicNavTab>

          {/* 3. Giant Center Raised Tilted Yellow Lightning Button */}
          <div className="flex justify-center">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92, rotate: 0 }}
              onClick={() => {
                sfx.pop()
                buzz()
                navigate(parentMode ? '/hq/log' : '/add')
              }}
              aria-label={t('nav.add')}
              className="-mt-7 mb-1 flex h-16 w-16 -rotate-3 items-center justify-center rounded-[6px] border-[3.5px] border-ink bg-comic-yellow shadow-[4px_4px_0_#141414] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#141414]"
            >
              <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
                <polygon
                  points="18,2 7,18 15,18 12,30 25,13 17,13"
                  fill="#D92B2A"
                  stroke="#141414"
                  strokeWidth="2.8"
                  strokeLinejoin="round"
                />
              </svg>
            </motion.button>
          </div>

          {/* 4. Held */}
          <ComicNavTab to="/avatar" label={t('nav.avatar')} dot={heroPip}>
            {(active) => (
              <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
                <circle
                  cx="14"
                  cy="9.5"
                  r="5"
                  fill={active ? '#FFD60A' : '#141414'}
                  stroke="#141414"
                  strokeWidth="2.5"
                />
                <path
                  d="M5 25 Q5 17 14 17 Q23 17 23 25 Z"
                  fill={active ? '#D92B2A' : '#141414'}
                  stroke="#141414"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </ComicNavTab>

          {/* 5. Ouders (Sidekick HQ) */}
          <ComicNavTab to="/hq" label={t('nav.hq')}>
            {(active) => (
              <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true">
                <circle cx="10" cy="10" r="3.8" fill={active ? '#D92B2A' : '#141414'} />
                <circle cx="19" cy="11.5" r="3.2" fill={active ? '#FFD60A' : '#141414'} stroke="#141414" strokeWidth="1.5" />
                <path
                  d="M3 24 Q3 17 10 17 Q17 17 17 24 Z"
                  fill={active ? '#D92B2A' : '#141414'}
                />
                <path
                  d="M14 24 Q14 18.5 19.5 18.5 Q25 18.5 25 24 Z"
                  fill="#141414"
                />
              </svg>
            )}
          </ComicNavTab>
        </div>
      </nav>
      )}

      {/* celebration overlays (strictly max 1 modal at a time) */}
      {celebration && !parentMode && <Confetti onDone={clearCelebration} />}
      <AnimatePresence mode="wait">
        {activeModal === 'loot' && loot && <LootDialog key="loot" loot={loot} onDone={dismissLoot} />}
        {activeModal === 'reward' && rewardBurst && (
          <RewardCelebration
            key="reward"
            burst={rewardBurst}
            cards={badgeQueue}
            onDone={closeReward}
          />
        )}
        {activeModal === 'levelup' && <LevelUpOverlay key="levelup" onDone={dismissLevelUp} />}
        {activeModal === 'badge' && (
          <BadgeModal key="badge" badges={badgeQueue} onClose={clearBadges} />
        )}
      </AnimatePresence>
    </div>
  )
}

function ComicNavTab({
  to,
  end,
  label,
  badge = 0,
  dot = false,
  children,
}: {
  to: string
  end?: boolean
  label: string
  badge?: number
  dot?: boolean
  children: (isActive: boolean) => React.ReactNode
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className="flex min-h-[54px] flex-col items-center justify-center gap-0.5 py-1"
    >
      {({ isActive }) => (
        <>
          <div className="relative">
            {children(isActive)}
            {badge > 0 && (
              <span className="absolute -right-2.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-ink bg-comic-yellow px-1 font-display text-[11px] font-black text-ink">
                {badge}
              </span>
            )}
            {dot && badge === 0 && (
              <span
                className="absolute -right-1.5 -top-1 h-3 w-3 rounded-full border-2 border-ink bg-comic-red"
                aria-label="Nieuwe actie beschikbaar"
              />
            )}
          </div>
          <span
            className={`font-display text-xs font-black tracking-tight ${
              isActive ? 'text-comic-red' : 'text-ink'
            }`}
          >
            {label}
          </span>
        </>
      )}
    </NavLink>
  )
}
