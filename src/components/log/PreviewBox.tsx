import { FuelCells } from '@/components/FuelTank'
import { nl1, nlShort } from '@/lib/format'
import type { LogPreview } from '@/lib/preview'

/** "Daarna zit je op": solid is in the tank, striped is what this choice adds. */
export function PreviewBox({ preview }: { preview: LogPreview }) {
  return (
    <div className="rounded-[10px] border-[2.5px] border-ink bg-paper-warm p-3">
      <div className="flex items-end justify-between gap-2">
        <p className="log-label">{preview.added > 0 ? 'Daarna zit je op' : 'Je zit nu op'}</p>
        <p className="comic-heading text-[40px] tabular-nums leading-none">
          {nl1(preview.total)} <span className="text-xl text-muted">van {nlShort(preview.limit)}</span>
        </p>
      </div>
      <div className="mt-2">
        <FuelCells
          total={preview.current}
          previewDelta={preview.added}
          limit={preview.limit}
          size="sm"
          framed={false}
        />
      </div>
      <p className="mt-2 text-[13px] font-extrabold leading-[18px]" aria-live="polite">
        {preview.text}
      </p>
    </div>
  )
}
