import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import type { ArtName } from '@/assets/manifest'
import { Art } from '@/components/Art'
import { ComicBolt, ComicStar } from '@/components/ComicIcons'
import season1Raw from '@/game/content/season-1.json'
import type { SeasonDef } from '@/game/content/types'
import { isLevelUnlocked, powerLoadoutForDay } from '@/game/loadout'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'

const season1 = season1Raw as SeasonDef

const CHAPTER_BOSS_ART: Record<string, ArtName> = {
  stroomhuis: 'boss-mega-vonk',
  havenbrug: 'boss-anker-bot',
  parkweide: 'boss-storm-sproeier',
  kometenplein: 'boss-komeet-krak',
  wolkenpiek: 'boss-donder-reus',
  toren_duister: 'boss-dr-duister',
}

/**
 * Interactive Bliksemstad City Map (`/strip`):
 * Displays all 6 districts of Season 1, each district lamp's status,
 * today's active power count, and direct 1-tap access to unlocked levels.
 */
export function StripMapScreen() {
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  const storyProgress = useAppStore((s) => s.storyProgress)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)
  const today = todayISO()

  const distinctLoggedDays = useMemo(
    () => new Set(entries.map((e) => e.date)).size,
    [entries],
  )
  const loadout = useMemo(
    () => powerLoadoutForDay(entries, gear.daily.potionsTaken, today, gear.dailyLog),
    [entries, gear.daily.potionsTaken, today, gear.dailyLog],
  )
  const activePowersCount =
    Number(loadout.boots) +
    Number(loadout.shield) +
    Number(loadout.magnet) +
    Number(loadout.extraHeart) +
    Number(loadout.superCharges > 0)

  const progressByLevel = useMemo(() => {
    const map = new Map(storyProgress.map((p) => [p.level_id, p]))
    return map
  }, [storyProgress])

  // the flight campaign ('s2') keeps its own score in the same table
  const totalBolts = storyProgress
    .filter((p) => p.season_id !== 's2')
    .reduce((sum, p) => sum + (p.bolts_found?.length ?? 0), 0)
  const litDistricts = season1.chapters.filter(
    (ch) =>
      ch.levels.length > 0 &&
      ch.levels.every((lvl) => Boolean(progressByLevel.get(lvl.id)?.completed_at)),
  ).length

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col gap-4 bg-paper p-4 pb-8">
      <header className="flex items-center gap-3">
        <Link
          to="/"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white font-display text-xl font-black text-ink shadow-comic-sm"
          aria-label="Terug naar basis"
        >
          ←
        </Link>
        <div className="min-w-0 flex-1">
          <div className="font-display text-[11px] font-black uppercase tracking-wider text-comic-red">
            Seizoen 1 · Stadskaart
          </div>
          <h1 className="comic-heading truncate text-2xl text-ink">
            Bliksemstad
          </h1>
        </div>
        <div className="flex items-center gap-1.5">
          <Link
            to="/strip/album"
            className="flex h-10 items-center rounded-[8px] border-2 border-ink bg-white px-2.5 font-display text-xs font-black text-ink shadow-comic-sm"
          >
            📖 Album
          </Link>
          <div className="flex h-10 items-center gap-1 rounded-[8px] border-2 border-ink bg-comic-yellow px-2.5 font-display text-xs font-black text-ink shadow-comic-sm">
            <ComicBolt className="h-4 w-4" />
            <span>{totalBolts}</span>
          </div>
        </div>
      </header>

      {/* Hero status banner */}
      <section className="comic-panel flex items-center gap-3 bg-white p-3.5">
        <Art name="flits-hero" className="h-24 w-16 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded border-2 border-ink bg-comic-yellow px-2 py-0.5 font-display text-[11px] font-black text-ink">
              💡 {litDistricts}/6 wijklampen aan
            </span>
            <span className="rounded border-2 border-ink bg-comic-green/35 px-2 py-0.5 font-display text-[11px] font-black text-ink">
              {activePowersCount}/5 krachten klaar
            </span>
          </div>
          <p className="mt-1.5 text-xs font-bold leading-snug text-stone-700">
            Zet alle 6 wijklampen van Bliksemstad weer aan en versla Dr. Duister!
          </p>
        </div>
      </section>

      {/* 6 Districts of Bliksemstad */}
      <div className="flex flex-col gap-3">
        {season1.chapters.map((chapter) => {
          const hasLevels = chapter.levels.length > 0
          const chapterDone =
            hasLevels &&
            chapter.levels.every((l) => Boolean(progressByLevel.get(l.id)?.completed_at))

          return (
            <section
              key={chapter.id}
              className={`comic-panel overflow-hidden p-4 ${
                hasLevels ? 'bg-white' : 'bg-paper/70 opacity-80'
              }`}
              aria-label={chapter.title}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display text-sm font-black text-ink shadow-comic-sm"
                    style={{ backgroundColor: chapterDone ? chapter.accentColor : '#E5E7EB' }}
                    aria-hidden="true"
                  >
                    {chapterDone ? '💡' : chapter.number}
                  </span>
                  <div>
                    <h2 className="comic-heading text-lg leading-tight text-ink">
                      {chapter.districtName}
                    </h2>
                    <p className="text-[11px] font-bold text-stone-600">
                      {hasLevels
                        ? chapterDone
                          ? 'Wijklamp brandt!'
                          : `${chapter.levels.length} levels · inclusief eindbaas`
                        : 'Binnenkort open in Seizoen 1!'}
                    </p>
                  </div>
                </div>
                {CHAPTER_BOSS_ART[chapter.id] && (
                  <Art name={CHAPTER_BOSS_ART[chapter.id]} className="h-12 w-12 shrink-0" />
                )}
              </div>

              {hasLevels && (
                <div className="mt-3 flex flex-col gap-2">
                  {chapter.levels.map((level) => {
                    const unlocked = isLevelUnlocked({
                      level,
                      storyProgress,
                      distinctLoggedDays,
                    })
                    const prog = progressByLevel.get(level.id)
                    const done = Boolean(prog?.completed_at)
                    const bolts = prog?.bolts_found?.length ?? 0

                    return unlocked ? (
                      <Link
                        key={level.id}
                        to={`/strip/${level.id}`}
                        className={`flex min-h-[54px] items-center justify-between gap-2 rounded-[8px] border-2 border-ink px-3 py-2 shadow-comic-sm transition active:translate-y-0.5 ${
                          level.isBossLevel
                            ? 'bg-comic-red text-white'
                            : done
                              ? 'bg-comic-green/30 text-ink'
                              : 'bg-comic-yellow text-ink'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-sm font-black">
                            {done ? '✓ ' : ''}
                            {level.number}. {level.title}
                          </div>
                          <div
                            className={`truncate text-[11px] font-bold ${
                              level.isBossLevel ? 'text-white/90' : 'text-stone-700'
                            }`}
                          >
                            {level.subtitle}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {done && (
                            <span className="inline-flex items-center gap-0.5 rounded border border-ink bg-white px-1.5 py-0.5 font-display text-[11px] font-black text-ink">
                              <ComicStar className="h-3 w-3" />
                              {bolts}/3
                            </span>
                          )}
                          <span className="rounded border-2 border-ink bg-white px-2.5 py-1 font-display text-xs font-black text-ink">
                            SPEEL
                          </span>
                        </div>
                      </Link>
                    ) : (
                      <div
                        key={level.id}
                        className="flex min-h-[52px] items-center justify-between gap-2 rounded-[8px] border-2 border-dashed border-stone-400 bg-paper/60 px-3 py-2 text-stone-500"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-sm font-black">
                            🔒 {level.number}. {level.title}
                          </div>
                          <div className="text-[11px] font-bold">
                            Haal eerst {level.number > 1 ? `level ${level.number - 1}` : 'de vorige wijk'} (en {level.unlockDayIndex} logdagen)
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
