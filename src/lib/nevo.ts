/**
 * Offline RIVM NEVO-online 2025/9.0 Dutch Food Composition lookup.
 * Source: RIVM, NEVO-online versie 2025/9.0 (public/data/nevo-2025.json).
 * Lazy-loaded on first search and cached in memory so initial bundle stays tiny.
 */

export interface NevoFood {
  nevoCode: number
  name: string
  group: string
  protein_per_100g: number
  protein_per_serving: number
  serving_description: string
  kcal_per_100g: number
  /** Everything else it is called, the library order of the table included. */
  aliases?: string[]
  emoji: string
}

interface RawNevoPayload {
  version: string
  source: string
  groups: string[]
  /** [nevoCode, name, groupIdx, proteinPer100g, kcalPer100g?, synonym?] */
  items: Array<[number, string, number, number, number?, string?]>
}

const GROUP_EMOJI: Array<[RegExp, string]> = [
  [/aardappel/i, '🥔'],
  [/brood/i, '🍞'],
  [/graan|meel|pasta|rijst/i, '🌾'],
  [/groente/i, '🥦'],
  [/fruit/i, '🍎'],
  [/ei(er)?/i, '🥚'],
  [/vlees|gevogelte/i, '🍗'],
  [/vis|schaal/i, '🐟'],
  [/peulvrucht/i, '🫘'],
  [/melk|zuivel|kaas/i, '🧀'],
  [/noten|zaden/i, '🥜'],
  [/vet|olie|boter/i, '🧈'],
  [/suiker|snoep|gebak|koek/i, '🍪'],
  [/drank|koffie|thee|sap/i, '🥤'],
  [/soep|saus/i, '🥣'],
  [/snack|zout/i, '🥨'],
  [/kruid|specerij/i, '🌿'],
]

function emojiForGroup(group: string): string {
  for (const [re, emoji] of GROUP_EMOJI) {
    if (re.test(group)) return emoji
  }
  return '🍽️'
}

/**
 * The table files things the way a library does: "Saus soja-", "Kip m vel".
 * People say "Sojasaus" and "Kip met vel".
 */
export function readableName(name: string): string {
  return name
    .replace(/^(\S+) (\S+)-(?=\s|$)/, (_, head: string, sort: string) => sort + head.toLowerCase())
    .replace(/ m /g, ' met ')
    .replace(/ z /g, ' zonder ')
    .replace(/ v /g, ' van ')
    .replace(/ gem(?= |$)/g, '')
    .replace(/^./, (c) => c.toUpperCase())
}

let cachedFoods: NevoFood[] | null = null
let loadingPromise: Promise<NevoFood[]> | null = null

export async function loadNevoFoods(): Promise<NevoFood[]> {
  if (cachedFoods) return cachedFoods
  if (loadingPromise) return loadingPromise

  const base = import.meta.env.BASE_URL || '/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  const url = `${normalizedBase}data/nevo-2025.json`

  loadingPromise = fetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`NEVO load failed: HTTP ${res.status}`)
      const payload = (await res.json()) as RawNevoPayload
      const foods: NevoFood[] = payload.items.map((tuple) => {
        const [nevoCode, name, groupIdx, proteinPer100g, kcalPer100g = 0, synonym] = tuple
        const group = payload.groups[groupIdx] ?? 'Overig'
        return {
          nevoCode,
          name: readableName(name),
          group,
          protein_per_100g: proteinPer100g,
          protein_per_serving: proteinPer100g,
          serving_description: '100 g · RIVM NEVO',
          kcal_per_100g: kcalPer100g,
          aliases: [name, synonym].filter((n): n is string => Boolean(n) && n !== readableName(name)),
          emoji: emojiForGroup(group),
        }
      })
      cachedFoods = foods
      return foods
    })
    .catch(() => {
      loadingPromise = null
      return []
    })

  return loadingPromise
}

export async function searchNevoFoods(query: string, limit = 25): Promise<NevoFood[]> {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return []

  const all = await loadNevoFoods()
  const tokens = q.split(/\s+/).filter(Boolean)

  const exactPrefix: NevoFood[] = []
  const matches: NevoFood[] = []

  for (const item of all) {
    const nameLower = item.name.toLowerCase()
    const haystack = [nameLower, ...(item.aliases ?? []).map((a) => a.toLowerCase())].join(' ')

    let ok = true
    for (const tok of tokens) {
      if (!haystack.includes(tok)) {
        ok = false
        break
      }
    }
    if (!ok) continue

    if (nameLower.startsWith(q)) {
      exactPrefix.push(item)
    } else {
      matches.push(item)
    }
  }

  return [...exactPrefix, ...matches].slice(0, limit)
}
