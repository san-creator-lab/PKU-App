import { ComicBolt } from '@/components/ComicIcons'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import type { FoodEntry } from '@/lib/backend'
import { addDays, todayISO } from '@/lib/dates'
import { parseGear, streakMultiplier } from '@/lib/economy'
import { isCompleteLogDay } from '@/lib/gamification'

interface Props {
  entries: FoodEntry[]
  limit: number
  streak: number
}

/** Last 14 days at a glance: flames for complete log days, moons for partial/missed ones. */
export function StreakCalendar({ entries, streak }: Props) {
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)
  const today = todayISO()

  const days = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(today, -(13 - i))
    const has = entries.some((e) => e.date === date)
    const meta = gear.dailyLog[date]
    const complete = isCompleteLogDay({
      entries,
      date,
      potionsTaken: meta?.potions ?? (gear.daily.date === date ? gear.daily.potionsTaken : 0),
      potionTarget: gear.potionTarget,
      parentApproved: Boolean(meta?.approved),
    })
    const isToday = date === today
    let icon: string | 'bolt' = '·'
    let label = 'geen data'
    if (complete) {
      icon = '🔥'
      label = 'compleet gelogd'
    } else if (has) {
      icon = '🌙'
      label = 'deels gelogd'
    }
    if (isToday) {
      icon = has ? 'bolt' : '…'
      label = 'vandaag'
    }
    return { date, icon, label, isToday }
  })

  const mult = streakMultiplier(streak)

  return (
    <div className="comic-panel p-4" aria-label="Streak-kalender">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="comic-heading text-lg text-ink">Jouw logstreak 🔥</h2>
        {mult > 1 ? (
          <span className="rounded border-2 border-ink bg-comic-yellow px-2 py-0.5 font-display text-xs font-black text-ink">
            XP ×{mult} actief!
          </span>
        ) : (
          <span className="text-xs font-bold text-stone-600">7 dagen = XP ×1,5</span>
        )}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d) => (
          <div
            key={d.date}
            className={`flex h-10 items-center justify-center rounded-[5px] border-2 border-ink text-lg font-black ${
              d.isToday ? 'bg-comic-yellow' : 'bg-paper'
            }`}
            title={`${d.date}: ${d.label}`}
            aria-label={`${d.date}: ${d.label}`}
          >
            {d.icon === 'bolt' ? (
              <ComicBolt className="h-5 w-5" />
            ) : (
              <span aria-hidden="true">{d.icon}</span>
            )}
          </div>
        ))}
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-1 text-xs font-semibold text-stone-600">
        <span>🔥 = compleet gelogd · 🌙 = schild vangt &apos;m op ·</span>
        <ComicBolt className="h-3.5 w-3.5" />
        <span>= vandaag</span>
      </p>
    </div>
  )
}
