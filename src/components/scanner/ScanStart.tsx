import { useState, type FormEvent } from 'react'
import { ComicSearch } from '@/components/ComicIcons'
import { FoodIcon } from '@/components/FoodIcon'
import { PreviewBox } from '@/components/log/PreviewBox'
import { useDayFuel } from '@/hooks/useDayFuel'
import type { Scanner } from '@/hooks/useScanner'
import { DEMO_BARCODES } from '@/lib/openfoodfacts'
import { previewLog } from '@/lib/preview'
import { recentScans } from '@/lib/scanMemory'
import { ExampleLabel } from './Examples'

const EXAMPLES = DEMO_BARCODES.filter((p) => ['Heinz', 'Alpro', 'Violife', 'Oreo'].includes(p.brand ?? ''))

/** Beside the camera before anything was found: what to do, or type the code. */
export function ScanStart({ scanner: s, parent = false }: { scanner: Scanner; parent?: boolean }) {
  const day = useDayFuel()
  const [ean, setEan] = useState('')
  const [recent] = useState(() => recentScans(6))
  const tank = parent ? null : (
    <div className="mt-auto">
      <PreviewBox preview={previewLog(day.total, 0, day.limit)} />
    </div>
  )

  if (s.phase === 'processing') {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 py-6 text-center" role="status">
        <span className="scan-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <h2 className="comic-heading text-[28px]">{s.busyCode ? 'Even opzoeken' : 'Röntgenblik aan'}</h2>
        <p className="max-w-[250px] text-[15px] font-bold leading-5 text-muted">
          {s.busyCode ? 'Ik zoek welk product dit is.' : `Ik zoek ${parent ? 'het eiwit' : 'de brandstof'} op het etiket.`}
        </p>
      </div>
    )
  }

  if (s.mode === 'ocr') {
    return (
      <div className="flex flex-1 flex-col gap-4">
        <h2 className="comic-heading text-[26px]">Zo werkt het</h2>
        <div className="flex items-center gap-4">
          <ExampleLabel className="h-[150px] shrink-0" />
          <ol className="flex flex-col gap-2.5 text-[15px] font-extrabold leading-5">
            {['Zoek dit tabelletje op de verpakking.', 'Houd het recht in het vizier.', 'Tik op de gele knop.'].map((step, i) => (
              <li key={step} className="flex gap-2">
                <span className="comic-heading flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-base text-white">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </div>
        {tank}
      </div>
    )
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    void s.lookUp(ean)
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div>
        <h2 className="comic-heading text-[26px]">Houd de streepjes in beeld</h2>
        <p className="mt-1.5 text-[15px] font-bold leading-5 text-muted">
          Lukt het niet? Typ de cijfers onder de streepjes.
        </p>
      </div>
      <form className="flex gap-2" onSubmit={submit}>
        <input
          className="h-[52px] min-w-0 flex-1 rounded-[8px] border-[3px] border-ink bg-white px-3 text-lg font-extrabold tabular-nums tracking-wide text-ink placeholder:text-muted"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Typ de cijfers"
          value={ean}
          onChange={(e) => setEan(e.target.value.replace(/\D/g, '').slice(0, 14))}
          aria-label="Streepjescode invoeren"
        />
        <button
          type="submit"
          disabled={ean.length < 8}
          className="comic-heading flex h-[52px] shrink-0 items-center gap-1.5 rounded-[8px] border-[3px] border-ink bg-comic-yellow px-4 text-xl text-ink shadow-[3px_3px_0_#141414] transition active:translate-x-px active:translate-y-px disabled:bg-paper-warm disabled:text-muted disabled:shadow-none"
        >
          <ComicSearch className="h-5 w-5" />
          Zoek
        </button>
      </form>
      <div>
        <p className="log-label">{recent.length > 0 ? 'Laatst gescand' : 'Probeer er eentje'}</p>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {recent.map((p) => (
            <button
              key={p.code}
              type="button"
              onClick={() => void s.lookUp(p.code)}
              className="flex min-h-[52px] items-center gap-2 rounded-[8px] border-[2.5px] border-ink bg-white px-2 text-left text-[13px] font-black leading-4 text-ink transition active:translate-y-px"
            >
              <FoodIcon name={p.name} emoji={p.emoji} size="sm" />
              <span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere]">{p.name}</span>
            </button>
          ))}
          {recent.length === 0 && EXAMPLES.map((p) => (
            <button
              key={p.code}
              type="button"
              onClick={() => void s.lookUp(p.code)}
              className="flex min-h-[52px] items-center gap-2 rounded-[8px] border-[2.5px] border-ink bg-white px-2 text-left text-[13px] font-black leading-4 text-ink transition active:translate-y-px"
            >
              <FoodIcon name={p.name} emoji={p.emoji} size="sm" />
              {p.brand}
            </button>
          ))}
        </div>
      </div>
      {tank}
    </div>
  )
}
