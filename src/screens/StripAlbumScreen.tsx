import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ComicArrowLeft, ComicLockClosed, ComicSpeaker } from '@/components/ComicIcons'
import { HeroFigure } from '@/components/HeroFigure'
import season1Raw from '@/game/content/season-1.json'
import type { SeasonDef } from '@/game/content/types'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { unlockAudio } from '@/lib/audio'
import { parseGear } from '@/lib/economy'
import { speakLines } from '@/lib/voice'

const season1 = season1Raw as SeasonDef

/**
 * Comic Story Album (`/strip/album`):
 * Lets the child re-read and listen to all unlocked comic panels from Season 1.
 */
export function StripAlbumScreen() {
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const hero = heroProfileOf({ familyProfiles, myProfile })
  const { suit, cape, helmet } = parseGear(hero).equipped
  const storyProgress = useAppStore((s) => s.storyProgress)
  const completedIds = useMemo(
    () => new Set(storyProgress.filter((p) => Boolean(p.completed_at)).map((p) => p.level_id)),
    [storyProgress],
  )

  const totalLevels = season1.chapters.reduce((sum, ch) => sum + ch.levels.length, 0)
  const unlockedCount = completedIds.size

  return (
    <div className="flex flex-col gap-5 p-4 pt-5 lg:px-7 lg:pt-6">
      <header className="flex min-h-[52px] items-center gap-3 lg:min-h-[60px]">
        <Link
          to="/strip"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white text-ink shadow-[3px_3px_0_#141414] active:translate-x-px active:translate-y-px"
          aria-label="Terug naar stadskaart"
        >
          <ComicArrowLeft className="h-6 w-6" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="comic-heading text-[25px] lg:text-[34px]">Mijn verhaalvakjes</h1>
          <p className="mt-1.5 truncate text-sm font-extrabold leading-[18px] text-muted">
            Haal een level en lees het verhaal
          </p>
        </div>
        <span className="shrink-0 rounded-[6px] bg-ink px-2.5 py-1 text-sm font-black text-white">
          {unlockedCount} van {totalLevels}
        </span>
      </header>

      {season1.chapters.map((chapter) => (
        <section key={chapter.id} className="flex flex-col gap-2.5" aria-label={chapter.title}>
          <h2 className="comic-heading text-[26px]">
            {chapter.number}. {chapter.districtName}
          </h2>
          <div className="grid items-start gap-2.5 lg:grid-cols-2 lg:gap-4">
          {chapter.levels.map((level) => {
            const unlocked = completedIds.has(level.id)
            if (!unlocked) {
              return (
                <p
                  key={level.id}
                  className="flex min-h-[52px] items-center gap-2.5 rounded-[10px] border-[2.5px] border-dashed border-locked bg-white px-3.5 text-sm font-black text-muted"
                >
                  <ComicLockClosed className="h-5 w-5 shrink-0" />
                  Level {level.number}: {level.title}
                </p>
              )
            }
            return (
              <article
                key={level.id}
                className="comic-panel bg-white p-3.5"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="comic-heading text-xl">
                    {level.storyCard.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      unlockAudio()
                      void speakLines(level.storyCard.lines.map((l) => l.text))
                    }}
                    className="flex min-h-[48px] shrink-0 items-center gap-2 rounded-[8px] border-[2.5px] border-ink bg-comic-yellow px-3 text-sm font-black text-ink active:translate-y-px"
                  >
                    <ComicSpeaker className="h-5 w-5" />
                    Lees voor
                  </button>
                </div>
                <div className="flex items-start gap-3">
                  <HeroFigure
                    level={hero?.avatar_level ?? 1}
                    suit={suit}
                    cape={cape}
                    helmet={helmet}
                    className="h-20 w-[52px] shrink-0"
                  />
                  <div className="flex flex-1 flex-col gap-1.5">
                    {level.storyCard.lines.map((line, idx) => (
                      <p
                        key={idx}
                        className={`rounded-[6px] border-2 border-ink px-2.5 py-1.5 text-sm font-extrabold leading-[18px] ${
                          line.speaker === 'dr_duister'
                            ? 'bg-comic-purple/20 text-ink'
                            : line.speaker === 'flits'
                              ? 'bg-comic-yellow/40 text-ink'
                              : 'bg-paper text-ink'
                        }`}
                      >
                        {line.text}
                      </p>
                    ))}
                  </div>
                </div>
              </article>
            )
          })}
          </div>
        </section>
      ))}
    </div>
  )
}
