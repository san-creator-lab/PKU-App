import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { formatDateNL, formatShortNL } from '@/lib/dates'
import { nl1, nlShort } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import type { TrendDay } from '@/lib/parentInsights'

const describe = (d: TrendDay): string =>
  d.state === 'before'
    ? 'nog niet begonnen'
    : d.state === 'none'
      ? d.isToday
        ? 'nog niets gelogd'
        : 'niet gelogd'
      : `${nl1(d.total)} g eiwit, ${gramsToPhe(d.total)} mg Phe${d.isToday ? ' tot nu toe' : ''}`

/**
 * Protein per day against the day budget. The whole plot is one control:
 * slide a finger over it, or use the arrow keys, to read any day. The value
 * of the chosen day is always written out below the bars.
 */
export function WeekChart({
  days,
  limit,
  onOpen,
}: {
  days: TrendDay[]
  limit: number
  onOpen?: (date: string) => void
}) {
  const plot = useRef<HTMLDivElement>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const top = useMemo(() => Math.max(limit * 1.3, ...days.map((d) => d.total * 1.04)), [days, limit])

  const found = days.findIndex((d) => d.date === picked)
  const index = found >= 0 ? found : days.length - 1
  const day = days[index]
  if (!day) return null

  const pick = (i: number) => setPicked(days[Math.min(days.length - 1, Math.max(0, i))].date)

  function onPointer(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' && e.type === 'pointermove' && e.buttons === 0) return
    const box = plot.current!.getBoundingClientRect()
    pick(Math.floor(((e.clientX - box.left) / box.width) * days.length))
  }

  function onKey(e: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -7, PageUp: 7 }[e.key]
    if (e.key === 'Home') pick(0)
    else if (e.key === 'End') pick(days.length - 1)
    else if (step) pick(index + step)
    else return
    e.preventDefault()
  }

  const gap = days.length > 14 ? 'gap-[3px]' : days.length > 7 ? 'gap-2' : 'gap-4'
  const middle = Math.floor((days.length - 1) / 2)

  return (
    <div>
      <div className="relative h-[150px]">
        <span
          aria-hidden="true"
          className="absolute left-0 translate-y-1/2 text-[13px] font-black text-red-text"
          style={{ bottom: `${(limit / top) * 100}%` }}
        >
          {nlShort(limit)} g
        </span>
        <div
          ref={plot}
          role="slider"
          tabIndex={0}
          aria-label="Eiwit per dag, kies een dag"
          aria-valuemin={1}
          aria-valuemax={days.length}
          aria-valuenow={index + 1}
          aria-valuetext={`${formatDateNL(day.date)}: ${describe(day)}`}
          onPointerDown={onPointer}
          onPointerMove={onPointer}
          onKeyDown={onKey}
          className={`absolute inset-y-0 left-[34px] right-0 flex cursor-pointer touch-pan-y items-end border-b-2 border-ink ${gap}`}
        >
          {days.map((d, i) => (
            <span
              key={d.date}
              data-day={d.date}
              data-state={d.state}
              className={`flex h-full min-w-0 flex-1 items-end justify-center rounded-t-[4px] ${
                i === index ? 'bg-paper-warm' : ''
              }`}
            >
              {d.state === 'none' ? (
                <span className="h-2 w-full max-w-[26px] rounded-t-[3px] border-2 border-b-0 border-dashed border-muted" />
              ) : d.state === 'before' ? null : (
                <span
                  className={`w-full max-w-[26px] rounded-t-[4px] border-b-0 border-ink ${
                    days.length > 14 ? 'border-[1.5px]' : 'border-2'
                  } ${d.state === 'over' ? 'bg-night' : 'bg-comic-green'} ${d.isToday ? 'hatched' : ''}`}
                  style={{ height: `max(5px, ${(d.total / top) * 100}%)` }}
                />
              )}
            </span>
          ))}
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-[34px] right-0 border-t-2 border-dashed border-red-text"
          style={{ bottom: `${(limit / top) * 100}%` }}
        />
      </div>

      <div aria-hidden="true" className="relative mt-1.5 flex justify-between pl-[34px] text-xs font-extrabold leading-4 text-muted">
        <span>{formatShortNL(days[0].date)}</span>
        <span>{formatShortNL(days[middle].date)}</span>
        <span>vandaag</span>
      </div>

      <div className="mt-2 flex min-h-[48px] items-center justify-between gap-3 rounded-[8px] bg-paper-calm pl-3 text-[13px] leading-[17px]">
        <p className="min-w-0 py-1.5">
          <span className="block font-black first-letter:uppercase">{formatDateNL(day.date)}</span>
          <span className="block font-bold text-muted">{describe(day)}</span>
        </p>
        {onOpen && day.state !== 'before' && (
          <button
            type="button"
            onClick={() => onOpen(day.date)}
            className="min-h-[48px] shrink-0 px-3.5 text-[13px] font-black underline underline-offset-4"
          >
            Open dag
          </button>
        )}
      </div>

      <ul className="mt-2.5 flex flex-wrap gap-x-3.5 gap-y-1 text-xs font-extrabold leading-4">
        <Key box="border-ink bg-comic-green">Binnen budget</Key>
        <Key box="border-ink bg-night">Erboven</Key>
        <Key box="border-dashed border-muted">Niet gelogd</Key>
      </ul>
    </div>
  )
}

function Key({ box, children }: { box: string; children: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden="true" className={`h-3 w-3 rounded-[2px] border-2 ${box}`} />
      {children}
    </li>
  )
}
