/**
 * Search that forgives a nine-year-old: "bannaan", "aardapel" and "kommkommer"
 * find what is meant. Words are compared by how they sound in Dutch, by their
 * stem ("appeltjes" is "appel") and with room for a slip of the finger.
 */

export interface Searchable {
  name: string
  aliases?: readonly string[]
  category?: string | null
}

/** Words children and grandparents use for things the handbook calls differently. */
const SYNONYMS: Record<string, string[]> = {
  boterham: ['brood'],
  bammetje: ['brood'],
  snee: ['brood'],
  toast: ['brood'],
  broodje: ['brood', 'ciabattine'],
  bolletje: ['ciabattine', 'broodje'],
  patat: ['friet'],
  patatje: ['friet'],
  frieten: ['friet'],
  pieper: ['aardappel'],
  krieltjes: ['aardappeltjes'],
  ranja: ['limonade'],
  siroop: ['limonade'],
  prik: ['cola'],
  frisdrank: ['cola'],
  macaroni: ['pasta'],
  spaghetti: ['pasta'],
  penne: ['pasta'],
  noedels: ['glasnudels'],
  mie: ['glasnudels'],
  muisjes: ['anijshagel'],
  hagel: ['hagelslag', 'vruchtenhagel'],
  confituur: ['jam'],
  boter: ['margarine', 'roomboter'],
  mayo: ['mayonaise'],
  ketjap: ['saus'],
  pannekoek: ['pannenkoek'],
  poffertjes: ['pannenkoek'],
  volkorenbrood: ['bruin brood'],
  cornflakes: ['ontbijtgranen', 'loops'],
  ontbijtgranen: ['loops'],
  toetje: ['rijstdessert', 'kokosyoghurt'],
  yoghurt: ['kokosyoghurt'],
  melk: ['melkvervanger', 'rijstdrink', 'kokosdrink'],
  kaas: ['violife', 'kaasvervanger', 'smeerkaas'],
  ei: ['eivervanger'],
  ijsje: ['waterijsje', 'sorbetijs', 'kokosijs'],
  ijs: ['waterijsje', 'sorbetijs', 'kokosijs'],
  snoep: ['fruitsnoepjes', 'winegums', 'lolly'],
  snoepje: ['fruitsnoepjes', 'winegums'],
  koek: ['koekje'],
  mandarijntje: ['mandarijn'],
  clementine: ['mandarijn'],
  nacho: ['tortillachips'],
  chocola: ['chocolade', 'chocotino'],
  bonen: ['sperziebonen'],
  boontjes: ['sperziebonen'],
  sla: ['ijsbergsla'],
  bosbessen: ['blauwe bessen'],
  sap: ['appelsap', 'sinaasappelsap', 'multivitaminesap'],
}

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

export const wordsOf = (s: string): string[] => plain(s).split(/[^a-z0-9]+/).filter(Boolean)

/** How a Dutch word sounds, roughly: enough to match the usual spelling slips. */
export function soundOf(word: string): string {
  return plain(word)
    .replace(/[^a-z0-9]/g, '')
    .replace(/^ch(?=[aio])/, 'sj') // chips, chocola, champignon
    .replace(/gn/g, 'nj')
    .replace(/ij|y/g, 'ei')
    .replace(/auw|ouw|au/g, 'ou')
    .replace(/sch/g, 'sg')
    .replace(/ch/g, 'g')
    .replace(/ph/g, 'f')
    .replace(/th/g, 't')
    .replace(/qu/g, 'kw')
    .replace(/x/g, 'ks')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/z/g, 's')
    .replace(/v/g, 'f')
    .replace(/(e?)ie/g, (all, e: string) => (e ? all : 'i')) // no lookbehind: older iPads cannot read it
    .replace(/dt$|d$/, 't')
    .replace(/(.)\1+/g, '$1')
}

/** Sound of the singular: "appeltjes", "appels" and "appel" are one word. */
export function stemOf(word: string): string {
  const s = soundOf(word)
  const cut = s
    .replace(/(?:etjes|etje|tjes|tje|pjes|pje|jes|je)$/, '')
    .replace(/(?:en|s)$/, '')
  return cut.length >= 3 ? cut : s
}

/** Edits needed to turn a into b (a swap of two letters is one), cut off above `max`. */
export function slips(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let before: number[] = []
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1]
      let cost = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (same ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cost = Math.min(cost, before[j - 2] + 1)
      row.push(cost)
      best = Math.min(best, cost)
    }
    if (best > max) return max + 1
    before = prev
    prev = row
  }
  return prev[b.length]
}

interface Word {
  plain: string
  sound: string
  stem: string
  /** "Thee (zonder melk)" is not a hit for "melk". */
  without: boolean
}
const wordCache = new Map<string, Word[]>()

function analyse(name: string): Word[] {
  let words = wordCache.get(name)
  if (!words) {
    const all = wordsOf(name)
    const from = all.indexOf('zonder')
    words = all.map((w, i) => ({ plain: w, sound: soundOf(w), stem: stemOf(w), without: from >= 0 && i > from }))
    wordCache.set(name, words)
  }
  return words
}

/** 0 is a perfect hit, higher is weaker, null is no match. */
function wordScore(query: Word, target: Word[]): number | null {
  let best: number | null = null
  const keep = (score: number) => {
    if (best === null || score < best) best = score
  }
  target.forEach((w, i) => {
    const place = (i === 0 ? 0 : 0.5) + (w.without && !query.without ? 6 : 0)
    if (w.plain === query.plain) return keep(place)
    if (query.stem.length >= 3 && w.stem === query.stem) return keep(0.25 + place)
    if (w.plain.startsWith(query.plain)) return keep(1.5 + place)
    // Dutch glues words together: "witbrood" is brood.
    if (query.plain.length >= 4 && w.plain.endsWith(query.plain)) return keep(2 + place)
    if (query.plain.length >= 3 && w.plain.includes(query.plain)) return keep(3 + place)
    if (query.stem.length >= 3 && w.sound.startsWith(query.stem)) return keep(2 + place)
    if (query.stem.length >= 4 && w.sound.includes(query.stem)) return keep(4 + place)
    // Room for one slip in a short word, two in a long one; also while still typing.
    const room = query.stem.length >= 7 ? 2 : query.stem.length >= 4 ? 1 : 0
    if (room > 0) {
      const off = Math.min(
        slips(query.stem, w.stem, room),
        slips(query.sound, w.sound.slice(0, query.sound.length), room),
      )
      if (off <= room) keep(5 + off + place)
    }
  })
  return best
}

/** Really another word for the same; the others are the nearest thing in the handbook. */
const SAME_THING = new Set(
  ['patat', 'patatje', 'frieten', 'pieper', 'krieltjes', 'ranja', 'siroop', 'frisdrank', 'prik', 'confituur', 'mayo', 'mandarijntje', 'clementine', 'boontjes', 'sla', 'bosbessen', 'nacho'].map(stemOf),
)

const SYNONYM_BY_STEM = new Map(Object.entries(SYNONYMS).map(([word, to]) => [stemOf(word), to]))

/** Score of a name for a query of one or more words, or null when it does not match. */
export function matchScore(query: string, name: string): number | null {
  const words = analyse(query)
  if (words.length === 0) return null
  const target = analyse(name)
  let total = 0
  for (const word of words) {
    let score = wordScore(word, target)
    for (const other of SYNONYM_BY_STEM.get(word.stem) ?? []) {
      const parts = analyse(other).map((w) => wordScore(w, target))
      if (parts.every((p): p is number => p !== null)) {
        const via = Math.max(...parts) + (SAME_THING.has(word.stem) ? 0.4 : 0.75)
        if (score === null || via < score) score = via
      }
    }
    if (score === null) return null
    total += score
  }
  return total / words.length
}

/** The same for a product, that may have more names. */
export function foodScore(query: string, food: Searchable): number | null {
  let best = matchScore(query, food.name)
  for (const alias of food.aliases ?? []) {
    const score = matchScore(query, alias)
    if (score !== null && (best === null || score + 0.3 < best)) best = score + 0.3
  }
  return best
}

export interface SearchHit<T> {
  food: T
  score: number
}

/**
 * Best matches first. `weight` lifts what this family really eats: a value of
 * 1 is worth about one step in quality of the match.
 */
export function searchFoods<T extends Searchable>(
  all: readonly T[],
  query: string,
  max: number,
  weight: (food: T) => number = () => 0,
): Array<SearchHit<T>> {
  const hits: Array<SearchHit<T> & { i: number }> = []
  all.forEach((food, i) => {
    const score = foodScore(query, food)
    if (score !== null) hits.push({ food, i, score: score - weight(food) })
  })
  hits.sort((a, b) => a.score - b.score || a.food.name.length - b.food.name.length || a.i - b.i)
  // A guess is only useful when nothing better was found.
  const sure = hits.filter((h) => h.score < 5)
  return (sure.length > 0 ? sure : hits).slice(0, max).map(({ food, score }) => ({ food, score }))
}
