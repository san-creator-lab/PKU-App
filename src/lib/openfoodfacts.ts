/**
 * Open Food Facts NL client for barcode lookups and supermarket product search.
 * Keyless public API, with an offline fallback table of common Dutch & PKU
 * barcodes so demo/offline testing never blocks on network access.
 */

export interface OffProduct {
  code: string
  name: string
  brand: string | null
  protein_per_100g: number
  protein_per_serving: number
  serving_description: string
  emoji: string
}

export const DEMO_BARCODES: OffProduct[] = [
  {
    code: '8715700407760',
    name: 'Heinz Tomatenketchup',
    brand: 'Heinz',
    protein_per_100g: 1.2,
    protein_per_serving: 0.2,
    serving_description: 'portie (15 g)',
    emoji: '🍅',
  },
  {
    code: '5411188112709',
    name: 'Alpro Kokosnootdrink Original',
    brand: 'Alpro',
    protein_per_100g: 0.1,
    protein_per_serving: 0.2,
    serving_description: 'glas (200 ml)',
    emoji: '🥥',
  },
  {
    code: '5016533101010',
    name: 'Loprofin Eiwitarme Pasta Penne',
    brand: 'Loprofin',
    protein_per_100g: 0.5,
    protein_per_serving: 0.4,
    serving_description: 'portie ongekookt (75 g)',
    emoji: '🍝',
  },
  {
    code: '5202390015984',
    name: 'Violife Original Flavour Slices',
    brand: 'Violife',
    protein_per_100g: 0.0,
    protein_per_serving: 0.0,
    serving_description: '1 plak (20 g)',
    emoji: '🧀',
  },
  {
    code: '7622210449283',
    name: 'Oreo Original Koekjes',
    brand: 'Oreo',
    protein_per_100g: 5.3,
    protein_per_serving: 0.6,
    serving_description: '1 koekje (11 g)',
    emoji: '🍪',
  },
]

const OFFLINE_BY_CODE = new Map(DEMO_BARCODES.map((p) => [p.code, p]))

interface OffApiNutriments {
  proteins_100g?: number | string
  proteins_serving?: number | string
}

interface OffApiProduct {
  code?: string
  product_name?: string
  product_name_nl?: string
  brands?: string
  serving_size?: string
  nutriments?: OffApiNutriments
}

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100

/** Extract gram/ml weight from a serving string like "1 koekje (12,5 g)" or "30g". */
function parseServingGrams(servingSize?: string): number | null {
  if (!servingSize) return null
  const paren = servingSize.match(/\((\d+(?:[.,]\d+)?)\s*(?:g|ml)\b/i)
  if (paren) return Number(paren[1].replace(',', '.'))
  const direct = servingSize.match(/(\d+(?:[.,]\d+)?)\s*(?:g|ml)\b/i)
  if (direct) return Number(direct[1].replace(',', '.'))
  return null
}

function guessEmoji(name: string): string {
  const lower = name.toLowerCase()
  if (lower.includes('sap') || lower.includes('drink') || lower.includes('cola')) return '🧃'
  if (lower.includes('koek') || lower.includes('biscuit') || lower.includes('oreo')) return '🍪'
  if (lower.includes('chips') || lower.includes('popcorn')) return '🥔'
  if (lower.includes('brood') || lower.includes('cracker')) return '🍞'
  if (lower.includes('pasta') || lower.includes('spaghetti') || lower.includes('penne')) return '🍝'
  if (lower.includes('kaas') || lower.includes('violife')) return '🧀'
  if (lower.includes('choco') || lower.includes('hagelslag')) return '🍫'
  if (lower.includes('ketchup') || lower.includes('tomaat') || lower.includes('saus')) return '🍅'
  if (lower.includes('ijs')) return '🍨'
  if (lower.includes('snoep') || lower.includes('drop') || lower.includes('fruit')) return '🍬'
  return '🛒'
}

/** Exported for tests: one API product as we use it, or null without a usable value. */
export function offToProduct(raw: OffApiProduct, fallbackCode = ''): OffProduct | null {
  const rawName = (raw.product_name_nl || raw.product_name || '').trim()
  if (!rawName) return null
  const p100Raw = raw.nutriments?.proteins_100g
  if (p100Raw === undefined || p100Raw === null || p100Raw === '') return null
  const p100 = Number(String(p100Raw).replace(',', '.'))
  if (!Number.isFinite(p100) || p100 < 0 || p100 > 100) return null

  const brand = raw.brands ? raw.brands.split(',')[0].trim() : null
  const fullName =
    brand && !rawName.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} ${rawName}`
      : rawName

  const pServRaw = raw.nutriments?.proteins_serving
  const parsedServGrams = parseServingGrams(raw.serving_size)
  let pServ: number
  let servDesc: string

  const printed = pServRaw === undefined || pServRaw === null || pServRaw === '' ? NaN : Number(String(pServRaw).replace(',', '.'))
  const weighed = parsedServGrams && parsedServGrams > 0 ? (p100 * parsedServGrams) / 100 : null
  if (Number.isFinite(printed) && printed >= 0) {
    // Often the value per 100 g was typed in twice: the weight of the portion decides.
    const off = weighed !== null && Math.abs(printed - weighed) > Math.max(0.15, weighed * 0.2)
    pServ = round2(off ? weighed : printed)
    servDesc = raw.serving_size?.trim() || '1 portie'
  } else if (weighed !== null) {
    pServ = round2(weighed)
    servDesc = raw.serving_size!.trim()
  } else {
    pServ = round2(p100)
    servDesc = 'per 100 g'
  }

  return {
    code: raw.code || fallbackCode,
    name: fullName,
    brand,
    protein_per_100g: round2(p100),
    protein_per_serving: pServ,
    serving_description: servDesc,
    emoji: guessEmoji(fullName),
  }
}

export interface BarcodeLookup {
  product: OffProduct | null
  /** False when the database could not be asked: no internet, or no answer in time. */
  reached: boolean
}

/** Look up an EAN-8 / EAN-13 / UPC barcode on Open Food Facts, with offline fallback. */
export async function lookupBarcode(rawCode: string): Promise<BarcodeLookup> {
  const code = rawCode.replace(/\D/g, '')
  if (code.length < 8 || code.length > 14) return { product: null, reached: true }

  let reached = false

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 6500)
  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
      code,
    )}.json?fields=code,product_name,product_name_nl,brands,nutriments,serving_size`
    const res = await fetch(url, { signal: controller.signal })
    // An unknown code is a 404 with a normal answer.
    if (res.ok || res.status === 404) {
      const json = (await res.json()) as { status?: number; product?: OffApiProduct }
      reached = true
      if (json.status === 1 && json.product) {
        const parsed = offToProduct(json.product, code)
        if (parsed) return { product: parsed, reached }
      }
    }
  } catch {
    // Offline or blocked — fall back to built-in barcode dictionary below
  } finally {
    clearTimeout(timer)
  }

  return { product: OFFLINE_BY_CODE.get(code) ?? null, reached }
}

/** Search Dutch supermarket products on Open Food Facts NL. */
export async function searchOpenFoodFacts(
  query: string,
  signal?: AbortSignal,
): Promise<OffProduct[]> {
  const q = query.trim()
  if (q.length < 2) return []

  try {
    const url = `https://nl.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      q,
    )}&search_simple=1&action=process&json=1&page_size=15&fields=code,product_name,product_name_nl,brands,nutriments,serving_size`
    const res = await fetch(url, { signal })
    if (!res.ok) throw new Error('off_http_error')
    const json = (await res.json()) as { products?: OffApiProduct[] }
    const seen = new Set<string>()
    const out: OffProduct[] = []
    for (const raw of json.products ?? []) {
      const item = offToProduct(raw)
      if (!item) continue
      const key = item.name.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      out.push(item)
      if (out.length >= 10) break
    }
    return out
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') return []
    // Offline fallback: match built-in demo products
    const lower = q.toLowerCase()
    return DEMO_BARCODES.filter((p) => p.name.toLowerCase().includes(lower))
  }
}
