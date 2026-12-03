import { AnimatePresence, motion } from 'framer-motion'
import { useMemo } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAlerts } from '@/hooks/useAlerts'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { todayISO } from '@/lib/dates'
import { parseGear, SHOP_ITEMS } from '@/lib/economy'
import { t } from '@/lib/i18n'
import { allMissionsClaimed, missionStates } from '@/lib/missions'
import { BadgeModal } from './BadgeModal'
import { Confetti } from './Confetti'
import { GameToastStack } from './GameToastStack'
import { LevelUpOverlay } from './LevelUpOverlay'
import { RewardCelebration } from './RewardCelebration'

interface Tab {
  to: string
  icon: string
  labelKey: Parameters<typeof t>[0]
}

const HERO_TABS: Tab[] = [
  { to: '/', icon: '🏠', labelKey: 'nav.home' },
  { to: '/add', icon: '⚡', labelKey: 'nav.add' },
  { to: '/library', icon: '📖', labelKey: 'nav.library' },
  { to: '/badges', icon: '🏆', labelKey: 'nav.badges' },
  { to: '/avatar', icon: '🦸', labelKey: 'nav.avatar' },
]

const SIDEKICK_TABS: Tab[] = [
  { to: '/', icon: '🏠', labelKey: 'nav.home' },
  { to: '/add', icon: '⚡', labelKey: 'nav.add' },
  { to: '/library', icon: '📖', labelKey: 'nav.library' },
  { to: '/badges', icon: '🏆', labelKey: 'nav.badges' },
  { to: '/hq', icon: '🛰️', labelKey: 'nav.hq' },
]

export function AppShell() {
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  const online = useAppStore((s) => s.online)
  const outboxPending = useAppStore((s) => s.outboxPending)
  const badgeQueue = useAppStore((s) => s.badgeQueue)
  const popBadge = useAppStore((s) => s.popBadge)
  const celebration = useAppStore((s) => s.celebration)
  const clearCelebration = useAppStore((s) => s.clearCelebration)
  const rewardBurst = useAppStore((s) => s.rewardBurst)
  const dismissRewardBurst = useAppStore((s) => s.dismissRewardBurst)
  const location = useLocation()
  useAlerts()

  const role = myProfile?.role
  const tabs = role === 'sidekick' ? SIDEKICK_TABS : HERO_TABS
  const hero = heroProfileOf({ familyProfiles, myProfile })

  // Compute gaming notification pip counts for Home (claimables) & Hero (shop/arcade)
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

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <GameToastStack />

      <AnimatePresence>
        {(!online || outboxPending > 0) && (
          <motion.div
            initial={{ y: -40 }}
            animate={{ y: 0 }}
            exit={{ y: -40 }}
            className="sticky top-0 z-30 bg-gold-500/95 px-4 py-1.5 text-center font-display text-sm font-semibold text-navy-950"
            role="status"
          >
            {!online
              ? `📡 ${t('common.offline')}`
              : `⏳ ${outboxPending} ${t('common.pending')}`}
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 pb-24">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      <nav
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-navy-950/95 backdrop-blur-lg"
        aria-label="Hoofdnavigatie"
      >
        <div className="mx-auto flex max-w-lg items-stretch justify-around px-2 pt-1.5">
          {tabs.map((tab) => {
            const badgeCount = tab.to === '/' ? homePips : 0
            const showDot = tab.to === '/avatar' && heroPip
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.to === '/'}
                className={({ isActive }) =>
                  `relative flex min-h-[52px] min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-hero px-2 transition ${
                    isActive ? 'text-electric-400' : 'text-slate-400'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="relative">
                      <motion.span
                        className="block text-2xl"
                        animate={isActive ? { scale: [1, 1.25, 1] } : { scale: 1 }}
                        transition={{ duration: 0.3 }}
                        aria-hidden="true"
                      >
                        {tab.icon}
                      </motion.span>
                      {badgeCount > 0 && (
                        <span className="absolute -right-2.5 -top-1 flex h-5 min-w-[20px] animate-bounce items-center justify-center rounded-full bg-gold-500 px-1 font-display text-[10px] font-bold text-navy-950 shadow">
                          {badgeCount}
                        </span>
                      )}
                      {showDot && (
                        <span
                          className="absolute -right-1.5 -top-0.5 h-3 w-3 animate-ping rounded-full bg-hero-400"
                          aria-hidden="true"
                        />
                      )}
                      {showDot && (
                        <span
                          className="absolute -right-1.5 -top-0.5 h-3 w-3 rounded-full border border-navy-950 bg-hero-400"
                          aria-label="Nieuwe actie beschikbaar"
                        />
                      )}
                    </div>
                    <span className="font-display text-[11px] font-semibold">
                      {t(tab.labelKey)}
                    </span>
                  </>
                )}
              </NavLink>
            )
          })}
        </div>
      </nav>

      {/* celebration overlays */}
      {celebration && <Confetti onDone={clearCelebration} />}
      {celebration === 'levelup' && <LevelUpOverlay onDone={clearCelebration} />}
      <RewardCelebration burst={rewardBurst} onDone={dismissRewardBurst} />
      <BadgeModal badge={badgeQueue[0] ?? null} onClose={popBadge} />
    </div>
  )
}
