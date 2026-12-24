import { PowerIcon } from '@/components/PowerIcon'
import type { LogRewardPreview } from '@/lib/preview'

/** What this log earns, straight from the real reward rules. */
export function RewardHint({ reward }: { reward: LogRewardPreview }) {
  const parts = [
    `+${reward.xp} XP`,
    reward.stamp ? `stempel ${reward.stamp} van 4` : null,
    reward.tokens > 0 ? `+${reward.tokens} ${reward.tokens === 1 ? 'speelbeurt' : 'speelbeurten'}` : null,
  ].filter(Boolean)
  return (
    <div className="flex flex-col items-center gap-1 text-center [@media(max-height:800px)]:flex-row [@media(max-height:800px)]:justify-center [@media(max-height:800px)]:gap-2 [@media(max-height:800px)]:text-xs text-[13px] font-extrabold leading-[18px] text-muted">
      <p className="whitespace-nowrap">{parts.join(' · ')}</p>
      {reward.power && (
        <p className="flex items-center gap-1.5 whitespace-nowrap text-ink">
          <PowerIcon id={reward.power.id} className="h-5 w-5 shrink-0" />
          {reward.power.name} aan<span className="[@media(max-height:800px)]:hidden"> in het spel</span>
        </p>
      )}
    </div>
  )
}
