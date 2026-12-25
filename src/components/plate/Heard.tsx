import { useState } from 'react'
import { ComicCheck, ComicPencil } from '@/components/ComicIcons'
import { FoodIcon } from '@/components/FoodIcon'
import { nl1, nl2 } from '@/lib/format'
import { amountFor, type ReadItem } from '@/lib/mealText'
import { amountDetail, amountText, fuelOf, toItem, type Amount, type PlateFood, type PlateItem } from '@/lib/plate'

export interface Resolved {
  food: PlateFood | null
  amount: Amount
  /** Still something to answer. */
  open: 'choose' | 'amount' | 'unknown' | null
}

/**
 * What the app read in a sentence. Clear things are ticked; where the choice
 * matters (ordinary bread or low-protein bread) it asks first.
 */
export function Heard({
  text,
  items,
  parent = false,
  onAmount,
  onUnknown,
  onAdd,
  action = 'Zet op mijn bord',
}: {
  text: string
  items: readonly ReadItem[]
  parent?: boolean
  /** Opens the scale; answers with the chosen amount. */
  onAmount: (food: PlateFood, amount: Amount, done: (amount: Amount) => void) => void
  onUnknown: (name: string) => void
  /** The resolved things, and the words that are still open. */
  onAdd: (items: PlateItem[], rest: string) => void
  action?: string
}) {
  const [answers, setAnswers] = useState<{ text: string; by: Record<string, Partial<Resolved>> }>({ text, by: {} })
  const by = answers.text === text ? answers.by : {}
  const answer = (part: string, a: Partial<Resolved>) => setAnswers({ text, by: { ...by, [part]: { ...by[part], ...a } } })

  const rows = items.map((item, i) => {
    const key = `${i}-${item.text}`
    const given = by[key]
    const resolved: Resolved = {
      food: given?.food ?? item.food,
      amount: given?.amount ?? item.amount,
      open: given?.open !== undefined ? given.open : item.status === 'ok' ? null : item.status,
    }
    return { key, item, ...resolved }
  })
  const ready = rows.filter((r) => r.open === null && r.food)
  const figure = parent ? nl2 : nl1

  return (
    <section aria-label="Dit heb ik gelezen" className="rounded-[14px] border-[3px] border-ink bg-white p-3.5 shadow-[4px_4px_0_#141414]">
      <h2 className="comic-heading text-2xl">Dit lees ik</h2>
      <ul className="mt-2 flex flex-col gap-2">
        {rows.map(({ key, item, food, amount, open }) => (
          <li key={key} className={`rounded-[10px] border-[2.5px] border-ink p-2.5 ${open ? 'bg-paper-warm' : 'bg-white'}`}>
            <div className="flex min-h-[48px] items-center gap-2.5">
              <FoodIcon name={food?.name ?? item.query} category={food?.category} emoji={food?.emoji} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-[15px] font-black leading-[19px] [overflow-wrap:anywhere]">
                  {open === 'choose' ? `Welke ${item.query}?` : open === 'unknown' ? `“${item.query}” ken ik niet` : food?.name}
                </p>
                <p className="truncate text-xs font-bold leading-4 text-muted">
                  {open === 'choose' ? 'Kies hieronder' : open === 'amount' && amount.kind === 'weight' ? `Ongeveer ${amountText(amount)}?` : food ? amountDetail({ amount, serving: food.serving }) : 'Vul zelf in wat erin zit'}
                </p>
              </div>
              {open === 'unknown' ? (
                <button
                  type="button"
                  onClick={() => onUnknown(item.query)}
                  className="flex min-h-[48px] items-center gap-1.5 rounded-[8px] border-[2.5px] border-ink bg-white px-2.5 text-sm font-black"
                >
                  <ComicPencil className="h-4 w-4" />
                  Zelf
                </button>
              ) : (
                open !== 'choose' &&
                food && (
                  <>
                    <button
                      type="button"
                      onClick={() => onAmount(food, amount, (a) => answer(key, { amount: a, open: null }))}
                      aria-label={`Hoeveel ${food.name}? ${open === 'amount' ? '' : `Nu ${amountText(amount)}`}`}
                      className="min-h-[48px] min-w-[56px] rounded-[8px] border-[2.5px] border-ink bg-comic-yellow px-2 text-[15px] font-black tabular-nums"
                    >
                      {open === 'amount' ? 'Hoeveel?' : amountText(amount)}
                    </button>
                    {open === null && (
                      <span className="w-[42px] shrink-0 text-right font-comic text-2xl font-extrabold tabular-nums">
                        {figure(fuelOf(food, amount))}
                      </span>
                    )}
                  </>
                )
              )}
              {open === null && <ComicCheck className="h-5 w-5 shrink-0" />}
            </div>
            {open === 'choose' && (
              <div className="mt-2 grid grid-cols-1 gap-1.5 min-[600px]:grid-cols-2" role="group" aria-label={`Welke ${item.query}?`}>
                {item.options.slice(0, 6).map((option) => {
                  const next = amountFor(option, item.text)
                  return (
                    <button
                      key={option.name}
                      type="button"
                      onClick={() => answer(key, { food: option, amount: next.amount, open: next.sure ? null : 'amount' })}
                      className="flex min-h-[48px] items-center gap-2 rounded-[8px] border-[2.5px] border-ink bg-white px-2 text-left active:bg-comic-yellow"
                    >
                      <span className="min-w-0 flex-1 text-sm font-black leading-[17px] [overflow-wrap:anywhere]">{option.name}</span>
                      <span className="shrink-0 font-comic text-xl font-extrabold tabular-nums">{figure(fuelOf(option, next.amount))}</span>
                    </button>
                  )
                })}
                <button
                  type="button"
                  onClick={() => onUnknown(item.query)}
                  className="flex min-h-[48px] items-center gap-2 rounded-[8px] border-[2.5px] border-dashed border-ink bg-white px-2 text-left text-sm font-black"
                >
                  <ComicPencil className="h-4 w-4 shrink-0" />
                  Iets anders
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={ready.length === 0}
        onClick={() =>
          onAdd(
            ready.map((r) => toItem(r.food!, r.amount)),
            rows.filter((r) => !ready.includes(r)).map((r) => r.item.text).join(', '),
          )
        }
        className="comic-heading mt-3 flex min-h-[56px] w-full items-center justify-center rounded-[10px] border-[3px] border-ink bg-comic-yellow px-3 text-2xl shadow-[4px_4px_0_#141414] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#141414] disabled:bg-paper-warm disabled:text-muted disabled:shadow-none"
      >
        {ready.length > 1 ? `${action} (${ready.length})` : action}
      </button>
    </section>
  )
}
