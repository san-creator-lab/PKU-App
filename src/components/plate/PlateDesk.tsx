import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { SidePanel } from '@/components/log/SidePanel'
import { Sheet } from '@/components/Sheet'
import { useIsTablet } from '@/hooks/useIsTablet'
import { useLogPlate } from '@/hooks/useLogPlate'
import { usePlate } from '@/hooks/usePlate'
import type { PlateDeskState } from '@/hooks/usePlateDesk'
import { sfx } from '@/lib/sfx'
import { itemFuel } from '@/lib/plate'
import { AmountPad } from './AmountPad'
import { DoubtSheet } from './DoubtSheet'
import { OwnFoodForm } from './OwnFoodForm'
import { PlateDock } from './PlateDock'
import { PlatePanel } from './PlatePanel'

/**
 * Right half of every screen where food is chosen: the plate as a panel on a
 * tablet, as a dock on a phone, plus the scale and the check before logging.
 */
export function PlateDesk({
  desk,
  pickMoment = false,
  onOwn,
}: {
  desk: PlateDeskState
  /** Show the moment inside the panel, for screens that do not ask for it elsewhere. */
  pickMoment?: boolean
  /** After something was filled in by hand. */
  onOwn?: () => void
}) {
  const navigate = useNavigate()
  const tablet = useIsTablet()
  const items = usePlate((s) => s.items)
  const { add, addAll, setAmount, remove } = usePlate.getState()
  const { meal, day, plateTotal, reserved, popup, show } = desk
  const logging = useLogPlate(meal, () => navigate('/'))

  // The sheet keeps its content while it slides away.
  const last = useRef(popup)
  if (popup) last.current = popup
  const shown = popup ?? last.current

  const panel = (
    <PlatePanel
      meal={meal}
      logging={logging}
      pickMoment={pickMoment}
      onEdit={(item) => show({ kind: 'edit', item })}
    />
  )
  const tankWithout = day.total + plateTotal - (shown?.kind === 'edit' ? itemFuel(shown.item) : 0)
  const pad = { room: day.limit - reserved - tankWithout, tank: { total: tankWithout, limit: day.limit } }

  const label =
    shown?.kind === 'plate' ? 'Jouw bord' : shown?.kind === 'edit' ? `Hoeveel ${shown.item.name}?` : shown?.kind === 'new' ? `Hoeveel ${shown.food.name}?` : undefined

  return (
    <>
      {tablet ? <SidePanel label="Jouw bord">{panel}</SidePanel> : <PlateDock meal={meal} logging={logging} onOpen={() => show({ kind: 'plate' })} />}

      <Sheet
        open={popup !== null && !(popup.kind === 'plate' && items.length === 0)}
        onClose={() => show(null)}
        fill={shown?.kind === 'plate'}
        label={label}
        title={shown?.kind === 'own' ? 'Zelf invullen' : undefined}
      >
        {shown?.kind === 'plate' && <div className="flex h-[min(680px,84dvh)] flex-col pb-4">{panel}</div>}
        {shown?.kind === 'edit' && (
          <AmountPad
            key={shown.item.key}
            food={shown.item}
            initial={shown.item.amount}
            {...pad}
            confirmLabel="Klaar"
            onConfirm={(amount) => {
              setAmount(shown.item.key, amount)
              show(null)
            }}
            onRemove={() => {
              remove(shown.item.key)
              show(null)
            }}
          />
        )}
        {shown?.kind === 'new' && (
          <AmountPad
            key={shown.food.name}
            food={shown.food}
            initial={shown.amount}
            {...pad}
            confirmLabel={shown.done ? 'Klaar' : 'Op mijn bord'}
            onConfirm={(amount) => {
              if (shown.done) shown.done(amount)
              else {
                sfx.pop()
                add(shown.food, amount)
              }
              show(null)
            }}
          />
        )}
        {shown?.kind === 'own' && (
          <OwnFoodForm
            key={shown.name}
            name={shown.name}
            onAdd={(item) => {
              sfx.pop()
              addAll([item])
              onOwn?.()
              show(null)
            }}
          />
        )}
      </Sheet>

      <DoubtSheet
        doubts={logging.doubts}
        meal={meal}
        onClose={logging.dismiss}
        onConfirm={() => {
          show(null)
          logging.confirm()
        }}
        onSwap={logging.swap}
        onFix={(item) => {
          logging.dismiss()
          show({ kind: 'edit', item })
        }}
      />
    </>
  )
}
