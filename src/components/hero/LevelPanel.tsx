import { ComicEye, ComicLockClosed } from '@/components/ComicIcons'
import { Panel } from '@/components/ui'
import { AVATAR_STAGES, xpForLevel, xpProgressInLevel } from '@/lib/gamification'
import type { Wardrobe } from './useWardrobe'

/** Level bar and the next three looks; tapping one shows it on the hero. */
export function LevelPanel({ wardrobe: w, className = '' }: { wardrobe: Wardrobe; className?: string }) {
  const { current, needed } = xpProgressInLevel(w.hero.xp)
  const next = AVATAR_STAGES.filter((s) => s.level > w.level).slice(0, 3)
  return (
    <Panel aria-label="Level en upgrades" className={`flex flex-col p-4 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="comic-heading text-[26px]">Level {w.level}</h2>
        <p className="text-[13px] font-black text-muted">
          {current} / {needed} XP naar level {w.level + 1}
        </p>
      </div>
      <div
        role="progressbar"
        aria-valuenow={current}
        aria-valuemin={0}
        aria-valuemax={needed}
        aria-label={`${current} van ${needed} XP`}
        className="mt-2.5 h-4 overflow-hidden rounded-[4px] border-[3px] border-ink bg-white"
      >
        <div className="h-full bg-comic-yellow" style={{ width: `${(current / needed) * 100}%` }} />
      </div>
      <p className="log-label mt-3">{next.length ? 'Dit speel je vrij' : 'Alles vrijgespeeld!'}</p>
      <ul className="mt-1.5 flex flex-col gap-1.5">
        {next.map((stage, i) => {
          const showing = w.tryOn && 'level' in w.tryOn && w.tryOn.level === stage.level
          return (
            <li key={stage.key}>
              <button
                type="button"
                aria-pressed={Boolean(showing)}
                aria-label={`Bekijk ${stage.label}, level ${stage.level}`}
                onClick={() => w.setTryOn(showing ? null : { level: stage.level })}
                className={`flex min-h-[48px] w-full lg:min-h-[56px] items-center gap-2.5 rounded-[8px] border-[2.5px] px-2.5 text-left transition active:translate-y-px ${
                  showing
                    ? 'border-ink bg-comic-yellow text-ink'
                    : i === 0
                      ? 'border-ink bg-paper-warm text-ink'
                      : 'border-locked bg-white text-muted'
                }`}
              >
                <span className="comic-heading w-[58px] shrink-0 text-xl">Lvl {stage.level}</span>
                <span className="flex-1 text-sm font-black">{stage.label}</span>
                {i === 0 && (
                  <span className="text-xs font-extrabold text-muted">nog {xpForLevel(stage.level) - w.hero.xp} XP</span>
                )}
                {i === 0 || showing ? <ComicEye className="h-5 w-5 shrink-0" /> : <ComicLockClosed className="h-4 w-4 shrink-0" />}
              </button>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
