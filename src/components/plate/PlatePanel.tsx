import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { ComicCross, ComicMinus, ComicPlus } from '@/components/ComicIcons'
import { FoodIcon } from '@/components/FoodIcon'
import { LogButton } from '@/components/log/LogButton'
import { PreviewBox } from '@/components/log/PreviewBox'
import { RewardHint } from '@/components/log/RewardHint'
import { useDayFuel } from '@/hooks/useDayFuel'
import { useDayPlan } from '@/hooks/useDayPlan'
import type { useLogPlate } from '@/hooks/useLogPlate'
import { usePlate } from '@/hooks/usePlate'
import type { MealType } from '@/lib/backend'
import { nl1 } from '@/lib/format'
import { buzz } from '@/lib/haptics'
import { MEAL_SHORT } from '@/lib/i18n'
import { amountDetail, amountText, itemFuel, plateFuel, type PlateItem } from '@/lib/plate'
import { logRewardPreview, previewLog } from '@/lib/preview'
import { MomentPicker } from './MomentPicker'
import { PlateArt } from './PlateArt'

/** "Jouw bord": what is on it, how much, and what that does to the tank. */
export function PlatePanel({
  meal,
  logging,
  pickMoment = false,
  onEdit,
}: {
  meal: MealType
  pickMoment?: boolean
  logging: ReturnType<typeof useLogPlate>
  /** Opens the scale for one product. */
  onEdit: (item: PlateItem) => void
}) {
  const items = usePlate((s) => s.items)
  const day = useDayFuel()
  const plan = useDayPlan()
  const fuel = plateFuel(items)
  const preview = previewLog(day.total, fuel, day.limit)
  const kept = { fuel: plan.reserved(meal), label: plan.reservedFor(meal) }

  if (items.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 pb-3 text-center">
          <PlateArt items={items} className="w-[min(190px,52%)] -rotate-[4deg]" />
          <h2 className="comic-heading text-[30px]">Jouw bord</h2>
          <p className="max-w-[260px] text-[15px] font-bold leading-5 text-muted">
            Tik op eten. Dan komt het op je bord. Alles samen log je in één keer.
          </p>
        </div>
        <PreviewBox preview={preview} kept={kept} />
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-4 pb-2.5">
        <PlateArt
          items={items}
          zap={logging.phase === 'zap'}
          className="w-[104px] shrink-0 [@media(max-height:760px)]:w-[84px]"
        />
        <div className="min-w-0 flex-1">
          <h2 className="comic-heading text-[28px] leading-7">Jouw bord</h2>
          <p className="text-sm font-extrabold leading-5 text-muted">
            {MEAL_SHORT[meal]} · {items.length} {items.length === 1 ? 'ding' : 'dingen'}
          </p>
          <p className="mt-0.5 font-comic text-[32px] font-extrabold leading-8 tabular-nums">
            +{nl1(fuel)} <span className="font-display text-sm font-black text-muted">brandstof</span>
          </p>
        </div>
      </div>

      <ul className="log-scroll flex min-h-[64px] flex-1 flex-col gap-2 overflow-y-auto pb-3 pt-1" aria-label="Op je bord">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <PlateRow key={item.key} item={item} onEdit={() => onEdit(item)} />
          ))}
        </AnimatePresence>
      </ul>

      <div className="shrink-0 space-y-2.5 bg-inherit pt-0.5">
        {pickMoment && (
          <div className="pt-1.5">
            <MomentPicker value={meal} stamped={day.stamped} onChange={usePlate.getState().setMeal} compact />
          </div>
        )}
        <PreviewBox preview={preview} kept={kept} />
        {logging.failed && (
          <p role="alert" className="text-center text-sm font-extrabold text-red-text">
            Loggen lukte niet. Je bord staat er nog!
          </p>
        )}
        <LogButton busy={logging.phase !== 'idle'} onClick={logging.log} />
        <RewardHint
          reward={logRewardPreview({
            source: items.some((i) => i.source === 'scan') ? 'scan' : 'library',
            meal,
            stamped: day.stamped,
            tokens: day.tokens,
            count: items.length,
          })}
        />
      </div>
    </div>
  )
}

const ROUND = 'flex h-12 w-12 shrink-0 items-center justify-center text-ink active:bg-paper-warm'

function PlateRow({ item, onEdit }: { item: PlateItem; onEdit: () => void }) {
  const { step } = usePlate.getState()
  const touched = usePlate((s) => s.touched === item.key)
  const row = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (touched) row.current?.scrollIntoView?.({ block: 'nearest' })
  }, [touched, item.amount])

  const last = item.amount.kind === 'weight' ? item.amount.grams <= 5 : item.amount.qty <= 0.5
  return (
    <motion.li
      ref={row}
      layout="position"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24, transition: { duration: 0.12 } }}
      transition={{ type: 'spring', stiffness: 500, damping: 34 }}
      className="flex items-center gap-2"
    >
      <FoodIcon name={item.name} category={item.category} emoji={item.emoji} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[14px] font-black leading-[17px] [overflow-wrap:anywhere]">{item.name}</p>
        <p className="truncate text-xs font-bold leading-4 text-muted">
          <span className="font-black text-ink">{nl1(itemFuel(item))}</span> · {amountDetail(item)}
        </p>
      </div>
      <div className="flex shrink-0 items-stretch overflow-hidden rounded-[10px] border-[2.5px] border-ink bg-white">
        <button
          type="button"
          className={ROUND}
          aria-label={last ? `Haal ${item.name} van je bord` : `Minder ${item.name}`}
          onClick={() => {
            buzz(8)
            step(item.key, -1)
          }}
        >
          {last ? <ComicCross className="h-4 w-4" /> : <ComicMinus className="h-5 w-5" />}
        </button>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Hoeveel ${item.name}? Nu ${amountText(item.amount)}`}
          className="min-w-[52px] border-x-2 border-ink bg-comic-yellow px-1.5 text-[15px] font-black tabular-nums active:bg-paper-warm"
        >
          {amountText(item.amount)}
        </button>
        <button
          type="button"
          className={ROUND}
          aria-label={`Meer ${item.name}`}
          onClick={() => {
            buzz(8)
            step(item.key, 1)
          }}
        >
          <ComicPlus className="h-5 w-5" />
        </button>
      </div>
    </motion.li>
  )
}
