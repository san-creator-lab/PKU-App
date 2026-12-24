import { foodGlyph } from './foodGlyph'
import { searchFoods, stemOf, wordsOf } from './foodSearch'
import { defaultAmount, fuelOf, GRAMS_LIMIT, QTY_LIMIT, servingGrams, type Amount, type PlateFood } from './plate'

/**
 * Reads a sentence like "2 boterhammen met jam en 120 g appel" into products
 * with amounts. Works offline, and because it is only text it also works with
 * the microphone on the keyboard. It never guesses in silence: when the choice
 * makes a real difference it asks.
 */

export type ReadStatus =
  /** Product and amount are clear. */
  | 'ok'
  /** Product is clear, the amount needs a look. */
  | 'amount'
  /** Several products fit and the difference matters. */
  | 'choose'
  /** Nothing in the handbook fits. */
  | 'unknown'

export interface ReadItem {
  /** The words this was read from. */
  text: string
  /** Words left to search with. */
  query: string
  status: ReadStatus
  food: PlateFood | null
  amount: Amount
  /** Other products it could be, best first (the chosen one included). */
  options: PlateFood[]
}

const NUMBER_WORDS: Record<string, number> = {
  een: 1, één: 1, eentje: 1, 'n': 1, twee: 2, tweeen: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8,
  negen: 9, tien: 10, half: 0.5, halve: 0.5, halfje: 0.5, helft: 0.5, anderhalf: 1.5, anderhalve: 1.5,
  kwart: 0.25, driekwart: 0.75, paar: 2, dubbele: 2, dubbel: 2,
}

/** Containers and pieces; the value is the sort, so "snee" and "boterham" agree. */
const UNITS: Record<string, string> = {
  snee: 'slice', sneetje: 'slice', sneeen: 'slice', sneetjes: 'slice', boterham: 'slice', boterhammen: 'slice',
  boterhammetje: 'slice', bammetje: 'slice', bammetjes: 'slice', plak: 'piece', plakje: 'piece', plakjes: 'piece', plakken: 'piece',
  glas: 'glass', glazen: 'glass', glaasje: 'glass', glaasjes: 'glass', beker: 'glass', bekers: 'glass', bekertje: 'glass',
  kop: 'cup', kopje: 'cup', kopjes: 'cup', koppen: 'cup', kom: 'bowl', kommetje: 'bowl',
  schaaltje: 'dish', schaaltjes: 'dish', bakje: 'dish', bakjes: 'dish', bordje: 'dish', bord: 'dish',
  handje: 'hand', handjes: 'hand', hand: 'hand', handvol: 'hand',
  eetlepel: 'spoon', eetlepels: 'spoon', el: 'spoon', lepel: 'spoon', lepels: 'spoon',
  opscheplepel: 'ladle', opscheplepels: 'ladle', schep: 'ladle', scheppen: 'ladle', schepje: 'ladle',
  stuk: 'piece', stuks: 'piece', stukje: 'piece', stukjes: 'piece', portie: 'serving', porties: 'serving',
  zakje: 'bag', zakjes: 'bag', doosje: 'bag', doosjes: 'bag',
}

/** Pieces in the handbook that are products of their own when a child names them. */
const PIECES: Record<string, string> = { reepje: 'piece', koekje: 'piece', koekjes: 'piece', crackers: 'piece', wafel: 'piece' }


/** Talking, not eating: never part of a name. */
const TALK = new Set(['ik', 'heb', 'hebben', 'had', 'at', 'gegeten', 'gedronken', 'nam', 'net', 'vandaag', 'vanmorgen', 'vanmiddag', 'vanavond'])

/** Words that carry no product. */
const FILLER = new Set([
  ...TALK,
  'voor', 'bij', 'het', 'de', 'ontbijt', 'lunch', 'avondeten', 'toen', 'daarna', 'nog', 'ook', 'wat', 'van', 'een', 'erop',
  'erbij', 'lekker', 'lekkere', 'grote', 'groot', 'kleine', 'klein', 'gram', 'x', 'keer', 'maar', 'dan', 'verder', 'en', 'met',
])

const NUM = '(\\d+(?:[.,]\\d+)?)'
const WEIGHT = new RegExp(`${NUM}\\s*(?:gram|gr|g|ml)(?![a-z])`, 'i')
const PHE = new RegExp(`${NUM}\\s*(?:mg\\s*phe|mg|phe)(?![a-z])`, 'i')
const FUEL = new RegExp(`${NUM}\\s*(?:gram|gr|g)?\\s*(?:eiwit|brandstof)(?![a-z])`, 'i')
const num = (s: string) => Number(s.replace(',', '.'))

/** Marks a break between products; private characters, so never mistaken for typed text. */
const BREAK = '\uE001'
const WITH = '\uE002'

/** Cuts the sentence in products, but keeps names that contain "en" or "met" whole. */
function split(text: string, names: readonly string[]): Array<{ text: string; joined: boolean }> {
  let s = ` ${text.replace(/\s+/g, ' ').trim()} `
  const kept: string[] = []
  const low = () => s.toLowerCase()
  for (const name of names) {
    const at = low().indexOf(` ${name.toLowerCase()} `)
    if (at < 0) continue
    kept.push(s.slice(at + 1, at + 1 + name.length))
    s = `${s.slice(0, at + 1)}\uE003${kept.length - 1}\uE003${s.slice(at + 1 + name.length)}`
  }
  s = s
    .replace(/(\d),(\d)/g, '$1\uE004$2') // 1,5 is a number, not a list
    .replace(/[,;\n+&]|\. (?=\S)/g, BREAK)
    .replace(/ (?:en|plus|daarna|daarbij|verder) /gi, BREAK)
    .replace(/ (?:met|mét) /gi, WITH)
    .replace(/\uE004/g, ',')
  const parts: Array<{ text: string; joined: boolean }> = []
  let joined = false
  let current = ''
  const flush = () => {
    const clean = current.replace(/\uE003(\d+)\uE003/g, (_, i: string) => kept[Number(i)]).trim()
    if (clean) parts.push({ text: clean, joined })
    current = ''
  }
  for (const ch of s) {
    if (ch === BREAK || ch === WITH) {
      flush()
      // "brood met jam en boter": everything after "met" belongs to the bread.
      if (ch === WITH) joined = true
    } else current += ch
  }
  flush()
  return parts
}

interface Count {
  qty: number | null
  unit: string | null
  grams: number | null
  fuel: number | null
  query: string
  /** The words as typed, without the amount: a name for something of your own. */
  label: string
}

/** Takes the amount out of one piece of text; what is left is the product. */
export function readAmount(text: string): Count {
  let rest = ` ${text.toLowerCase()} `
  let grams: number | null = null
  let fuel: number | null = null
  let qty: number | null = null
  let unit: string | null = null

  const take = (re: RegExp): number | null => {
    const m = re.exec(rest)
    if (!m) return null
    rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`
    return num(m[1])
  }
  fuel = take(FUEL)
  if (fuel === null) {
    const phe = take(PHE)
    if (phe !== null) fuel = phe / 50
  }
  grams = take(WEIGHT)

  rest = rest
    .replace(/(\d)\s*½/g, '$1.5')
    .replace(/½/g, '0.5')
    .replace(/¼/g, '0.25')
    .replace(/¾/g, '0.75')
    .replace(/(\d)\s*[x×](?![a-z])/g, '$1 ')
    .replace(/[()]/g, ' ')

  const words = rest.split(/\s+/).filter(Boolean)
  const left: string[] = []
  const label: string[] = []
  for (const word of words) {
    const bare = word.replace(/[.,!?]+$/, '')
    const value = /^\d+(?:[.,]\d+)?$/.test(bare) ? num(bare) : NUMBER_WORDS[bare]
    if (value !== undefined && unit === null && (qty === null || (value < 1 && qty === 1))) {
      qty = value
      continue
    }
    if (!TALK.has(bare)) label.push(bare)
    if (UNITS[bare] !== undefined && unit === null) {
      unit = bare
      continue
    }
    left.push(bare)
  }
  const product = left.filter((w) => !FILLER.has(w))
  return { qty, unit, grams, fuel, query: product.join(' '), label: label.join(' ') }
}

/** What one portion in the handbook counts: "3 stuks (75 g)" is 3, "halve paprika" is ½. */
function servingCount(serving: string): { count: number; kind: string | null; first: string } {
  const words = wordsOf(serving.replace(/\(.*$/, ''))
  let count = 1
  let i = 0
  const first = words[0] ?? ''
  const value = /^\d+$/.test(first) ? Number(first) : NUMBER_WORDS[first]
  if (value !== undefined && value > 0) {
    count = value
    i = 1
  }
  const kind = words.slice(i).map((w) => UNITS[w] ?? PIECES[w]).find((k) => k !== undefined) ?? null
  return { count, kind, first: words[i] ?? '' }
}

const PERSON_CONTAINERS = new Set(['hand', 'dish', 'bowl', 'spoon', 'ladle', 'bag', 'glass', 'cup'])

/** Portions for a counted amount, and whether the count really fits this product. */
function toAmount(food: PlateFood, read: Count): { amount: Amount; sure: boolean } {
  if (read.grams !== null && read.grams > 0) {
    const grams = Math.min(GRAMS_LIMIT, read.grams)
    if (food.per100 > 0 || food.perServing === 0) return { amount: { kind: 'weight', grams }, sure: true }
    const per = servingGrams(food.serving)
    if (per) return { amount: { kind: 'portion', qty: Math.round((grams / per) * 100) / 100 }, sure: true }
    return { amount: { kind: 'portion', qty: 1 }, sure: false }
  }
  const base = defaultAmount(food)
  if (base.kind === 'weight') return { amount: base, sure: false }
  if (read.qty === null) return { amount: base, sure: true }

  const { count, kind, first } = servingCount(food.serving)
  const asked = read.unit ? UNITS[read.unit] : null
  const portions = (n: number): Amount => ({
    kind: 'portion',
    qty: Math.min(QTY_LIMIT, Math.max(0.25, Math.round((n / count) * 100) / 100)),
  })
  if (asked === 'serving') return { amount: { kind: 'portion', qty: Math.min(QTY_LIMIT, read.qty) }, sure: true }
  if (/^voor$/.test(first) || /voor \d+ boterham/i.test(food.serving)) {
    return { amount: { kind: 'portion', qty: Math.min(QTY_LIMIT, read.qty) }, sure: asked === 'slice' || asked === null }
  }
  if (asked) {
    const fits = asked === kind || (asked === 'piece' && kind !== null && !PERSON_CONTAINERS.has(kind)) || (asked === 'glass' && kind === 'cup')
    return { amount: fits ? portions(read.qty) : base, sure: fits }
  }
  // A bare number counts pieces. Ten grapes are not ten handfuls.
  if (kind !== null && PERSON_CONTAINERS.has(kind)) return { amount: base, sure: read.qty === 1 }
  if (food.serving.trim() === '' && read.qty > 0) return { amount: portions(read.qty), sure: true }
  return { amount: portions(read.qty), sure: true }
}

const isBread = (f: PlateFood) => ['bread', 'baguette', 'cracker'].includes(foodGlyph(f.name, f.category, f.emoji))

/** "boterham jam" is bread with jam, also without the word "met". */
function unpackBread(parts: Array<{ text: string; joined: boolean }>, library: readonly PlateFood[]) {
  return parts.flatMap((part) => {
    const read = readAmount(part.text)
    if (part.joined || !read.query || !read.unit || UNITS[read.unit] !== 'slice') return [part]
    const [hit] = searchFoods(library, read.query, 1)
    if (read.query === 'brood' || (hit && isBread(hit.food)) || searchFoods(library, `${read.query} brood`, 1).length > 0) return [part]
    return [
      { text: `${read.qty === null ? '' : `${read.qty} `}${read.unit}`, joined: false },
      { text: read.query, joined: true },
    ]
  })
}

/** A name with more than one product in it, of which only a part was asked. */
const isMeal = (name: string, query: string) =>
  / met | \+ | & | en /i.test(name) && wordsOf(name).filter((w) => w.length > 3 && !wordsOf(query).includes(w)).length > 1

/** Below this difference per portion a wrong pick hardly matters. */
const SAME_FUEL = 0.3

export interface ReadContext {
  library: readonly PlateFood[]
  /** How often this family eats it: 0 is never, about 1 is a favourite. */
  usual: (food: PlateFood) => number
}

export function readMeal(text: string, { library, usual }: ReadContext): ReadItem[] {
  const composed = library
    .map((f) => f.name)
    .filter((n) => /[,&+]| en | met | plus /i.test(n))
    .sort((a, b) => b.length - a.length)
  const items: ReadItem[] = []
  let host: ReadItem | null = null

  for (const part of unpackBread(split(text, composed), library)) {
    const read = readAmount(part.text)
    const joinedTo: ReadItem | null = part.joined ? host : null
    // "2 boterhammen": the unit is the product.
    const query = read.query || (read.unit && UNITS[read.unit] === 'slice' ? 'brood' : '')
    if (!query) continue

    if (read.fuel !== null) {
      const food: PlateFood = { name: capital(read.label || query), per100: 0, perServing: read.fuel, serving: '', category: null, emoji: null, source: 'manual' }
      items.push({ text: part.text, query, status: 'ok', food, amount: { kind: 'portion', qty: 1 }, options: [] })
      continue
    }

    const exact = library.find((f) => f.name.toLowerCase() === query)
    const sort = read.unit ? UNITS[read.unit] : null
    // "2 sneetjes loprofin": of all Loprofin products only bread comes in slices.
    const fitsUnit = (f: PlateFood) => (sort && servingCount(f.serving).kind === sort ? 2 : 0)
    const found = searchFoods(library, query, 12, (f) => Math.min(4, usual(f) * 4) + fitsUnit(f))
    // "boterham" is not "broodje met hagel": a whole meal needs its own words.
    const single = found.filter((h) => !isMeal(h.food.name, query))
    const hits = (single.length > 0 ? single : found).slice(0, 8)
    const options = exact ? [exact, ...hits.map((h) => h.food).filter((f) => f !== exact)] : hits.map((h) => h.food)
    if (options.length === 0) {
      items.push({
        text: part.text,
        query,
        status: 'unknown',
        food: null,
        amount: read.grams ? { kind: 'weight', grams: read.grams } : { kind: 'portion', qty: read.qty ?? 1 },
        options: [],
      })
      continue
    }

    const food = options[0]
    // Jam goes on every slice: "2 boterhammen met jam" is twice the jam.
    const counted: Count =
      joinedTo && read.qty === null && read.grams === null && joinedTo.amount.kind === 'portion' && /voor \d+ (boterham|snee)/i.test(food.serving)
        ? { ...read, qty: joinedTo.amount.qty }
        : read
    const { amount, sure } = toAmount(food, counted)

    const rivals = options.slice(1).filter((f) => {
      const score = hits.find((h) => h.food === f)?.score ?? 9
      const own = hits.find((h) => h.food === food)?.score ?? 0
      return score - own < 1.2
    })
    const matters = rivals.some((f) => Math.abs(fuelOf(f, defaultAmount(f)) - fuelOf(food, defaultAmount(food))) > SAME_FUEL)
    const known = usual(food) >= 0.35 || exact !== undefined
    const status: ReadStatus = !known && matters ? 'choose' : sure ? 'ok' : 'amount'
    const item: ReadItem = { text: part.text, query, status, food, amount, options }
    items.push(item)
    if (!part.joined) host = item
  }
  return items
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** True when a search text is really a small meal: amounts, or more than one product. */
export function looksLikeMeal(text: string, items: readonly ReadItem[]): boolean {
  if (items.length === 0) return false
  if (items.length > 1) return true
  const { qty, grams, fuel, unit } = readAmount(text)
  return qty !== null || grams !== null || fuel !== null || (unit !== null && stemOf(unit) !== stemOf(text))
}

/** The amount again, for when another product is picked for the same words. */
export const amountFor = (food: PlateFood, text: string): { amount: Amount; sure: boolean } => toAmount(food, readAmount(text))
