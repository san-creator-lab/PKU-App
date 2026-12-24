/** Is it fruit, or a vegetable? By name, because a log keeps nothing else. */

// "aardappel" is no apple, "beschuit" no berry and "hagelslag" no lettuce.
const FRUIT =
  /appel|banaan|bananen|aardbei|druif|druiven|meloen|\bpeer|\bperen|kiwi|mango|bes(?!chuit)|fruit|mandarijn|perzik|nectarine|\bkers|frambo|ananas|rozijn|pruim|abrikoos/
const VEGETABLE =
  /komkommer|tomaat|tomaatjes|wortel|paprika|sla\b|broccoli|bloemkool|bonen|boontjes|courgette|champignon|groente|witlof|spinazie|\b(?:rode )?biet|pompoen|avocado|andijvie|\bprei/

const clean = (name: string) => name.toLowerCase().replace(/aardappel\S*/g, ' ')

export const isFruit = (name: string): boolean => FRUIT.test(clean(name))
export const isVegetable = (name: string): boolean => VEGETABLE.test(clean(name))
