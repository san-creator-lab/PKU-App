import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  ComicBolt,
  ComicHome,
  ComicLockClosed,
  ComicLockOpen,
  ComicPerson,
} from './ComicIcons'

export interface NavRailProps {
  homePips: number
  heroPip: boolean
}

function isParentRoute(pathname: string): boolean {
  return pathname.startsWith('/hq') || pathname.startsWith('/settings')
}

/**
 * Tablet landscape navigation rail (`lg:` >= 1024 px, 96 px wide, ink background).
 * Matches `docs/redesign/reference/basis.html` (hero mode) and `ouders-hq.html` (parent mode).
 */
export function NavRail({ homePips, heroPip }: NavRailProps) {
  const { pathname, search } = useLocation()
  const parentMode = isParentRoute(pathname)
  const isMeldingen =
    pathname.startsWith('/settings') && search.includes('section=meldingen')

  if (parentMode) {
    return (
      <nav
        aria-label="Oudernavigatie"
        className="sticky top-0 hidden h-dvh w-[96px] shrink-0 flex-col items-center gap-[10px] bg-ink px-3 py-[18px] lg:flex"
      >
        {/* Yellow unlocked logo */}
        <div
          aria-hidden="true"
          className="mb-[14px] flex h-[52px] w-[52px] items-center justify-center rounded-[10px] border-[3px] border-paper bg-comic-yellow text-ink"
        >
          <ComicLockOpen className="h-[26px] w-[26px]" />
        </div>

        <ParentRailLink to="/hq" active={pathname === '/hq'} label="Vandaag" icon={RAIL_ICONS.today} />
        <ParentRailLink to="/hq/log" active={pathname === '/hq/log' || pathname === '/hq/scan'} label="Loggen" icon={RAIL_ICONS.log} />
        <ParentRailLink to="/hq/history" active={pathname.startsWith('/hq/history')} label="Historie" icon={RAIL_ICONS.history} />
        <ParentRailLink to="/library" active={false} label="Handboek" icon={RAIL_ICONS.library} />
        <ParentRailLink to="/settings?section=meldingen" active={isMeldingen} label="Meldingen" icon={RAIL_ICONS.alerts} />
        <ParentRailLink
          to="/settings"
          active={pathname.startsWith('/settings') && !isMeldingen}
          label="Instellen"
          icon={RAIL_ICONS.settings}
        />

        <div className="flex-1" />

        <NavLink
          to="/"
          className="flex h-[64px] w-[72px] flex-col items-center justify-center gap-0.5 rounded-[10px] bg-comic-yellow text-center font-display text-xs font-black leading-[13px] text-ink transition active:translate-y-0.5"
        >
          <ComicBolt className="h-[22px] w-[22px]" />
          <span>Naar held</span>
        </NavLink>
      </nav>
    )
  }

  return (
    <nav
      aria-label="Hoofdnavigatie"
      className="sticky top-0 hidden h-dvh w-[96px] shrink-0 flex-col items-center gap-[10px] bg-ink px-3 py-[18px] lg:flex"
    >
      {/* Tilted red lightning logo */}
      <div
        aria-hidden="true"
        className="mb-[14px] flex h-[52px] w-[52px] -rotate-6 items-center justify-center rounded-[10px] border-[3px] border-paper bg-comic-red"
      >
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="#FFD60A"
          stroke="#141414"
          strokeWidth="1.8"
          strokeLinejoin="round"
        >
          <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
        </svg>
      </div>

      {/* Basis */}
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          `relative flex h-[64px] w-[72px] flex-col items-center justify-center gap-[3px] rounded-[10px] font-display text-xs transition ${
            isActive
              ? 'bg-white font-black text-ink shadow-[3px_3px_0_#D92B2A]'
              : 'font-extrabold text-white hover:bg-white/10'
          }`
        }
      >
        <ComicHome className="h-[26px] w-[26px]" />
        <span>Basis</span>
        {homePips > 0 && (
          <span className="absolute right-1.5 top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-ink bg-comic-yellow px-1 font-display text-[11px] font-black text-ink">
            {homePips}
          </span>
        )}
      </NavLink>

      {/* Loggen (always prominent tilted yellow tile) */}
      <NavLink
        to="/add"
        className={({ isActive }) =>
          `my-1.5 flex h-[72px] w-[72px] -rotate-3 flex-col items-center justify-center gap-0.5 rounded-[12px] border-[3px] border-paper bg-comic-yellow font-display text-xs font-black text-ink transition active:translate-y-0.5 ${
            isActive ? 'ring-2 ring-comic-red' : ''
          }`
        }
      >
        <ComicBolt className="h-[30px] w-[30px]" />
        <span>Loggen</span>
      </NavLink>

      {/* Held */}
      <NavLink
        to="/avatar"
        className={({ isActive }) =>
          `relative flex h-[64px] w-[72px] flex-col items-center justify-center gap-[3px] rounded-[10px] font-display text-xs transition ${
            isActive || pathname.startsWith('/badges') || pathname.startsWith('/shop')
              ? 'bg-white font-black text-ink shadow-[3px_3px_0_#D92B2A]'
              : 'font-extrabold text-white hover:bg-white/10'
          }`
        }
      >
        <ComicPerson className="h-[26px] w-[26px]" />
        <span>Held</span>
        {heroPip && (
          <span
            className="absolute right-2.5 top-2 h-3 w-3 rounded-full border-2 border-ink bg-comic-red"
            aria-label="Nieuwe actie beschikbaar"
          />
        )}
      </NavLink>

      <div className="flex-1" />

      {/* Ouders */}
      <NavLink
        to="/hq"
        className="flex h-[64px] w-[72px] flex-col items-center justify-center gap-[3px] rounded-[10px] border-2 border-dashed border-locked font-display text-xs font-extrabold text-white transition hover:bg-white/10"
      >
        <ComicLockClosed className="h-6 w-6" />
        <span>Ouders</span>
      </NavLink>
    </nav>
  )
}

/** Line icons of the parent rail; they take the colour of their label. */
const RAIL_ICONS = {
  today: 'M4 17a8 8 0 1 1 16 0M12 17l4-6',
  log: 'M12 5v14M5 12h14',
  history: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 8v4l3 2',
  library: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
  alerts: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21a2 2 0 0 0 4 0',
  settings:
    'M4 7h8M18 7h2M4 17h2M12 17h8M12.5 7a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M6.5 17a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
} as const

function ParentRailLink({ to, active, label, icon }: { to: string; active: boolean; label: string; icon: string }) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={`flex h-[64px] w-[72px] flex-col items-center justify-center gap-[3px] rounded-[10px] font-display text-xs transition ${
        active ? 'bg-white font-black text-ink' : 'font-extrabold text-white hover:bg-white/10'
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-[26px] w-[26px]"
        aria-hidden="true"
      >
        <path d={icon} />
      </svg>
      <span>{label}</span>
    </Link>
  )
}
