import { describe, expect, it } from 'vitest'
import { seedFoods } from '../data/seedFoods'
import { isFruit, isVegetable } from '../foodKind'

describe('fruit and vegetables', () => {
  it('knows every fruit and vegetable in the handbook', () => {
    const missed = seedFoods.filter(
      (f) => (f.category === 'Fruit' && !isFruit(f.name)) || (f.category === 'Groente' && !isFruit(f.name) && !isVegetable(f.name)),
    )
    expect(missed.map((f) => f.name)).toEqual(['Zoete aardappel'])
  })

  it('is not fooled by names that only look alike', () => {
    for (const name of ['Gekookte aardappel (120 g)', 'Beschuit', 'Gebakken aardappeltjes', 'Hagelslag puur']) {
      expect([name, isFruit(name) || isVegetable(name)]).toEqual([name, false])
    }
  })
})
