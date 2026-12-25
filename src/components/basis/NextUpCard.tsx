import { Link } from 'react-router-dom'
import { ComicBolt, ComicBottle } from '@/components/ComicIcons'
import { QuickPlate } from '@/components/basis/QuickPlate'
import { Stamp } from '@/components/ui'
import type { NextUpResult } from '@/lib/nextUp'

export interface NextUpCardProps {
  nextUp: NextUpResult
  motivationText: string
  stamps: {
    breakfast: boolean
    lunch: boolean
    snack: boolean
    dinner: boolean
  }
  potionsTaken: number
  potionTarget: number
  onDrinkPotion: () => void
}

/**
 * Yellow "Nu aan de beurt" card with meal CTA on the left and Dagstempels + Superdrankje on the right
 * (`reference/basis.html` lines 146–179).
 */
export function NextUpCard({
  nextUp,
  motivationText,
  stamps,
  potionsTaken,
  potionTarget,
  onDrinkPotion,
}: NextUpCardProps) {
  const stampedCount = [
    stamps.breakfast,
    stamps.lunch,
    stamps.snack,
    stamps.dinner,
  ].filter(Boolean).length
  const potionsDone = potionTarget > 0 && potionsTaken >= potionTarget

  return (
    <section
      aria-label="Nu aan de beurt"
      className="flex min-h-[188px] flex-col gap-3 rounded-[14px] border-[3px] border-ink bg-comic-yellow px-[22px] py-4 shadow-[6px_6px_0_#141414] min-[1180px]:flex-row min-[1180px]:gap-[18px]"
    >
      {/* Left: What's next + primary red CTA */}
      <div className="flex min-w-0 flex-1 flex-col gap-0">
        <p className="font-display text-xs font-black uppercase tracking-[0.08em] text-ink">
          Nu aan de beurt
        </p>
        <h2 className="comic-heading mt-1 text-[40px] text-ink">
          {nextUp.title}
        </h2>
        <p className="mt-1 text-sm font-black leading-5 text-ink">
          {motivationText}
        </p>
        <div className="min-h-3 flex-1" />

        {nextUp.kind === 'meal' && <QuickPlate meal={nextUp.meal} className="mb-3" />}
        {nextUp.kind === 'meal' && (
          <Link
            to={`/add?meal=${nextUp.meal}`}
            className="comic-heading flex h-[52px] items-center justify-center gap-2 rounded-[10px] border-[3px] border-ink bg-comic-red text-[26px] text-white shadow-[4px_4px_0_#141414] transition active:translate-x-[2px] active:translate-y-[2px]"
          >
            <ComicBolt className="h-6 w-6" />
            <span>{nextUp.buttonLabel}</span>
          </Link>
        )}

        {nextUp.kind === 'potion' && (
          <button
            type="button"
            onClick={onDrinkPotion}
            className="comic-heading flex h-[52px] items-center justify-center gap-2 rounded-[10px] border-[3px] border-ink bg-comic-red text-[26px] text-white shadow-[4px_4px_0_#141414] transition active:translate-x-[2px] active:translate-y-[2px]"
          >
            <ComicBottle className="h-6 w-6" />
            <span>{nextUp.buttonLabel}</span>
          </button>
        )}
      </div>

      {/* Vertical ink divider */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full shrink-0 bg-ink min-[1180px]:h-auto min-[1180px]:w-[3px]"
      />

      {/* Right: Dagstempels + Superdrankje button */}
      <div className="flex w-full shrink-0 flex-col min-[1180px]:w-[270px]">
        <div className="flex h-[22px] items-center justify-between">
          <h3 className="font-display text-xs font-black uppercase tracking-[0.08em] text-ink">
            Dagstempels
          </h3>
          <span className="rounded-[6px] bg-ink px-2.5 py-0.5 font-display text-xs font-black text-white">
            {stampedCount} van 4
          </span>
        </div>

        <div
          role="img"
          aria-label={`${stampedCount} van 4 dagstempels gehaald`}
          className="mt-2 grid grid-cols-4 text-center"
        >
          <Stamp done={stamps.breakfast} size={40} label="Ontbijt" />
          <Stamp done={stamps.lunch} size={40} label="Middag" />
          <Stamp done={stamps.snack} size={40} label="Tussendoor" />
          <Stamp done={stamps.dinner} size={40} label="Avond" />
        </div>

        <div className="min-h-3 flex-1" />

        {potionTarget > 0 && (
          <button
            type="button"
            disabled={potionsDone}
            onClick={onDrinkPotion}
            className={`flex h-12 items-center justify-between rounded-[10px] border-[3px] border-ink px-3 font-display text-sm font-black text-ink shadow-[3px_3px_0_#141414] transition active:translate-x-[1px] active:translate-y-[1px] disabled:opacity-80 ${
              potionsDone ? 'bg-comic-green' : 'bg-blue-soft'
            }`}
          >
            <span className="flex items-center gap-0.5" aria-hidden="true">
              {Array.from({ length: potionTarget }).map((_, idx) => (
                <ComicBottle
                  key={idx}
                  className={`h-6 w-4 ${idx < potionsTaken ? 'opacity-100' : 'opacity-40'}`}
                />
              ))}
            </span>
            <span>
              Drankje {potionsTaken}/{potionTarget}
            </span>
            <span>{potionsDone ? 'Klaar!' : 'Tik: +1'}</span>
          </button>
        )}
      </div>
    </section>
  )
}
