import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Art } from '@/components/Art'
import { ComicBook, ComicCheck, ComicCross, ComicLockClosed, ComicStar } from '@/components/ComicIcons'
import { PowerIcon } from '@/components/PowerIcon'
import { bossArt } from '@/components/strip/bossArt'
import { CityMap } from '@/components/strip/CityMap'
import { Panel } from '@/components/ui'
import season1Raw from '@/game/content/season-1.json'
import type { LevelDef, SeasonDef } from '@/game/content/types'
import { isLevelUnlocked, powerLoadoutForDay } from '@/game/loadout'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { levelForXp } from '@/lib/gamification'

const season1 = season1Raw as SeasonDef

/**
 * City map of the comic adventure (`reference/bliksemstad.html`): the chosen
 * district with its five levels, and one card to start the chosen level.
 */
export function StripMapScreen() {
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  const storyProgress = useAppStore((s) => s.storyProgress)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)
  const today = todayISO()

  const loggedDays = useMemo(() => new Set(entries.map((e) => e.date)).size, [entries])
  const loadout = powerLoadoutForDay(entries, gear.daily.potionsTaken, today, gear.dailyLog)

  const chapters = useMemo(() => {
    const progress = new Map(storyProgress.map((p) => [p.level_id, p]))
    return season1.chapters.map((chapter) => ({
      chapter,
      levels: chapter.levels.map((level) => ({
        level,
        unlocked: isLevelUnlocked({ level, storyProgress, distinctLoggedDays: loggedDays }),
        done: Boolean(progress.get(level.id)?.completed_at),
        bolts: progress.get(level.id)?.bolts_found?.length ?? 0,
      })),
    }))
  }, [storyProgress, loggedDays])

  // Start where the hero is: the furthest open level that is not done yet.
  const current =
    chapters.find((c) => c.levels.some((l) => l.unlocked && !l.done)) ??
    [...chapters].reverse().find((c) => c.levels.some((l) => l.done)) ??
    chapters[0]
  const [chapterId, setChapterId] = useState(current.chapter.id)
  const active = chapters.find((c) => c.chapter.id === chapterId) ?? current
  const firstOpen = active.levels.find((l) => l.unlocked && !l.done) ?? active.levels[0]
  const [picked, setPicked] = useState<string | null>(null)
  const chosen = active.levels.find((l) => l.level.id === picked) ?? firstOpen

  // The flight campaign ('s2') keeps its own score in the same table.
  const totalBolts = storyProgress
    .filter((p) => p.season_id !== 's2')
    .reduce((sum, p) => sum + (p.bolts_found?.length ?? 0), 0)

  const powers = [
    { id: 'boots', on: loadout.boots },
    { id: 'shield', on: loadout.shield },
    { id: 'magnet', on: loadout.magnet },
    { id: 'extraHeart', on: loadout.extraHeart },
  ] as const

  return (
    <div className="flex flex-col gap-4 p-4 pt-5 lg:px-7 lg:pt-6">
      <header className="flex min-h-[52px] items-center justify-between gap-3 lg:min-h-[60px]">
        <div className="min-w-0">
          <h1 className="comic-heading text-[28px] lg:text-[34px]">Bliksemstad</h1>
          <p className="mt-1.5 truncate text-sm font-extrabold leading-[18px] text-muted">
            Seizoen 1: De stroomdief
          </p>
        </div>
        <div className="flex shrink-0 gap-2.5 lg:gap-3">
          <span
            aria-label={`${totalBolts} Bliksemmunten`}
            className="comic-heading hidden h-12 items-center gap-2 rounded-[8px] border-[3px] border-ink bg-white px-3.5 text-[22px] shadow-[3px_3px_0_#141414] min-[430px]:flex"
          >
            <ComicStar className="h-6 w-6" />
            {totalBolts}
          </span>
          <Link
            to="/strip/album"
            aria-label="Mijn stripboek"
            className="flex h-12 min-w-[48px] items-center justify-center gap-2 rounded-[8px] border-[3px] border-ink bg-white px-2.5 text-[15px] font-black text-ink shadow-[3px_3px_0_#141414] active:translate-x-px active:translate-y-px lg:px-4"
          >
            <ComicBook className="h-6 w-6" />
            <span className="hidden lg:inline">Stripboek</span>
          </Link>
          <Link
            to="/"
            aria-label="Terug naar basis"
            className="flex h-12 w-12 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white text-ink shadow-[3px_3px_0_#141414] active:translate-x-px active:translate-y-px"
          >
            <ComicCross className="h-6 w-6" />
          </Link>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(290px,324px)]">
        <CityMap
          chapter={active.chapter}
          levels={active.levels}
          selected={chosen.level.id}
          onSelect={setPicked}
          hero={{ ...gear.equipped, level: levelForXp(hero?.xp ?? 0) }}
        />

        <div className="flex flex-col gap-4">
          <section
            aria-label="Gekozen level"
            className="rounded-[14px] border-[3px] border-ink bg-comic-yellow p-4 shadow-[6px_6px_0_#141414]"
          >
            <p className="log-label">
              Level {chosen.level.number} van {active.levels.length}
            </p>
            <h2 className="comic-heading mt-1 text-[28px]">{chosen.level.title}</h2>
            <p className="mt-1.5 min-h-[36px] text-sm font-extrabold leading-[18px] text-ink">{chosen.level.subtitle}</p>
            <ul className="mt-2.5 flex items-center gap-1.5" aria-label="Krachten van vandaag">
              {powers.map((p) => (
                <li
                  key={p.id}
                  aria-label={p.on ? 'kracht aan' : 'kracht uit'}
                  className={`flex h-9 w-9 items-center justify-center rounded-[8px] border-[2.5px] ${
                    p.on ? 'border-ink bg-white' : 'border-dashed border-ink/60 bg-transparent opacity-50 grayscale'
                  }`}
                >
                  <PowerIcon id={p.id} className="h-6 w-6" />
                </li>
              ))}
              <li className="ml-1 text-[13px] font-black leading-4 text-ink">
                {powers.filter((p) => p.on).length} van 4 krachten
              </li>
            </ul>
            {chosen.unlocked ? (
              <Link
                to={`/strip/${chosen.level.id}`}
                aria-label={`Speel ${chosen.level.title}`}
                className="comic-heading mt-3 flex min-h-[58px] items-center justify-center rounded-[10px] border-[3px] border-ink bg-comic-red text-[28px] text-white shadow-[4px_4px_0_#141414] transition active:translate-x-px active:translate-y-px active:shadow-[2px_2px_0_#141414]"
              >
                {chosen.done ? 'Speel nog eens' : 'Speel'}
              </Link>
            ) : (
              <p className="mt-3 flex min-h-[58px] items-center gap-2.5 rounded-[10px] border-[2.5px] border-ink bg-white px-3 text-sm font-black leading-[18px] text-ink">
                <ComicLockClosed className="h-6 w-6 shrink-0" />
                {lockReason(chosen.level, active.levels, loggedDays)}
              </p>
            )}
          </section>

          <Panel aria-label="Hoofdstukken" className="p-4">
            <h2 className="comic-heading text-[26px]">Hoofdstukken</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {chapters.map(({ chapter, levels }) => {
                const done = levels.filter((l) => l.done).length
                const open = levels.some((l) => l.unlocked)
                const isActive = chapter.id === active.chapter.id
                const art = bossArt(chapter.id)
                return (
                  <li key={chapter.id}>
                    <button
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        setChapterId(chapter.id)
                        setPicked(null)
                      }}
                      className={`flex min-h-[50px] w-full items-center gap-2.5 rounded-[8px] px-2.5 text-left transition active:translate-y-px ${
                        isActive
                          ? 'border-[3px] border-ink bg-comic-yellow text-ink shadow-[2px_2px_0_#141414]'
                          : open
                            ? 'border-[2.5px] border-ink bg-white text-ink'
                            : 'border-[2.5px] border-locked bg-white text-muted'
                      }`}
                    >
                      <span
                        className={`comic-heading flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border-2 text-lg ${
                          isActive ? 'border-ink bg-ink text-white' : 'border-current'
                        }`}
                      >
                        {chapter.number}
                      </span>
                      <span className="min-w-0 flex-1 text-sm font-black leading-[17px]">{chapter.districtName}</span>
                      {done === levels.length ? (
                        <ComicCheck className="h-5 w-5 shrink-0" />
                      ) : open ? (
                        <span className="shrink-0 text-xs font-black">
                          {done} / {levels.length}
                        </span>
                      ) : (
                        <ComicLockClosed className="h-4 w-4 shrink-0" />
                      )}
                      {art && <Art name={art} className={`h-9 w-9 shrink-0 ${open ? '' : 'opacity-70 grayscale'}`} />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  )
}

/** The one thing to do next, never a list of conditions. */
function lockReason(level: LevelDef, levels: Array<{ level: LevelDef; done: boolean }>, loggedDays: number): string {
  const previous = levels.find((l) => l.level.id === level.requiresLevelId)
  if (level.requiresLevelId && !previous) return 'Speel eerst de vorige wijk uit.'
  if (previous && !previous.done) return `Haal eerst level ${previous.level.number}.`
  const days = level.unlockDayIndex - loggedDays
  return days > 0
    ? `Gaat open na nog ${days} ${days === 1 ? 'dag' : 'dagen'} loggen.`
    : 'Gaat bijna open!'
}
