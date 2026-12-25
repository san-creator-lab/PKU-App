import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { ComicPlus } from '@/components/ComicIcons'
import { FoodIcon } from '@/components/FoodIcon'
import { FitTag } from '@/components/log/FitTag'
import { nl1, nl2 } from '@/lib/format'
import { amountText, servingText, type Amount, type PlateFood, type PlateItem } from '@/lib/plate'

interface PickProps {
  food: PlateFood
  /** Set when it already lies on the plate. */
  onPlate?: PlateItem
  /** The amount one tap will add. */
  amount?: Amount
  /** That amount is how it went the last time. */
  usual?: boolean
  /** Whether that amount still fits in today's tank. */
  fits: boolean
  fuel: number
  onPick: () => void
}

const spoken = (food: PlateFood, onPlate?: PlateItem, bord = 'je') =>
  onPlate ? `${food.name}, ligt op ${bord} bord: ${amountText(onPlate.amount)}. Nog een erbij` : `${food.name} op ${bord} bord`

/** Big picture tile for what is eaten often: tap and it is on the plate. */
export function PickTile({ food, onPlate, amount, fits, fuel, onPick }: PickProps) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      aria-label={spoken(food, onPlate)}
      onClick={onPick}
      className={`relative flex min-h-[124px] flex-col items-center gap-1 rounded-[12px] border-[3px] border-ink px-1.5 pb-2 pt-2.5 text-center text-ink ${
        onPlate ? 'bg-comic-yellow shadow-[4px_4px_0_#141414]' : 'bg-white shadow-[2px_2px_0_#141414]'
      }`}
    >
      <FoodIcon name={food.name} category={food.category} emoji={food.emoji} size="lg" className="!border-0 !bg-transparent" />
      <span className="line-clamp-2 w-full flex-1 text-[13px] font-black leading-4 [overflow-wrap:anywhere]">{food.name}</span>
      <span className="flex items-center gap-1.5">
        <span className="font-comic text-[22px] font-extrabold leading-none tabular-nums">{nl1(fuel)}</span>
        {!onPlate && fits && <FitTag fits className="!min-w-0 !px-1.5" />}
      </span>
      <Corner item={onPlate} hint={amount} />
    </motion.button>
  )
}

/** Plus, or how much of it is on the plate already. */
function Corner({ item, hint }: { item?: PlateItem; hint?: Amount }) {
  if (item) {
    return (
      <motion.span
        key={amountText(item.amount)}
        initial={{ scale: 1.6 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 500, damping: 18 }}
        className="absolute -right-2 -top-2.5 rounded-[7px] border-[2.5px] border-ink bg-ink px-1.5 text-sm font-black leading-6 text-white"
      >
        {amountText(item.amount)}
      </motion.span>
    )
  }
  const usual = hint && !(hint.kind === 'portion' && hint.qty === 1) ? amountText(hint) : null
  return (
    <span className="absolute right-1.5 top-1.5 flex items-center rounded-[6px] bg-paper-warm px-1 text-xs font-black leading-6">
      {usual ?? <ComicPlus className="h-3.5 w-3.5" />}
    </span>
  )
}

/** One product per line, for search results and groups. */
export function PickRow({ food, onPlate, amount, usual = false, fits, fuel, onPick, parent = false, trailing }: PickProps & { parent?: boolean; trailing?: ReactNode }) {
  const detail = amount && !(amount.kind === 'portion' && amount.qty === 1) ? `${usual ? 'meestal ' : ''}${amountText(amount)}` : servingText(food)
  return (
    <div
      className={`flex min-h-[60px] items-stretch rounded-[10px] border-[2.5px] border-ink text-ink transition-colors ${
        onPlate ? 'bg-comic-yellow shadow-[3px_3px_0_#141414]' : 'bg-white'
      }`}
    >
      <button
        type="button"
        aria-label={spoken(food, onPlate, parent ? 'het' : 'je')}
        onClick={onPick}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-[8px] py-1.5 pl-3 pr-2.5 text-left active:bg-paper-warm"
      >
        <FoodIcon name={food.name} category={food.category} emoji={food.emoji} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 hyphens-auto text-[15px] font-black leading-[19px] [overflow-wrap:anywhere]">{food.name}</span>
          <span className={`block truncate text-xs font-bold leading-4 ${onPlate ? 'text-ink' : 'text-muted'}`}>{detail}</span>
        </span>
        {!parent && !onPlate && <FitTag fits={fits} className="max-[420px]:max-w-[62px] max-[420px]:whitespace-normal" />}
        <span className="min-w-[38px] shrink-0 text-right font-comic text-2xl font-extrabold leading-none tabular-nums">
          {parent ? nl2(fuel) : nl1(fuel)}
        </span>
        <span
          className={`flex h-9 min-w-9 shrink-0 items-center justify-center rounded-[8px] border-[2.5px] border-ink px-1.5 text-sm font-black ${
            onPlate ? 'bg-ink text-white' : 'bg-comic-yellow'
          }`}
          aria-hidden="true"
        >
          {onPlate ? amountText(onPlate.amount) : <ComicPlus className="h-4 w-4" />}
        </span>
      </button>
      {trailing}
    </div>
  )
}

/** A whole meal to repeat, or one that was laid out by a parent. */
export function MealCardPick({
  label,
  items,
  fuel,
  tone = 'white',
  action = 'Zet op bord',
  done = false,
  parent = false,
  onPick,
}: {
  label: string
  items: readonly PlateItem[]
  fuel: number
  tone?: 'white' | 'blue'
  action?: string
  /** Everything of it is on the plate. */
  done?: boolean
  parent?: boolean
  onPick: () => void
}) {
  const names = items.map((i) => (i.amount.kind === 'portion' && i.amount.qty === 1 ? i.name : `${i.name} ${amountText(i.amount)}`))
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.98 }}
      onClick={onPick}
      disabled={done}
      aria-label={`${label}: ${names.join(', ')}. ${done ? (parent ? 'Ligt op het bord' : 'Ligt op je bord') : action}`}
      className={`flex w-full flex-col gap-1.5 rounded-[12px] border-[3px] border-ink p-3 text-left text-ink ${
        done ? 'bg-comic-yellow' : tone === 'blue' ? 'bg-comic-blue-soft shadow-[4px_4px_0_#141414]' : 'bg-white shadow-[3px_3px_0_#141414]'
      }`}
    >
      <span className="flex w-full items-center gap-2.5">
        <span className="flex shrink-0 -space-x-3.5" aria-hidden="true">
          {items.slice(0, 3).map((i, n) => (
            <span key={i.key} style={{ rotate: `${[-5, 4, -3][n]}deg` }}>
              <FoodIcon name={i.name} category={i.category} emoji={i.emoji} size="sm" className="!rounded-full bg-white" />
            </span>
          ))}
        </span>
        <span lang="nl" className={`comic-heading min-w-0 flex-1 hyphens-auto [overflow-wrap:anywhere] ${label.length > 11 ? 'text-base leading-[17px]' : 'text-xl leading-5'}`}>
          {label}
        </span>
        <span className="font-comic text-[26px] font-extrabold leading-none tabular-nums">{parent ? nl2(fuel) : nl1(fuel)}</span>
      </span>
      <span className="flex w-full flex-1 items-end gap-2">
        <span className="line-clamp-2 min-w-0 flex-1 text-[13px] font-bold leading-[17px] [overflow-wrap:anywhere]">{names.join(', ')}</span>
        <span className="shrink-0 whitespace-nowrap rounded-[6px] border-2 border-ink bg-ink px-2 text-xs font-black leading-5 text-white">
          {done ? (parent ? 'Op het bord' : 'Op je bord') : action}
        </span>
      </span>
    </motion.button>
  )
}
