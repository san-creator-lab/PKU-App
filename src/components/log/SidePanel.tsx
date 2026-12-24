import type { ReactNode } from 'react'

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
