import type { ReactNode } from 'react'
import { ComicCheck } from '@/components/ComicIcons'
import { ComicRays } from '@/components/ComicRays'
import { HeroFigure } from '@/components/HeroFigure'

const STEPS = ['Welkom', 'Wie ben jij?', 'Klaar voor de start']

/**
 * Start screens (`reference/start.html`): the hero on the night side, one
 * question at a time on the other. On phones the hero shrinks to a banner
 * once there is something to fill in.
 */
export function StartFrame({ step, big = false, children }: { step: 1 | 2 | 3; big?: boolean; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[minmax(380px,520px)_minmax(0,1fr)]">
      <div
        className={`relative shrink-0 overflow-hidden border-ink bg-night max-lg:border-b-[3px] lg:sticky lg:top-0 lg:h-dvh lg:border-r-[3px] ${
          big ? 'h-[54dvh] min-h-[330px]' : 'h-[132px]'
        }`}
      >
        <ComicRays cy={big ? 62 : 80} />
        <span
          aria-hidden="true"
          className={`absolute rounded-full border-[3px] border-ink bg-comic-yellow shadow-[8px_8px_0_#0C1020] lg:left-1/2 lg:right-auto lg:top-auto lg:h-[min(420px,56dvh)] lg:w-[min(420px,56dvh)] lg:-translate-x-1/2 ${
            big
              ? 'bottom-[8%] left-1/2 h-[min(290px,38dvh)] w-[min(290px,38dvh)] -translate-x-1/2'
              : 'right-6 top-5 h-[150px] w-[150px]'
          } lg:bottom-[13%]`}
        />
        <div className="absolute left-5 top-5 z-10 lg:left-11 lg:top-14">
          <p
            className={`comic-heading leading-[.9] text-comic-yellow [-webkit-text-stroke:.07em_#141414] [paint-order:stroke_fill] [text-shadow:.05em_.06em_0_#141414] lg:text-[76px] ${
              big ? 'text-[58px]' : 'text-[42px]'
            }`}
          >
            Hero Fuel
          </p>
          <p
            className={`mt-2 font-extrabold text-white lg:mt-4 lg:max-w-[320px] lg:text-lg lg:leading-7 ${
              big ? 'max-w-[300px] text-[15px] leading-5' : 'max-w-[180px] text-[13px] leading-[17px]'
            }`}
          >
            Jouw dagelijkse heldenmissie: houd je brandstof op peil!
          </p>
        </div>
        <HeroFigure
          level={6}
          wave
          className={`absolute w-auto lg:right-auto lg:top-auto lg:bottom-[50px] lg:left-1/2 lg:h-[min(520px,66dvh)] lg:-translate-x-1/2 lg:translate-y-0 ${
            big ? 'bottom-4 left-1/2 h-[min(330px,40dvh)] -translate-x-1/2' : 'right-5 top-3 h-[210px]'
          }`}
        />
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 hidden h-[52px] border-t-[3px] border-ink bg-comic-yellow lg:block" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col px-5 pb-7 pt-5 lg:min-h-dvh lg:px-[52px] lg:py-10">
        <ol aria-label="Stappen" className="flex flex-wrap items-center gap-2 text-[13px] font-black">
          {STEPS.map((label, i) => {
            const n = i + 1
            const done = n < step
            return (
              <li
                key={label}
                aria-current={n === step ? 'step' : undefined}
                className={`flex h-8 items-center gap-1.5 rounded-full border-[2.5px] px-3 ${
                  done
                    ? 'border-ink bg-comic-green text-ink'
                    : n === step
                      ? 'border-ink bg-ink text-white'
                      : 'border-locked bg-white text-muted'
                }`}
              >
                {done ? <ComicCheck className="h-3.5 w-3.5" /> : n}
                <span className={n === step ? '' : 'sr-only min-[430px]:not-sr-only'}>{label}</span>
              </li>
            )
          })}
        </ol>
        <div className="mx-auto flex w-full max-w-[620px] flex-1 flex-col lg:mx-0">{children}</div>
      </div>
    </main>
  )
}
