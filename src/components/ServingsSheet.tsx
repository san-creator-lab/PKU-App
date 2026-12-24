import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { MealType } from '@/lib/backend'
import { defaultMealType } from '@/lib/meals'
import { ChoiceForm } from './log/ChoiceForm'
import type { PickedIngredient, SelectableFood } from './log/types'
import { Sheet } from './Sheet'

/** Phone version of "Jouw keuze": the shared form inside a bottom sheet. */
export function ServingsSheet({
  food,
  onClose,
  onPickIngredient,
  pendingFuel,
  mealType,
  onMealType,
}: {
  food: SelectableFood | null
  onClose: () => void
  onPickIngredient?: (item: PickedIngredient) => void
  pendingFuel?: number
  /** Controlled moment; without it the sheet picks one by the clock. */
  mealType?: MealType
  onMealType?: (meal: MealType) => void
}) {
  const navigate = useNavigate()
  const [ownMeal, setOwnMeal] = useState<MealType>(defaultMealType)

  return (
    <Sheet open={food !== null} onClose={onClose} label={food ? `Jouw keuze: ${food.name}` : undefined} fill>
      {food && (
        <ChoiceForm
          key={food.name}
          food={food}
          mealType={mealType ?? ownMeal}
          onMealType={onMealType ?? setOwnMeal}
          onPickIngredient={onPickIngredient}
          pendingFuel={pendingFuel}
          onDone={() => {
            onClose()
            if (!onPickIngredient) navigate('/')
          }}
        />
      )}
    </Sheet>
  )
}
