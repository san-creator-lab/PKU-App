import type { ReactNode } from 'react'
import { HqTitle } from '@/components/hq/kit'
import { Panel, Switch } from '@/components/ui'

export function Section({ title, sub, children }: { title: string; sub?: ReactNode; children: ReactNode }) {
  return (
    <Panel mode="parent" aria-label={title} className="flex flex-col p-4 lg:px-[18px]">
      <HqTitle sub={sub}>{title}</HqTitle>
      <div className="mt-3 flex flex-col">{children}</div>
    </Panel>
  )
}

/** A rule with its switch, separated by hairlines. */
export function SwitchRow({
  title,
  sub,
  checked,
  onChange,
}: {
  title: string
  sub?: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <div className="flex min-h-[57px] items-center justify-between gap-4 border-b-[1.5px] border-line-soft py-1.5 last:border-0">
      <div className="min-w-0">
        <p className="text-sm font-black leading-[18px]">{title}</p>
        {sub && <p className="text-xs font-bold leading-4 text-muted">{sub}</p>}
      </div>
      <Switch aria-label={title} checked={checked} onChange={onChange} />
    </div>
  )
}
