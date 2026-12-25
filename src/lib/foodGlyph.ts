/** Picks the drawn food picture that fits a product name (Dutch), group or emoji. */

export type FoodGlyph =
  | 'apple' | 'pear' | 'banana' | 'strawberry' | 'grapes' | 'citrus' | 'melon' | 'kiwi'
  | 'pineapple' | 'peach' | 'cherry' | 'blueberry' | 'carrot' | 'tomato' | 'cucumber'
  | 'pepper' | 'leaf' | 'broccoli' | 'mushroom' | 'beans' | 'corn' | 'root' | 'avocado'
  | 'potato' | 'fries' | 'chips' | 'popcorn' | 'popsicle' | 'icecream' | 'lolly' | 'candy'
  | 'cookie' | 'cracker' | 'bread' | 'baguette' | 'pancake' | 'bowl' | 'pasta' | 'soup'
  | 'pizza' | 'wrap' | 'glass' | 'juice' | 'soda' | 'tea' | 'carton' | 'coconut'
  | 'dessert' | 'jar' | 'honey' | 'sprinkles' | 'chocolate' | 'butter' | 'cheese' | 'sauce'
  | 'mayo' | 'flour' | 'egg' | 'meat' | 'fish' | 'nuts' | 'plate' | 'star' | 'bag'

/** First match wins: compound products come before their ingredients. */
const RULES: Array<[RegExp, FoodGlyph]> = [
  [/chips|kroepoek|nacho/, 'chips'],
  [/friet|patat/, 'fries'],
  [/fritessaus|mayo|knoflooksaus|yoghurtsaus/, 'mayo'],
  [/ketchup|curry|barbecuesaus|satesaus/, 'sauce'],
  [/pizza/, 'pizza'],
  [/tortilla|wrap|taco|pannenkoekwrap/, 'wrap'],
  [/rijstwafel|maiswafel/, 'cracker'],
  [/pannenkoek|poffer|wafel/, 'pancake'],
  [/soep|bouillon/, 'soup'],
  [/appelstroop|honing|stroop/, 'honey'],
  [/hagel|vlokken|muisjes/, 'sprinkles'],
  [/jam\b|marmelade|speculoospasta|pindakaas/, 'jar'],
  [/appelmoes|compote/, 'dessert'],
  [/pasta|penne|spaghetti|macaroni|fusilli|noedel|noodle|mihoen|lasagne/, 'pasta'],
  [/smoothie|sap\b|appelsap|diksap|limonade|siroop|knijpfruit|multivit/, 'juice'],
  [/\bcola|ijsthee|frisdrank|sinas|cassis|7.?up|fanta/, 'soda'],
  [/thee|koffie|cacao|chocomel/, 'tea'],
  [/drink|melk|prozero|snopro|preparaat|flesvoeding/, 'carton'],
  [/water(?!m|ijs)/, 'glass'],
  [/waterijs|raket|perenijs/, 'popsicle'],
  [/ijs\b|ijsje|sorbet|roomijs/, 'icecream'],
  [/yoghurt|dessert|pudding|vla\b|toetje|kwark/, 'dessert'],
  [/lolly/, 'lolly'],
  [/snoep(?!tomaat)|winegum|drop\b|zuurstok|pepermunt|schuim|spek\b/, 'candy'],
  [/choco|reep\b/, 'chocolate'],
  [/koek|biscuit|oreo|speculaas|vinger|frollini|gebakje|cake|taart|muffin/, 'cookie'],
  [/popcorn/, 'popcorn'],
  [/beschuit|cracker|knäck|knack|toast|stokjes/, 'cracker'],
  [/ciabatt|stokbrood|baguette|croissant|bolletje|broodje/, 'baguette'],
  [/brood|boterham|pan carr/, 'bread'],
  [/ontbijtgranen|loops|cornflakes|muesli|havermout|pap\b|rijst|couscous|graan|quinoa/, 'bowl'],
  [/meel|bloem\b|mix\b|suiker|poeder(?!.*ei)/, 'flour'],
  [/kaas|violife|cheddar/, 'cheese'],
  [/boter|margarine|halvarine|olie/, 'butter'],
  [/saus/, 'sauce'],
  [/salade|sla\b|spinazie|andijvie|witlof|prei/, 'leaf'],
  [/aardappel|rösti|puree|krieltjes/, 'potato'],
  [/water.?meloen|meloen/, 'melon'],
  [/banaan/, 'banana'],
  [/aardbei|framboos|frambozen/, 'strawberry'],
  [/druif|druiven|rozijn/, 'grapes'],
  [/sinaasappel|mandarijn|citroen|grapefruit|limoen/, 'citrus'],
  [/kiwi/, 'kiwi'],
  [/ananas/, 'pineapple'],
  [/perzik|nectarine|mango|abrikoos|pruim/, 'peach'],
  [/kers/, 'cherry'],
  [/bes\b|bessen|bramen|braam/, 'blueberry'],
  [/\bpeer|peren/, 'pear'],
  [/kokos/, 'coconut'],
  [/appel/, 'apple'],
  [/tomaat|tomaten/, 'tomato'],
  [/komkommer|courgette|augurk/, 'cucumber'],
  [/wortel|pompoen/, 'carrot'],
  [/paprika/, 'pepper'],
  [/broccoli|bloemkool|spruit/, 'broccoli'],
  [/champignon|paddenstoel/, 'mushroom'],
  [/boon|bonen|erwt|peul|linze/, 'beans'],
  [/mais/, 'corn'],
  [/biet|radijs|ui\b/, 'root'],
  [/avocado/, 'avocado'],
  [/\beieren|\bei\b|eivervanger|omelet/, 'egg'],
  [/kip|vlees|gehakt|worst|ham\b|burger|rund|varken|bacon/, 'meat'],
  [/vis\b|zalm|tonijn|garnaal|haring|kabeljauw/, 'fish'],
  [/noot|noten|pinda|amandel|zaad|zaden/, 'nuts'],
]

const GROUPS: Array<[RegExp, FoodGlyph]> = [
  [/samengesteld|maaltijd|gerecht/, 'plate'],
  [/fruit/, 'apple'],
  [/groente/, 'leaf'],
  [/aardappel/, 'potato'],
  [/gebak|koek/, 'cookie'],
  [/brood\b/, 'bread'],
  [/beleg/, 'jar'],
  [/graan|meel/, 'bowl'],
  [/zuivelvervang|melk/, 'carton'],
  [/kaas/, 'cheese'],
  [/drank|dranken/, 'glass'],
  [/saus|sauzen/, 'sauce'],
  [/soep/, 'soup'],
  [/snoep|suiker/, 'candy'],
  [/snack|zout/, 'cracker'],
  [/vlees|gevogelte/, 'meat'],
  [/vis/, 'fish'],
  [/ei/, 'egg'],
  [/noten|zaden/, 'nuts'],
  [/peulvrucht/, 'beans'],
  [/vetten|oli/, 'butter'],
  [/kruid/, 'leaf'],
]

/**
 * @param name     product or meal name as logged (portion suffixes are fine)
 * @param category library category or NEVO food group
 * @param emoji    stored emoji; only used to recognise the family's own meals
 */
export function foodGlyph(name: string, category?: string | null, emoji?: string | null): FoodGlyph {
  const n = name.toLowerCase()
  const group = (category ?? '').toLowerCase()
  // A combined dish is a plate, not its first ingredient.
  if (emoji === '🍱' || group === 'samengesteld' || / \+ | en .* met /.test(n)) return 'plate'
  // "Brood met jam" is bread: look at the part before "met" first.
  const head = n.split(/ met | \(| ×/)[0]
  for (const part of [head, n]) {
    for (const [re, glyph] of RULES) if (re.test(part)) return glyph
  }
  for (const [re, glyph] of GROUPS) if (re.test(group)) return glyph
  if (emoji === '⭐') return 'star'
  if (emoji === '🛒') return 'bag'
  return 'plate'
}
