import type { MealType } from '../backend/types'
import { defaultAmount, toItem, type Amount, type PlateFood, type PlateItem } from '../plate'

/** Product from the handbook with a number of portions, or a weight such as "80 g". */
type DemoItem = string | [name: string, amount: number | `${number} g`]

/** Five days of a boy who eats low-protein food, so habits have something to learn from. */
export const DEMO_DAYS: Array<{ offset: number; meals: Partial<Record<MealType, DemoItem[]>> }> = [
  {
    offset: -5,
    meals: {
      breakfast: [['Loprofin Gesneden witbrood', 2], 'Jam / marmelade', 'Appelsap'],
      snack: ['Appel'],
      dinner: [['Witte rijst (gekookt)', 1], ['Broccoli', '45 g'], 'Appelmoes'],
    },
  },
  {
    offset: -4,
    meals: {
      breakfast: [['Eiwitarme pannenkoek', 2], 'Schenkstroop (pannenkoek)'],
      lunch: ['Banaan', 'Limonade (siroop)'],
      dinner: ['Friet', 'Appelmoes', 'Mayonaise'],
    },
  },
  {
    offset: -3,
    meals: {
      breakfast: ['Loprofin Ontbijtgranen (loops)', 'Kokosdrink'],
      snack: ['Aardbeien'],
      dinner: ['Eiwitarme pasta', 'Tomatensaus (pasta, basis)', 'Komkommer'],
    },
  },
  {
    offset: -2,
    meals: {
      breakfast: [['Loprofin Gesneden witbrood', 2], 'Vruchtenhagel', 'Appelsap'],
      snack: ['Chips naturel'],
      dinner: [['Gekookte aardappel', '120 g'], ['Wortel', '80 g'], 'Appelmoes'],
    },
  },
  {
    offset: -1,
    meals: {
      breakfast: [['Loprofin Gesneden witbrood', 2], 'Appelstroop', 'Appelsap'],
      lunch: [['Loprofin Crackers', 2], 'Violife plakjes (original)', 'Watermeloen'],
      dinner: ['Gebakken aardappeltjes', ['Sperziebonen', '60 g'], 'Appelmoes'],
    },
  },
  {
    offset: 0,
    meals: {
      breakfast: [['Loprofin Gesneden witbrood', 2], 'Jam / marmelade'],
      snack: ['Banaan'],
    },
  },
]

/** What a parent has laid out for tonight. */
export const DEMO_PLAN: { meal: MealType; items: DemoItem[] } = {
  meal: 'dinner',
  items: ['Eiwitarme pasta', 'Tomatensaus (pasta, basis)', ['Komkommer', '60 g']],
}

/** Meals this family has given a name. */
export const DEMO_MEALS: Array<{ name: string; items: DemoItem[] }> = [
  { name: 'Pannenkoekendag', items: [['Eiwitarme pannenkoek', 2], 'Schenkstroop (pannenkoek)', 'Aardbeien'] },
  { name: 'Patatje vrijdag', items: ['Friet', 'Appelmoes', 'Mayonaise', ['Komkommer', '50 g']] },
]

export function demoItems(items: readonly DemoItem[], find: (name: string) => PlateFood | undefined): PlateItem[] {
  return items.flatMap((item) => {
    const [name, given] = typeof item === 'string' ? [item, 1] : item
    const food = find(name)
    if (!food) return []
    const amount: Amount =
      typeof given === 'string'
        ? { kind: 'weight', grams: Number.parseFloat(given) }
        : given === 1
          ? defaultAmount(food)
          : { kind: 'portion', qty: given }
    return [toItem(food, amount)]
  })
}
