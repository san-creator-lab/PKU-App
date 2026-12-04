import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Art } from '@/components/Art'
import season1Raw from '@/game/content/season-1.json'
import type { SeasonDef } from '@/game/content/types'
import { useAppStore } from '@/hooks/useAppStore'
import { unlockAudio } from '@/lib/audio'
import { speakLines } from '@/lib/voice'

const season1 = season1Raw as SeasonDef

/**
 * Comic Story Album (`/strip/album`):
 * Lets the child re-read and listen to all unlocked comic panels from Season 1.
 */
export function StripAlbumScreen() {
  const storyProgress = useAppStore((s) => s.storyProgress)
  const completedIds = useMemo(
    () => new Set(storyProgress.filter((p) => Boolean(p.completed_at)).map((p) => p.level_id)),
    [storyProgress],
  )

  const totalLevels = season1.chapters.reduce((sum, ch) => sum + ch.levels.length, 0)
  const unlockedCount = completedIds.size

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col gap-4 bg-paper p-4 pb-8">
      <header className="flex items-center gap-3">
        <Link
          to="/strip"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white font-display text-xl font-black text-ink shadow-comic-sm"
          aria-label="Terug naar stadskaart"
        >
          ←
        </Link>
        <div className="min-w-0 flex-1">
          <div className="font-display text-[11px] font-black uppercase tracking-wider text-comic-red">
            Seizoen 1 · Stripboek
          </div>
          <h1 className="comic-heading truncate text-2xl text-ink">
            Mijn Verhaalvakjes
          </h1>
        </div>
        <span className="rounded-[8px] border-2 border-ink bg-comic-yellow px-2.5 py-1.5 font-display text-xs font-black text-ink shadow-comic-sm">
          {unlockedCount}/{totalLevels}
        </span>
      </header>

      {season1.chapters.map((chapter) => (
        <section key={chapter.id} className="flex flex-col gap-2.5" aria-label={chapter.title}>
          <h2 className="comic-heading text-lg text-ink">
            {chapter.number}. {chapter.districtName}
          </h2>
          {chapter.levels.map((level) => {
            const unlocked = completedIds.has(level.id)
            if (!unlocked) {
              return (
                <div
                  key={level.id}
                  className="flex items-center justify-between rounded-[8px] border-2 border-dashed border-stone-400 bg-white/60 px-3.5 py-3 text-xs font-bold text-stone-500"
                >
                  <span>🔒 Level {level.number}: {level.title}</span>
                  <span>Nog niet vrijgespeeld</span>
                </div>
              )
            }
            return (
              <article
                key={level.id}
                className="comic-panel bg-white p-3.5"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="comic-heading text-base text-comic-red">
                    {level.storyCard.title}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      unlockAudio()
                      void speakLines(level.storyCard.lines.map((l) => l.text))
                    }}
                    className="flex h-9 items-center rounded-[6px] border-2 border-ink bg-comic-yellow px-2.5 font-display text-xs font-black text-ink shadow-comic-sm"
                  >
                    🔊 Lees voor
                  </button>
                </div>
                <div className="flex items-start gap-3">
                  <Art name="flits-hero" className="h-20 w-14 shrink-0" />
                  <div className="flex flex-1 flex-col gap-1.5">
                    {level.storyCard.lines.map((line, idx) => (
                      <p
                        key={idx}
                        className={`rounded-[6px] border-2 border-ink px-2.5 py-1 font-display text-xs font-black ${
                          line.speaker === 'dr_duister'
                            ? 'bg-comic-purple/20 text-ink'
                            : line.speaker === 'flits'
                              ? 'bg-comic-yellow/40 text-ink'
                              : 'bg-paper text-stone-800'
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
        </section>
      ))}
    </div>
  )
}
