import type { FoodEntry } from '@/lib/backend'
import { addDays, todayISO } from '@/lib/dates'
import { dayTotal } from '@/lib/gamification'
import { streakMultiplier } from '@/lib/economy'

interface Props {
  entries: FoodEntry[]
  limit: number
  streak: number
}

/** Last 14 days at a glance: flames for green days, moons for tough ones. */
export function StreakCalendar({ entries, limit, streak }: Props) {
  const today = todayISO()
  const days = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(today, -(13 - i))
    const has = entries.some((e) => e.date === date)
    const total = dayTotal(entries, date)
    const isToday = date === today
    let icon = '·'
    let label = 'geen data'
    if (has && total <= limit) {
      icon = '🔥'
      label = 'binnen budget'
    } else if (has) {
      icon = '🌙'
      label = 'zware dag'
    }
    if (isToday) {
      icon = has ? '⚡' : '…'
      label = 'vandaag'
    }
    return { date, icon, label, isToday }
  })

  const mult = streakMultiplier(streak)

  return (
    <div className="comic-panel p-4" aria-label="Streak-kalender">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="comic-heading text-lg text-ink">Jouw streak 🔥</h2>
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
            <span aria-hidden="true">{d.icon}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs font-semibold text-stone-600">
        🔥 = binnen budget · 🌙 = schild vangt &apos;m op · ⚡ = vandaag
      </p>
    </div>
  )
}
