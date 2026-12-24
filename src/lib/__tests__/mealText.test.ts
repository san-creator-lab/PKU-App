import { describe, expect, it } from 'vitest'
import { seedFoods } from '../data/seedFoods'
import { looksLikeMeal, readAmount, readMeal, type ReadContext } from '../mealText'
import { amountText, fuelOf, type PlateFood } from '../plate'

const library: PlateFood[] = [
  ...seedFoods.map((f) => ({
    name: f.name,
    per100: f.protein_per_100g,
    perServing: f.protein_per_serving,
    serving: f.serving_description,
    category: f.category,
    emoji: f.emoji,
    source: 'library' as const,
  })),
  { name: 'Frietjes met appelmoes & mayo', per100: 0, perServing: 3.6, serving: '', category: 'Samengesteld', emoji: '🍱', source: 'favorite' },
]
const never: ReadContext = { library, usual: () => 0 }
const loprofin: ReadContext = { library, usual: (f) => (f.name === 'Loprofin Gesneden witbrood' ? 1 : 0) }
const short = (text: string, ctx = never) =>
  readMeal(text, ctx).map((i) => `${amountText(i.amount)} ${i.food?.name ?? i.query} [${i.status}]`)

describe('readMeal', () => {
  it('reads a breakfast in one sentence', () => {
    expect(short('2 boterhammen met jam en een glas appelsap', loprofin)).toEqual([
      '2× Loprofin Gesneden witbrood [ok]',
      '2× Jam / marmelade [ok]',
      '1× Appelsap [ok]',
    ])
  })

  it('asks which bread when it does not know this child yet', () => {
    const [bread] = readMeal('2 boterhammen', never)
    expect(bread.status).toBe('choose')
    expect(bread.options.length).toBeGreaterThan(2)
    expect(bread.amount).toEqual({ kind: 'portion', qty: 2 })
  })

  it('does not take a whole meal for one of its parts', () => {
    const meal: PlateFood = { name: 'Mevalia broodje met vruchtenhagel', per100: 0, perServing: 0.3, serving: '', category: null, emoji: null, source: 'library' }
    const [bread] = readMeal('2 boterhammen', { library: [...library, meal], usual: (f) => (f === meal ? 1 : 0) })
    expect(bread.food?.name).not.toBe(meal.name)
    expect(bread.options).not.toContain(meal)
  })

  it('takes weights in every notation', () => {
    expect(short('120 gram appel, banaan 80g; komkommer (75 gr)')).toEqual([
      '120 g Appel [ok]',
      '80 g Banaan [ok]',
      '75 g Komkommer [ok]',
    ])
    expect(short('appel van 1,5 gram')).toEqual(['1,5 g Appel [ok]'])
  })

  it('understands numbers in words and halves', () => {
    expect(short('een halve banaan')).toEqual(['½× Banaan [ok]'])
    expect(short('anderhalve appel')).toEqual(['1½× Appel [ok]'])
    expect(short('drie rijstwafels')).toEqual(['3× Rijstwafel [ok]'])
    expect(short('1½ appel + 2x kiwi')).toEqual(['1½× Appel [ok]', '2× Kiwi [ok]'])
  })

  it('counts pieces against the portion of the handbook', () => {
    // One portion is "3 stuks" and "halve paprika".
    expect(short('6 aardappelkroketjes')).toEqual(['2× Aardappelkroketjes [ok]'])
    expect(short('1 paprika')).toEqual(['2× Paprika [ok]'])
    expect(short('halve komkommer')).toEqual(['2× Komkommer [ok]'])
  })

  it('asks for the amount instead of making ten handfuls of ten grapes', () => {
    expect(short('10 druiven')).toEqual(['1× Druiven [amount]'])
    expect(short('2 handjes druiven')).toEqual(['2× Druiven [ok]'])
    expect(short('3 glazen druiven')).toEqual(['1× Druiven [amount]'])
  })

  it('keeps own meals with "met" and "&" in one piece', () => {
    expect(short('frietjes met appelmoes & mayo en een appel')).toEqual(['1× Frietjes met appelmoes & mayo [ok]', '1× Appel [ok]'])
  })

  it('accepts a value from the label, in fuel or in Phe', () => {
    const [cookie, cake] = readMeal('koekje van oma 0,8 eiwit, taart 60 mg phe', never)
    expect(cookie.food).toMatchObject({ name: 'Koekje van oma', source: 'manual' })
    expect(fuelOf(cookie.food!, cookie.amount)).toBe(0.8)
    expect(fuelOf(cake.food!, cake.amount)).toBe(1.2)
  })

  it('reads bread with a topping, also without "met"', () => {
    expect(short('2 boterhammen jam', loprofin)).toEqual(['2× Loprofin Gesneden witbrood [ok]', '2× Jam / marmelade [ok]'])
    expect(short('2 sneetjes loprofin')[0]).toMatch(/^2× Loprofin\s?\S* ?.*brood/)
    expect(short('boterham pindakaas', loprofin)).toEqual(['1× Loprofin Gesneden witbrood [ok]', '1× pindakaas [unknown]'])
  })

  it('says so when it does not know a product', () => {
    expect(short('3 zwieberkroepels')).toEqual(['3× zwieberkroepels [unknown]'])
    expect(readMeal('   ', never)).toEqual([])
    expect(readMeal('en met , ;', never)).toEqual([])
  })

  it('survives talking: filler words and typing slips', () => {
    expect(short('ik heb vanmorgen 2 sneetjes brood met appelstroop gegeten', loprofin)).toEqual([
      '2× Loprofin Gesneden witbrood [ok]',
      '2× Appelstroop [ok]',
    ])
    expect(short('bannaan en kommkommer')).toEqual(['1× Banaan [ok]', '1× Komkommer [ok]'])
  })

  it('tells a search word from a meal', () => {
    const meal = (t: string) => looksLikeMeal(t, readMeal(t, never))
    expect(meal('banaan')).toBe(false)
    expect(meal('loprofin brood')).toBe(false)
    expect(meal('2 bananen')).toBe(true)
    expect(meal('appel, peer')).toBe(true)
    expect(meal('jam 20 g')).toBe(true)
  })

  it('splits amounts from words', () => {
    expect(readAmount('2,5 snee bruin brood')).toEqual({ qty: 2.5, unit: 'snee', grams: null, fuel: null, query: 'bruin brood', label: 'snee bruin brood' })
  })
})
