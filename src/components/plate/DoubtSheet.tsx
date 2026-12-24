import { FoodIcon } from '@/components/FoodIcon'
import { Sheet } from '@/components/Sheet'
import type { DoubtItem } from '@/hooks/useLogPlate'
import type { MealType } from '@/lib/backend'
import { nlShort } from '@/lib/format'
import { MEAL_SHORT } from '@/lib/i18n'
import { amountText, type PlateItem } from '@/lib/plate'

function question({ item, doubt }: DoubtItem, meal: MealType): string {
  switch (doubt) {
    case 'weight':
      return `${amountText(item.amount)}? Dat is veel meer dan anders.`
    case 'label':
      return `${nlShort(item.per100)} per 100 g? Kijk even naar de komma.`
    case 'much':
      return 'Dit vult bijna je hele tank.'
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
  onClose,
}: {
  doubts: DoubtItem[] | null
  meal: MealType
  onConfirm: () => void
  onFix: (item: PlateItem) => void
  onClose: () => void
}) {
  return (
    <Sheet open={doubts !== null} onClose={onClose} title="Even checken">
      <div className="flex flex-col gap-3 pb-4 lg:pb-0">
        <ul className="flex flex-col gap-2.5">
          {(doubts ?? []).map((d) => (
            <li key={d.item.key} className="flex items-center gap-3 rounded-[10px] border-[2.5px] border-ink bg-paper-warm p-3">
              <FoodIcon name={d.item.name} category={d.item.category} emoji={d.item.emoji} size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-black leading-5 [overflow-wrap:anywhere]">{d.item.name}</p>
                <p className="text-sm font-bold leading-[18px]">{question(d, meal)}</p>
              </div>
              <button
                type="button"
                onClick={() => onFix(d.item)}
                className="min-h-[48px] shrink-0 rounded-[8px] border-[2.5px] border-ink bg-white px-3 text-sm font-black"
              >
                Aanpassen
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          data-autofocus
          onClick={onConfirm}
          className="comic-heading min-h-[60px] rounded-[12px] border-[3px] border-ink bg-comic-yellow text-[26px] shadow-[4px_4px_0_#141414] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#141414]"
        >
          Klopt, loggen!
        </button>
      </div>
    </Sheet>
  )
}
