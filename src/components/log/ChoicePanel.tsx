import type { ReactNode } from 'react'
import { ComicSearch } from '@/components/ComicIcons'
import { useDayFuel } from '@/hooks/useDayFuel'
import { previewLog } from '@/lib/preview'
import { PreviewBox } from './PreviewBox'

/** Fixed right column on tablets: always in view while the list scrolls. */
export function SidePanel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <aside
      aria-label={label}
      className="sticky top-6 flex h-[min(730px,calc(100dvh-124px))] min-h-[520px] flex-col rounded-[14px] border-[3px] border-ink bg-white p-5 shadow-[6px_6px_0_#141414] [@media(max-height:800px)]:h-[calc(100dvh-116px)] [@media(max-height:800px)]:p-4"
    >
      {children}
    </aside>
  )
}

/** Nothing chosen yet: show where the tank stands and what to do. */
export function EmptyChoice({ title, text }: { title: string; text: string }) {
  const day = useDayFuel()
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
        <span className="flex h-20 w-20 -rotate-[5deg] items-center justify-center rounded-[14px] border-[3px] border-dashed border-locked bg-paper-warm text-ink">
          <ComicSearch className="h-10 w-10" />
        </span>
        <h2 className="comic-heading text-[28px]">{title}</h2>
        <p className="max-w-[250px] text-[15px] font-bold leading-5 text-muted">{text}</p>
      </div>
      <PreviewBox preview={previewLog(day.total, 0, day.limit)} />
    </div>
  )
}
