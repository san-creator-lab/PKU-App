import { ComicShield } from '@/components/ComicIcons'
import type { FoodEntry } from '@/lib/backend'
import { addDays, weekStartISO } from '@/lib/dates'
import type { Gear } from '@/lib/economy'
import { isCompleteLogDay } from '@/lib/gamification'

export interface StreakCardProps {
  streak: number
  shields: number
  today: string
  entries: FoodEntry[]
  gear: Gear
  className?: string
}

const WEEK_DAYS = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo']
/** Card names match the streak badges in `BADGES`, so the promise is real. */
const STREAK_GOALS: Array<{ days: number; card: string }> = [
  { days: 3, card: 'Goede start-kaart' },
  { days: 7, card: 'On Fire-kaart' },
  { days: 14, card: 'Supergeleider-kaart' },
  { days: 30, card: 'Maanmissie-kaart' },
  { days: 60, card: 'Raket-kaart' },
]

/**
 * Red Logstreak card (`reference/basis.html` lines 221–244).
 * Rewards complete logging (isCompleteLogDay), never eating less.
 */
export function StreakCard({
  streak,
  shields,
  today,
  entries,
  gear,
  className = 'min-[1180px]:w-[250px]',
}: StreakCardProps) {
  const monday = weekStartISO(today)
  const dayStates = WEEK_DAYS.map((label, idx) => {
    const iso = addDays(monday, idx)
    const isToday = iso === today
    const isFuture = iso > today
    const potions = isToday
      ? gear.daily.potionsTaken
      : (gear.dailyLog[iso]?.potions ?? 0)
    const complete =
      !isFuture &&
      isCompleteLogDay({
        entries,
        date: iso,
        potionsTaken: potions,
        potionTarget: gear.potionTarget,
        parentApproved: Boolean(gear.dailyLog[iso]?.approved),
      })
    return { label, iso, isToday, complete }
  })

  const goal = STREAK_GOALS.find((g) => streak < g.days) ?? null
  const nextGoal = goal?.days ?? 100
  const daysLeft = Math.max(0, nextGoal - streak)
  const progressPct = Math.min(100, Math.round((streak / nextGoal) * 100))

  return (
    <section
      aria-label="Logstreak"
      className={`flex w-full shrink-0 flex-col rounded-[14px] border-[3px] border-ink bg-comic-red p-4 text-white shadow-[6px_6px_0_#141414] ${className}`}
    >
      <p className="font-display text-xs font-black uppercase tracking-[0.08em]">
        Logstreak
      </p>

      <div className="flex h-[62px] items-end gap-2.5">
        <span className="comic-heading text-[68px] leading-[0.9] tabular-nums">
          {streak}
        </span>
        <span className="comic-heading pb-1.5 text-2xl">
          {streak === 1 ? 'dag op rij' : 'dagen op rij'}
        </span>
      </div>

      {/* 7 day circles Ma–Zo */}
      <div
        role="img"
        aria-label={`Logstreak deze week: ${dayStates.filter((d) => d.complete).length} dagen compleet`}
        className="mt-3 grid grid-cols-7 justify-between gap-y-1 text-center font-display text-[11px] font-black"
      >
        {dayStates.map((d) => (
          <span key={`${d.label}-lbl`}>{d.label}</span>
        ))}
        {dayStates.map((d) => (
          <span
            key={d.iso}
            className={`mx-auto h-6 w-6 rounded-full border-[2.5px] border-ink ${
              d.complete
                ? 'bg-comic-yellow'
                : d.isToday
                  ? 'border-dashed bg-white'
                  : 'bg-red-text'
            }`}
          />
        ))}
      </div>

      <p className="mt-3 text-sm font-black leading-[18px]">
        {daysLeft > 0
          ? `Nog ${daysLeft} ${daysLeft === 1 ? 'dag' : 'dagen'}: ${goal?.card ?? '100 dagen'}!`
          : 'Superstreak! Ga zo door!'}
      </p>

      <div
        role="progressbar"
        aria-valuenow={streak}
        aria-valuemin={0}
        aria-valuemax={nextGoal}
        aria-label={`${streak} van ${nextGoal} dagen`}
        className="mt-1.5 h-3 overflow-hidden rounded-[3px] border-[2.5px] border-ink bg-white"
      >
        <div
          className="h-full bg-comic-yellow"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="flex-1" />

      <div className="mt-2 flex h-7 items-center gap-2 text-[13px] font-extrabold">
        <ComicShield className="h-5 w-5" />
        <span>
          {shields} {shields === 1 ? 'schild' : 'schilden'} paraat
        </span>
      </div>
    </section>
  )
}
