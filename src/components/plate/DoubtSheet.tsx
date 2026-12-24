import { FoodIcon } from '@/components/FoodIcon'
import { Sheet } from '@/components/Sheet'
import type { DoubtItem } from '@/hooks/useLogPlate'
import type { MealType } from '@/lib/backend'
import { nl2, nlShort } from '@/lib/format'
import { MEAL_SHORT } from '@/lib/i18n'
import { amountText, itemFuel, type PlateItem } from '@/lib/plate'

function question({ item, doubt, usual }: DoubtItem, meal: MealType, parent: boolean): string {
  switch (doubt) {
    case 'weight':
      return `${amountText(item.amount)}? Dat is veel meer dan anders.`
    case 'label':
      return `${nlShort(item.per100)} per 100 g? Kijk even naar de komma.`
    case 'other':
      return parent ? `Meestal is het ${usual?.name ?? 'iets anders'}.` : `Meestal neem je ${usual?.name ?? 'iets anders'}.`
    case 'much':
      return parent ? `${nl2(itemFuel(item))} g eiwit in één product. Klopt dat?` : 'Dit vult bijna je hele tank.'
    case 'again':
      return `Staat al bij ${MEAL_SHORT[meal].toLowerCase()}. Nog een keer?`
  }
}

/** One calm question before logging when a number looks like a slip. Never a refusal. */
export function DoubtSheet({
  doubts,
  meal,
  onConfirm,
  onFix,
  onSwap,
  onClose,
  parent = false,
}: {
  doubts: DoubtItem[] | null
  meal: MealType
  onConfirm: () => void
  onFix: (item: PlateItem) => void
  onSwap: (from: PlateItem, to: PlateItem) => void
  onClose: () => void
  parent?: boolean
}) {
  return (
    <Sheet open={doubts !== null} onClose={onClose} title="Even checken">
      <div className="flex flex-col gap-3 pb-4 lg:pb-0">
        <ul className="flex flex-col gap-2.5">
          {(doubts ?? []).map((d) => (
            <li key={d.item.key} className="flex flex-wrap items-center gap-3 rounded-[10px] border-[2.5px] border-ink bg-paper-warm p-3">
              <FoodIcon name={d.item.name} category={d.item.category} emoji={d.item.emoji} size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-black leading-5 [overflow-wrap:anywhere]">{d.item.name}</p>
                <p className="text-sm font-bold leading-[18px]">{question(d, meal, parent)}</p>
              </div>
              <button
                type="button"
                onClick={() => onFix(d.item)}
                className="min-h-[48px] shrink-0 rounded-[8px] border-[2.5px] border-ink bg-white px-3 text-sm font-black"
              >
                Aanpassen
              </button>
              {d.usual && (
                <button
                  type="button"
                  onClick={() => onSwap(d.item, d.usual!)}
                  className="flex min-h-[52px] w-full items-center gap-2.5 rounded-[8px] border-[2.5px] border-ink bg-blue-soft px-2.5 text-left text-[15px] font-black leading-5"
                >
                  <FoodIcon name={d.usual.name} category={d.usual.category} emoji={d.usual.emoji} size="sm" />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">Wissel voor {d.usual.name}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
        <button
          type="button"
          data-autofocus
          onClick={onConfirm}
          className="comic-heading min-h-[60px] rounded-[12px] border-[3px] border-ink bg-comic-yellow text-[26px] shadow-[4px_4px_0_#141414] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#141414]"
        >
          {parent ? 'Klopt, opslaan' : 'Klopt, loggen!'}
        </button>
      </div>
    </Sheet>
  )
}
