import { useRef } from 'react'
import { ComicRays } from '@/components/ComicRays'
import { ComicScanFrame, ComicSun } from '@/components/ComicIcons'
import type { Scanner } from '@/hooks/useScanner'
import { ExampleBarcode, ExampleLabel } from './Examples'

const CORNERS = [
  'left-0 top-0 border-l-[6px] border-t-[6px]',
  'right-0 top-0 border-r-[6px] border-t-[6px]',
  'left-0 bottom-0 border-l-[6px] border-b-[6px]',
  'right-0 bottom-0 border-r-[6px] border-b-[6px]',
]

/** Night-blue camera panel with visor, mode switch and shutter. */
export function Viewfinder({ scanner: s }: { scanner: Scanner }) {
  const file = useRef<HTMLInputElement>(null)
  const live = s.phase === 'camera'
  const busy = s.phase === 'processing'
  const done = s.phase === 'confirm' || s.phase === 'fallback'
  const noCamera = live && s.cameraAsked && !s.cameraReady

  const status = busy
    ? s.busyCode
      ? `Code ${s.busyCode} opzoeken…`
      : 'Ik lees het etiket…'
    : done
      ? s.phase === 'confirm'
        ? 'Scan gelukt!'
        : 'Even samen kijken'
      : noCamera
        ? 'Camera staat uit'
        : s.mode === 'barcode'
          ? 'Scant vanzelf!'
          : 'Klaar om te scannen!'

  return (
    <section
      aria-label="Camera"
      className={`relative flex flex-col overflow-hidden rounded-[14px] border-[3px] border-ink bg-night shadow-[6px_6px_0_#141414] lg:h-full lg:min-h-[520px] ${
        done ? 'h-[236px]' : 'h-[min(56dvh,470px)]'
      }`}
    >
      <div className="relative z-10 flex items-center justify-between gap-2 p-3 lg:p-5">
        <div role="tablist" aria-label="Scanmodus" className="flex rounded-[10px] border-[2.5px] border-white bg-[#0C1020] p-1">
          {(
            [
              ['barcode', 'Streepjescode'],
              ['ocr', 'Etiket'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={s.mode === key}
              onClick={() => s.reset(key)}
              className={`min-h-[48px] rounded-[7px] px-3.5 text-[15px] font-black transition focus-visible:outline-white ${
                s.mode === key ? 'bg-comic-yellow text-ink' : 'text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {s.torch && live && (
          <button
            type="button"
            aria-pressed={s.torch.on}
            aria-label="Zaklamp"
            onClick={s.torch.toggle}
            className={`flex h-[52px] w-[52px] items-center justify-center rounded-[10px] border-[2.5px] focus-visible:outline-white ${
              s.torch.on ? 'border-ink bg-comic-yellow text-ink' : 'border-white bg-[#0C1020] text-white'
            }`}
          >
            <ComicSun className="h-7 w-7" />
          </button>
        )}
      </div>

      <div className="absolute inset-0">
        {live && !noCamera && (
          <video ref={s.videoRef} className="h-full w-full object-cover" playsInline muted />
        )}
        {s.snapshot && !live && <img src={s.snapshot} alt="Jouw scan" className="h-full w-full object-cover" />}
        {(noCamera || (done && !s.snapshot) || (busy && !s.snapshot)) && <ComicRays cy={46} />}
      </div>

      <div className="relative min-h-0 flex-1">
        {(live || busy) && (
          <div
            className={`absolute left-1/2 top-1/2 w-[82%] max-w-[440px] -translate-x-1/2 -translate-y-1/2 ${
              s.mode === 'barcode' ? 'h-[62%] max-h-[230px]' : 'h-[92%] max-h-[400px]'
            }`}
          >
            {!noCamera && !(busy && !s.snapshot) && (
              <div aria-hidden="true" className="absolute inset-0 shadow-[0_0_0_9999px_rgba(12,16,32,0.55)]" />
            )}
            {CORNERS.map((c) => (
              <span key={c} aria-hidden="true" className={`absolute h-11 w-11 border-comic-yellow ${c}`} />
            ))}
            {(noCamera || (busy && !s.snapshot)) && (
              <div className="absolute inset-0 flex items-center justify-center p-6">
                {s.mode === 'barcode' ? <ExampleBarcode code={s.busyCode} /> : <ExampleLabel />}
              </div>
            )}
            {(!noCamera || busy) && <span aria-hidden="true" className="scan-line" />}
          </div>
        )}
        {done && (
          <div className="absolute inset-0 flex items-center justify-center">
            {!s.snapshot && s.find?.product && <ExampleBarcode code={s.find.product.code} />}
            <p
              className={`comic-heading absolute bottom-3 rounded-[8px] border-[3px] border-ink px-4 py-1.5 text-[26px] shadow-[4px_4px_0_#0C1020] lg:bottom-8 lg:text-[34px] ${
                s.phase === 'confirm' ? '-rotate-[4deg] bg-comic-red text-white' : 'rotate-[3deg] bg-white text-ink'
              }`}
            >
              {s.phase === 'confirm' ? 'Gevonden!' : 'Hmm…'}
            </p>
          </div>
        )}
      </div>

      <div
        className={`relative z-10 min-h-[84px] items-center justify-between gap-3 border-t-[3px] border-ink bg-[#0C1020] px-3 py-3 lg:grid lg:min-h-[118px] lg:grid-cols-[1fr_auto_1fr] lg:px-6 ${
          done ? 'hidden' : 'grid grid-cols-[1fr_auto_1fr]'
        }`}
      >
        <button
          type="button"
          onClick={() => file.current?.click()}
          disabled={busy}
          className="min-h-[48px] justify-self-start rounded-[8px] border-[2.5px] border-white px-3 text-[15px] font-black text-white focus-visible:outline-white disabled:opacity-50 lg:px-4"
        >
          Kies foto
        </button>
        {s.mode === 'ocr' && !done ? (
          <button
            type="button"
            onClick={() => void s.capture()}
            disabled={!live || !s.cameraReady}
            aria-label="Maak foto van etiket"
            className="flex h-[68px] w-[68px] items-center justify-center rounded-full border-[3px] border-ink bg-comic-yellow text-ink shadow-[0_0_0_4px_#fff] transition focus-visible:outline-white active:scale-90 disabled:opacity-40 lg:h-[82px] lg:w-[82px]"
          >
            <ComicScanFrame className="h-9 w-9" />
          </button>
        ) : (
          <span />
        )}
        <p className="text-right text-[14px] font-black leading-[18px] text-comic-yellow lg:text-[15px]" aria-live="polite">
          {status}
        </p>
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Kies een foto"
        onChange={(e) => {
          void s.readFile(e.target.files?.[0] ?? null)
          e.target.value = ''
        }}
      />
    </section>
  )
}
