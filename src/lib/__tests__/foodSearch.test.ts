import { describe, expect, it } from 'vitest'
import { seedFoods } from '../data/seedFoods'
import { matchScore, searchFoods, stemOf } from '../foodSearch'

const top = (q: string, n = 1) => searchFoods(seedFoods, q, n).map((h) => h.food.name)

describe('searchFoods', () => {
  it('finds what a nine-year-old means', () => {
    const typed: Array<[string, string]> = [
      ['bannaan', 'Banaan'],
      ['banan', 'Banaan'],
      ['kommkommer', 'Komkommer'],
      ['komkomer', 'Komkommer'],
      ['brokkoli', 'Broccoli'],
      ['vriet', 'Friet'],
      ['patat', 'Friet'],
      ['sjips', 'Chips naturel'],
      ['appeltje', 'Appel'],
      ['peren', 'Peer'],
      ['aardbij', 'Aardbeien'],
      ['druif', 'Druiven'],
      ['ranja', 'Limonade (siroop)'],
      ['mandarijntjes', 'Mandarijn'],
      ['tomaten', 'Tomaat'],
      ['gekokte aardapel', 'Gekookte aardappel'],
      ['sinasappel', 'Sinaasappel'],
      ['worteltje', 'Wortel'],
      ['majonaise', 'Mayonaise'],
      ['sjampinjon', 'Champignons'],
      ['rijstwavel', 'Rijstwafel'],
    ]
    for (const [q, name] of typed) expect(top(q), q).toEqual([name])
  })

  it('finds products by any of their words, in any order', () => {
    expect(top('witbrood loprofin')).toEqual(['Loprofin Gesneden witbrood'])
    expect(top('pasta mev')).toEqual(['Mevalia Pasta (spaghetti/penne)'])
  })

  it('does not fill the list with guesses when there are real matches', () => {
    expect(top('appel', 20)).not.toContain('Peer')
    expect(top('kiwi', 20)).toEqual(['Kiwi'])
    expect(searchFoods(seedFoods, 'qqqq', 20)).toEqual([])
    expect(searchFoods(seedFoods, '  ', 20)).toEqual([])
  })

  it('lets what the family eats win from an equal match', () => {
    const hits = searchFoods(seedFoods, 'brood', 3, (f) => (f.name === 'Loprofinvezelbrood' ? 2 : 0))
    expect(hits[0].food.name).toBe('Loprofinvezelbrood')
  })

  it('keeps short words apart', () => {
    expect(stemOf('ijs')).not.toBe(stemOf('ei'))
    expect(matchScore('ei', 'IJsthee')).toBeNull()
    expect(matchScore('jam', 'Ham')).toBeNull()
  })
})
