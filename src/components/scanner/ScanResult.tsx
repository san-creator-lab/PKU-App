import { useMemo, useState } from 'react'
import { AmountPad } from '@/components/plate/AmountPad'
import { OwnFoodForm } from '@/components/plate/OwnFoodForm'
import { ComicCheck, ComicPencil } from '@/components/ComicIcons'
import { useAppStore } from '@/hooks/useAppStore'
import { useDayFuel } from '@/hooks/useDayFuel'
import { useFoodBook } from '@/hooks/useFoodBook'
import { plateOf } from '@/hooks/usePlate'
import type { ScanFind, Scanner } from '@/hooks/useScanner'
import { nl1, nl2, nlShort, parseDecimal } from '@/lib/format'
import { labelBasis, withLabelValue } from '@/lib/label'
import { uploadLabelPhoto } from '@/lib/labelPhoto'
import { LABEL_DOUBT } from '@/lib/logCheck'
import { defaultMealType } from '@/lib/meals'
import { defaultAmount, itemFuel, plateFuel, servingText, type Amount, type PlateFood, type PlateItem } from '@/lib/plate'
import { rememberScan } from '@/lib/scanMemory'
import { sfx } from '@/lib/sfx'

/**
 * Check, correct and put on the plate. The value on the label is always in
 * sight, so a misread number never ends up in the diary unseen, and whatever
 * was corrected here is known the next time this pack is scanned.
 */
export function ScanResult({
  scanner,
  find,
  parent = false,
  onDone,
}: {
  scanner: Scanner
  find: ScanFind
  parent?: boolean
  onDone: () => void
}) {
  const familyId = useAppStore((s) => s.myProfile?.family_id)
  const addCustomFood = useAppStore((s) => s.addCustomFood)
  const customFoods = useAppStore((s) => s.customFoods)
  const pushToast = useAppStore((s) => s.pushToast)
  const usePlateHere = plateOf(parent)
  const book = useFoodBook(usePlateHere((s) => s.meal) ?? defaultMealType())

  function finish(item: PlateItem | null, keep: boolean) {
    if (!item) {
      pushToast({ icon: 'bolt', title: 'Het bord is vol', subtitle: 'Log eerst wat er al op ligt.', tone: 'electric' })
      onDone()
      return
    }
    if (find.code) rememberScan(find.code, item.per100 > 0 && !item.serving ? { ...item, perServing: item.per100, serving: 'per 100 g' } : item)
    if (keep && !customFoods.some((f) => f.name.toLowerCase() === item.name.toLowerCase())) {
      addCustomFood({
        name: item.name,
        protein_per_100g: item.per100,
        protein_per_serving: item.perServing,
        serving_description: servingText(item),
        category: book.search(item.name, 1)[0]?.category ?? 'Snacks',
        emoji: item.emoji ?? '',
        is_favorite: true,
      }).catch(() =>
        pushToast({ icon: 'bolt', title: 'Niet in het handboek gelukt', subtitle: 'Het ligt wel op je bord.', tone: 'electric' }),
      )
    }
    // The picture follows on its own; nobody waits for an upload.
    if (find.photo && familyId) {
      void uploadLabelPhoto(find.photo, familyId).then((url) => url && usePlateHere.getState().setPhoto(item.key, url))
    }
    sfx.pop()
    onDone()
  }

  if (!find.food) {
    return (
      <div className="log-scroll flex min-h-0 flex-1 flex-col gap-3.5 lg:-m-1 lg:overflow-y-auto lg:p-1">
        <NeedsHelp scanner={scanner} find={find} />
        <OwnFoodForm
          parent={parent}
          onAdd={(item) => {
            usePlateHere.getState().addAll([item])
            const { items } = usePlateHere.getState()
            finish(items.find((i) => i.name === item.name && i.per100 === item.per100) ?? null, false)
          }}
        />
      </div>
    )
  }
  return (
    <Found
      food={find.food}
      find={find}
      scanner={scanner}
      parent={parent}
      lastAmount={book.lastAmount(find.food.name)}
      onPut={(food, amount, keep) => finish(usePlateHere.getState().add(food, amount), keep)}
    />
  )
}

function NeedsHelp({ scanner, find }: { scanner: Scanner; find: ScanFind }) {
  const [title, text] = find.photo
    ? ['Mijn scanner heeft hulp nodig', 'Ik kon het niet goed lezen. Vul het samen in!']
    : find.offline
      ? ['Ik kan nu niet zoeken', 'Er is geen internet. Vul het in, dan onthoud ik het.']
      : ['Dit product ken ik nog niet', 'Scan het etiket of vul het in. Daarna ken ik het!']
  return (
    <div className="rounded-[10px] border-[2.5px] border-ink bg-comic-blue-soft p-3">
      <h2 className="comic-heading text-[24px]">{title}</h2>
      <p className="mt-1 text-sm font-bold leading-[19px] text-ink">{text}</p>
      <button
        type="button"
        onClick={() => scanner.reset('ocr')}
        className="mt-2 min-h-[48px] rounded-[8px] border-[2.5px] border-ink bg-white px-3 text-sm font-black text-ink active:translate-y-px"
      >
        {find.photo ? 'Nog een keer scannen' : 'Scan het etiket'}
      </button>
    </div>
  )
}

function Found({
  food,
  find,
  scanner,
  parent,
  lastAmount,
  onPut,
}: {
  food: PlateFood
  find: ScanFind
  scanner: Scanner
  parent: boolean
  lastAmount: Amount | undefined
  onPut: (food: PlateFood, amount: Amount, keep: boolean) => void
}) {
  const day = useDayFuel()
  const items = plateOf(parent)((s) => s.items)
  const basis = labelBasis(food)
  const read = !find.code || find.photo !== null
  const start = basis === 'per100' ? food.per100 : food.perServing

  // A number that was read by the camera deserves a look; a known product does not.
  const [open, setOpen] = useState(read)
  const [name, setName] = useState(food.name)
  const [typed, setTyped] = useState(String(Math.round(start * 100) / 100).replace('.', ','))
  const [keep, setKeep] = useState(false)

  const value = parseDecimal(typed)
  const valid = Number.isFinite(value) && value >= 0 && value <= 100
  const shown = useMemo<PlateFood>(
    () => ({ ...withLabelValue(food, basis, valid ? value : start), name: name.trim() || (read ? 'Gescand etiket' : 'Gescand product') }),
    [food, basis, value, valid, start, name, read],
  )
  const slip = basis === 'per100' && valid && value > LABEL_DOUBT
  const unit = basis === 'per100' ? 'per 100 g' : `per ${servingText(food)}`
  const what = parent ? 'eiwit' : 'brandstof'

  const same = items.find((i) => i.name.toLowerCase() === shown.name.toLowerCase())
  const total = day.total + plateFuel(items) - (same ? itemFuel(same) : 0)

  return (
    <div className="log-scroll flex min-h-0 flex-1 flex-col lg:-m-1 lg:overflow-y-auto lg:p-1">
      <p className="log-label mb-3 flex min-h-[28px] items-center justify-between text-green-text">
        <span className="flex items-center gap-1.5">
          <ComicCheck className="h-4 w-4" />
          {find.remembered ? 'Die ken ik nog!' : read ? 'Gelezen!' : 'Gevonden!'}
        </span>
        <button
          type="button"
          onClick={() => scanner.reset()}
          className="relative text-[13px] font-black normal-case tracking-normal text-ink underline underline-offset-4 after:absolute after:-inset-x-3 after:-inset-y-4"
        >
          Opnieuw scannen
        </button>
      </p>
      <AmountPad
        food={shown}
        initial={same?.amount ?? lastAmount ?? defaultAmount(food)}
        room={day.limit - total}
        tank={parent ? undefined : { total, limit: day.limit }}
        parent={parent}
        disabled={!valid}
        confirmLabel={parent ? 'Op het bord' : 'Op mijn bord'}
        onConfirm={(amount) => onPut(shown, amount, keep && name.trim() !== '')}
      >
        {open ? (
          <div className="flex flex-col gap-2.5 rounded-[10px] border-[2.5px] border-ink bg-paper-warm p-3">
            <label className="block">
              <span className="log-label">Wat is het?</span>
              <input
                className="mt-1 h-12 w-full rounded-[8px] border-[2.5px] border-ink bg-white px-3 text-base font-extrabold text-ink placeholder:font-bold placeholder:text-muted"
                placeholder="Naam (mag leeg)"
                value={name}
                maxLength={80}
                autoComplete="off"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span className="text-sm font-black leading-[18px]">
                {what.charAt(0).toUpperCase() + what.slice(1)} {unit}
                <span className="block text-xs font-bold text-muted">Klopt het met het etiket?</span>
              </span>
              <input
                id="sc-grams"
                className="comic-heading h-14 w-[104px] shrink-0 rounded-[8px] border-[3px] border-ink bg-white text-center text-[32px] italic tabular-nums"
                inputMode="decimal"
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 6))}
                onFocus={(e) => e.target.select()}
              />
            </label>
            {slip && (
              <button
                type="button"
                onClick={() => setTyped(nlShort(value / 10))}
                className="min-h-[48px] rounded-[8px] border-[2.5px] border-ink bg-zone-warn px-3 text-sm font-black"
              >
                {nlShort(value)} is heel veel. Bedoel je {nlShort(value / 10)}?
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex min-h-[48px] items-center justify-between gap-2 rounded-[10px] border-[2.5px] border-ink bg-paper-warm px-3 text-left text-sm font-black"
          >
            <span>
              {parent ? nl2(start) : nl1(start)} {what} {unit}
            </span>
            <span className="flex shrink-0 items-center gap-1.5 underline underline-offset-4">
              <ComicPencil className="h-4 w-4" />
              Klopt niet
            </span>
          </button>
        )}
      </AmountPad>
      {name.trim() !== '' && (
        <label className="mt-2 flex min-h-[48px] cursor-pointer items-center gap-3 px-1 text-sm font-black text-ink">
          <input
            type="checkbox"
            className="h-6 w-6 shrink-0 accent-[#141414]"
            checked={keep}
            onChange={(e) => setKeep(e.target.checked)}
          />
          {parent ? 'Bewaar in het handboek' : 'Bewaar in mijn handboek'}
        </label>
      )}
    </div>
  )
}
