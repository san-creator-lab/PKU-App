import { NavLink, useLocation } from 'react-router-dom'
import {
  ComicBell,
  ComicBolt,
  ComicBook,
  ComicClock,
  ComicHome,
  ComicLockClosed,
  ComicLockOpen,
  ComicPerson,
  ComicSliders,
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

        <ParentRailLink to="/hq" end label="Vandaag">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 17a8 8 0 1 1 16 0" />
            <path d="m12 17 4-6" />
          </svg>
        </ParentRailLink>

        <ParentRailLink to="/hq/history" label="Historie">
          <ComicClock className="h-[26px] w-[26px]" />
        </ParentRailLink>

        <ParentRailLink to="/library" label="Handboek">
          <ComicBook className="h-[26px] w-[26px]" />
        </ParentRailLink>

        <NavLink
          to="/settings?section=meldingen"
          className={() =>
            `flex h-[64px] w-[72px] flex-col items-center justify-center gap-[3px] rounded-[10px] font-display text-xs transition ${
              isMeldingen
                ? 'bg-white font-black text-ink'
                : 'font-extrabold text-white hover:bg-white/10'
            }`
          }
        >
          <ComicBell className="h-[26px] w-[26px]" />
          <span>Meldingen</span>
        </NavLink>

        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex h-[64px] w-[72px] flex-col items-center justify-center gap-[3px] rounded-[10px] font-display text-xs transition ${
              isActive && !isMeldingen
                ? 'bg-white font-black text-ink'
                : 'font-extrabold text-white hover:bg-white/10'
            }`
          }
        >
          <ComicSliders className="h-[26px] w-[26px]" />
          <span>Instellen</span>
        </NavLink>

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
          <span className="absolute right-1.5 top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-ink bg-comic-yellow px-1 font-display text-[10px] font-black text-ink">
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

function ParentRailLink({
  to,
  end,
  label,
  children,
}: {
  to: string
  end?: boolean
  label: string
  children: React.ReactNode
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex h-[64px] w-[72px] flex-col items-center justify-center gap-[3px] rounded-[10px] font-display text-xs transition ${
          isActive
            ? 'bg-white font-black text-ink'
            : 'font-extrabold text-white hover:bg-white/10'
        }`
      }
    >
      {children}
      <span>{label}</span>
    </NavLink>
  )
}
