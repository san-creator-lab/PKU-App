import { ComicBolt, ComicFlame, ComicShield } from '@/components/ComicIcons'
import { Panel } from '@/components/ui'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import type { FoodEntry } from '@/lib/backend'
import { addDays, formatShortNL, todayISO } from '@/lib/dates'
import { parseGear, streakMultiplier } from '@/lib/economy'
import { isCompleteLogDay } from '@/lib/gamification'

/** Last 14 days: a flame for every complete log day, never about how much. */
export function StreakCalendar({ entries, streak }: { entries: FoodEntry[]; streak: number }) {
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)
  const today = todayISO()
  const bonus = streakMultiplier(streak)

  const days = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(today, i - 13)
    const meta = gear.dailyLog[date]
    const isToday = date === today
    const complete = isCompleteLogDay({
      entries,
      date,
      potionsTaken: isToday ? gear.daily.potionsTaken : (meta?.potions ?? 0),
      potionTarget: gear.potionTarget,
      parentApproved: Boolean(meta?.approved),
    })
    return { date, isToday, complete, some: entries.some((e) => e.date === date) }
  })

  return (
    <Panel aria-label="Streak-kalender" className="p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="comic-heading text-[26px]">Jouw logstreak</h2>
        <span
          className={`rounded-[6px] border-2 px-2 py-0.5 text-[13px] font-black ${
            bonus > 1 ? 'border-ink bg-comic-yellow text-ink' : 'border-locked bg-white text-muted'
          }`}
        >
          {bonus > 1 ? `XP ×${String(bonus).replace('.', ',')} aan` : '7 dagen: XP ×1,5'}
        </span>
      </div>
      <ul className="mt-3 grid grid-cols-7 gap-1.5">
        {days.map((d) => (
          <li
            key={d.date}
            aria-label={`${formatShortNL(d.date)}: ${
              d.complete ? 'compleet gelogd' : d.isToday ? 'vandaag, nog bezig' : d.some ? 'deels gelogd' : 'geen log'
            }`}
            className={`flex h-12 flex-col items-center justify-center rounded-[8px] ${
              d.complete
                ? 'border-[2.5px] border-ink bg-comic-yellow'
                : d.isToday
                  ? 'border-[2.5px] border-dashed border-ink bg-white'
                  : 'border-[2.5px] border-line-soft bg-paper'
            }`}
          >
            {d.complete ? (
              <ComicFlame className="h-7 w-7" />
            ) : d.isToday ? (
              <ComicBolt className="h-6 w-6" />
            ) : (
              <span className="text-[13px] font-black text-muted" aria-hidden="true">
                {Number(d.date.slice(8))}
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 flex items-center gap-2 text-[13px] font-extrabold leading-[18px] text-muted">
        <ComicShield className="h-5 w-5 shrink-0 text-comic-blue" />
        Dag gemist? Een schild vangt hem op.
      </p>
    </Panel>
  )
}
