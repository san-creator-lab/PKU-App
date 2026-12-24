import { FuelCells } from '@/components/FuelTank'
import { nl1, nlShort } from '@/lib/format'
import type { LogPreview } from '@/lib/preview'

/** "Daarna zit je op": solid is in the tank, striped is what this choice adds, dots are kept for later. */
export function PreviewBox({ preview, kept }: { preview: LogPreview; kept?: { fuel: number; label: string } }) {
  const reserved = kept?.fuel ?? 0
  return (
    <div className="rounded-[10px] border-[2.5px] border-ink bg-paper-warm p-3">
      <div className="flex items-end justify-between gap-2">
        <p className="log-label">{preview.added > 0 ? 'Daarna zit je op' : 'Je zit nu op'}</p>
        <p className="comic-heading text-[36px] tabular-nums leading-none">
          {nl1(preview.total)} <span className="text-xl text-muted">van {nlShort(preview.limit)}</span>
        </p>
      </div>
      <div className="mt-2">
        <FuelCells
          total={preview.current}
          previewDelta={preview.added}
          reserved={reserved}
          limit={preview.limit}
          size="sm"
          framed={false}
        />
      </div>
      <p className="mt-2 text-[13px] font-extrabold leading-[18px]" aria-live="polite">
        {preview.text}
      </p>
      {kept && reserved > 0 && (
        <p className="mt-0.5 flex items-center gap-1.5 text-[13px] font-extrabold leading-[18px]">
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 rounded-[3px] border-2 border-ink bg-comic-blue-soft"
          />
          {preview.fits && preview.added > 0 && preview.total + reserved > preview.limit + 0.001
            ? `Maar ${kept.label} past er dan niet meer bij.`
            : `${nl1(reserved)} is bewaard voor ${kept.label}.`}
        </p>
      )}
    </div>
  )
}
