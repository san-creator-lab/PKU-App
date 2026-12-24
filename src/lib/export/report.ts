import { weekStartISO } from '@/lib/dates'
import { nl1 } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import { budgetText, dateShort, dayCount, MEAL_NAMES, periodText, type Diary, type DiaryDay } from './diary'
import { A4, printable, textWidth, wrap, type Page } from './pdf'

/**
 * The report for the dietitian: one page with the figures, then the diary day
 * by day. Calm on purpose, and still readable from a black and white printer.
 */

const INK = '#141414'
const SOFT = '#5B5B5B'
const RULE = '#D9D4C3'
const BAND = '#F4F0E2'
const YELLOW = '#FFD60A'
export const WITHIN = '#2B7FC4'
export const OVER = '#D92B2A'

const LEFT = 42
const RIGHT = A4.width - 42
const WIDE = RIGHT - LEFT
const BOTTOM = A4.height - 54

const weekday = (iso: string, style: 'long' | 'short' = 'long'): string =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('nl-NL', { weekday: style }).replace('.', '')
const dayMonth = (iso: string): string =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }).replace('.', '')
/** Always two decimals, so the figures line up under each other. */
const grams = (v: number): string => v.toFixed(2).replace('.', ',')
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** Fits a name on one line, with dots when it does not. */
function clip(text: string, size: number, width: number, bold = false): string {
  let t = printable(text)
  if (textWidth(t, size, bold) <= width) return t
  while (t.length > 1 && textWidth(`${t}…`, size, bold) > width) t = t.slice(0, -1).trimEnd()
  return `${t}…`
}

class Paper {
  readonly pages: Page[] = []
  y = 0

  constructor() {
    this.next()
  }

  get page(): Page {
    return this.pages[this.pages.length - 1]
  }

  next(): void {
    this.pages.push([])
    this.y = 48
  }

  /** `at` is where the text starts, or ends when `end` is set. */
  text(text: string, at: number, y: number, o: { size?: number; bold?: boolean; color?: string; end?: boolean; middle?: boolean } = {}): void {
    const { size = 9.5, bold = false, color = INK } = o
    const clean = printable(text)
    if (!clean) return
    const w = textWidth(clean, size, bold)
    this.page.push({ kind: 'text', x: o.end ? at - w : o.middle ? at - w / 2 : at, y, size, bold, color, text: clean })
  }

  box(x: number, y: number, w: number, h: number, color: string, line?: string): void {
    this.page.push({ kind: 'box', x, y, w, h, color, line })
  }

  rule(y: number, color = RULE, width = 0.7, x1 = LEFT, x2 = RIGHT, dash = false): void {
    this.page.push({ kind: 'line', x1, y1: y, x2, y2: y, color, width, dash })
  }

  heading(text: string, x = LEFT): void {
    this.text(text, x, this.y, { size: 11.5, bold: true })
  }
}

export interface ReportOptions {
  /** Every product, or only the totals per day. */
  detail: 'all' | 'totals'
  note: string
  today: string
}

export const reportTitle = (d: Pick<Diary, 'hero'>): string => `Voedingsdagboek ${d.hero}`

export function reportPages(d: Diary, o: ReportOptions): Page[] {
  const p = new Paper()
  summary(p, d, o)
  if (o.detail === 'all') dayByDay(p, d)
  else totals(p, d)

  p.pages.forEach((page, i) => {
    const foot = new Paper()
    foot.rule(A4.height - 40)
    foot.text(`Hero Fuel · ${reportTitle(d)} · ${periodText(d.from, d.to)}`, LEFT, A4.height - 28, { size: 8, color: SOFT })
    foot.text(`Bladzijde ${i + 1} van ${p.pages.length}`, RIGHT, A4.height - 28, { size: 8, color: SOFT, end: true })
    page.push(...foot.page)
  })
  return p.pages
}

// -- first page ----------------------------------------------------------------

function summary(p: Paper, d: Diary, o: ReportOptions): void {
  p.page.push({
    kind: 'shape',
    points: [[56, 34], [42, 57], [51, 57], [47, 74], [65, 50], [55, 50]],
    color: YELLOW,
    line: INK,
  })
  p.text(clip(reportTitle(d), 21, WIDE - 40, true), 76, 53, { size: 21, bold: true })
  p.text(`${periodText(d.from, d.to)} (${dayCount(d.days.length)})`, 76, 70, { size: 10.5, color: SOFT })
  p.text(`Gemaakt op ${dateShort(o.today)}`, RIGHT, 70, { size: 9, color: SOFT, end: true })
  p.rule(84, INK, 1.6)

  // key figures
  const tiles: Array<[string, string, string]> = [
    ['Gemiddeld per dag', d.average === null ? '-' : `${nl1(d.average)} g`, d.average === null ? 'nog geen volle dag' : `${gramsToPhe(d.average)} mg Phe`],
    ['Dagbudget', `${nl1(d.limit)} g`, `${gramsToPhe(d.limit)} mg Phe`],
    ['Binnen budget', `${d.within} van ${d.counted}`, d.counted === 1 ? 'gelogde dag' : 'gelogde dagen'],
  ]
  if (d.drinkTarget > 0) {
    tiles.push([
      'Aminozuren per dag',
      d.drinksAverage === null ? '-' : `${nl1(d.drinksAverage)} van ${d.drinkTarget}`,
      d.drinksAverage === null ? 'niet bijgehouden' : 'gemiddeld genomen',
    ])
  }
  const gap = 9
  const w = (WIDE - gap * (tiles.length - 1)) / tiles.length
  tiles.forEach(([label, value, sub], i) => {
    const x = LEFT + i * (w + gap)
    p.box(x, 98, w, 62, BAND)
    p.text(label, x + 9, 113, { size: 8.5, color: SOFT, bold: true })
    p.text(value, x + 9, 136, { size: 19, bold: true })
    p.text(sub, x + 9, 151, { size: 8.5, color: SOFT })
  })
  const facts = [
    `Boven budget: ${dayCount(d.over)}`,
    `niet gelogd: ${dayCount(d.none)}`,
    ...(d.days.some((day) => day.state === 'open') ? ['vandaag loopt nog en telt niet mee'] : []),
  ]
  p.text(`${facts.join(' · ')}.`, LEFT, 176, { size: 9, color: SOFT })

  p.y = 202
  chart(p, d)

  // two lists next to each other
  const half = (WIDE - 26) / 2
  const right = LEFT + half + 26
  const start = p.y
  p.heading('Per eetmoment, gemiddeld')
  const most = Math.max(...d.mealAverages, 0.01)
  MEAL_NAMES.forEach((name, i) => {
    const y = start + 20 + i * 19
    const bar = half - 128
    p.text(name, LEFT, y, { size: 9.5 })
    p.box(LEFT + 66, y - 7.5, Math.max(1, (d.mealAverages[i] / most) * bar), 9, WITHIN)
    p.text(`${nl1(d.mealAverages[i])} g`, LEFT + half, y, { size: 9.5, bold: true, end: true })
  })
  p.heading('Hier zat het meeste eiwit in', right)
  const top = d.top.slice(0, 6)
  if (top.length === 0) p.text('Nog niets gelogd.', right, start + 20, { color: SOFT })
  top.forEach((t, i) => {
    const y = start + 20 + i * 14
    p.text(clip(t.name, 9.5, half - 88), right, y, { size: 9.5 })
    p.text(`${t.times}×`, RIGHT - 46, y, { size: 9, color: SOFT, end: true })
    p.text(`${nl1(t.protein)} g`, RIGHT, y, { size: 9.5, bold: true, end: true })
  })
  p.y = start + 20 + 6 * 14 + 14

  const note = o.note.trim()
  if (note) {
    const all = note.split('\n').flatMap((line) => wrap(line, 9.5, WIDE - 24))
    const room = Math.floor((BOTTOM - 26 - p.y - 34) / 13)
    const lines = all.length > room ? [...all.slice(0, room - 1), `${all[room - 1].slice(0, -1)}…`] : all
    p.box(LEFT, p.y, WIDE, lines.length * 13 + 30, '#FFFBE6', RULE)
    p.text('Opmerking', LEFT + 12, p.y + 17, { size: 9.5, bold: true })
    lines.forEach((line, i) => p.text(line, LEFT + 12, p.y + 32 + i * 13))
    p.y += lines.length * 13 + 44
  }
  p.text(
    'Bijgehouden door het gezin in Hero Fuel. Gerekend met 1 g eiwit = 50 mg fenylalanine (Phe). Een schatting, geen meting.',
    LEFT,
    BOTTOM,
    { size: 8, color: SOFT },
  )
}

interface Bar {
  label: string
  value: number
  state: DiaryDay['state']
}

/** Days as bars; a long period is summed up per week, so bars never become hairs. */
export function bars(d: Diary): { per: 'dag' | 'week'; list: Bar[] } {
  const days = d.days.filter((day) => day.state !== 'before')
  if (days.length <= 45) {
    return { per: 'dag', list: days.map((day) => ({ label: dayMonth(day.date), value: day.protein, state: day.state })) }
  }
  const weeks = new Map<string, number[]>()
  for (const day of days) {
    const week = weekStartISO(day.date)
    const seen = weeks.get(week) ?? []
    if (day.state === 'within' || day.state === 'over') seen.push(day.protein)
    weeks.set(week, seen)
  }
  return {
    per: 'week',
    list: [...weeks].map(([week, values]) => {
      const value = values.length ? values.reduce((n, v) => n + v, 0) / values.length : 0
      return {
        label: dayMonth(week < d.from ? d.from : week),
        value,
        state: !values.length ? 'none' : Math.round(value * 10) / 10 > d.limit ? 'over' : 'within',
      }
    }),
  }
}

function chart(p: Paper, d: Diary): void {
  const { per, list } = bars(d)
  p.heading(per === 'dag' ? 'Eiwit per dag' : 'Eiwit per dag, gemiddeld per week')
  // legend at the right of the heading
  let x = RIGHT
  for (const [label, color] of [['boven budget', OVER], ['binnen budget', WITHIN]] as const) {
    p.text(label, x, p.y, { size: 8.5, color: SOFT, end: true })
    x -= textWidth(label, 8.5) + 12
    p.box(x, p.y - 7, 8, 8, color)
    x -= 12
  }

  const top = p.y + 22
  const height = 116
  const base = top + height
  const x0 = LEFT + 26
  const max = Math.max(d.limit, ...list.map((b) => b.value)) * 1.08
  const at = (v: number): number => base - (v / max) * height
  if (list.length === 0) {
    p.text('Geen dagen om te laten zien.', LEFT, top + 40, { color: SOFT })
    p.y = base + 40
    return
  }
  const slot = (RIGHT - x0) / list.length
  const w = Math.min(26, slot * 0.72)
  p.text(nl1(d.limit), x0 - 6, at(d.limit) + 3, { size: 8.5, bold: true, end: true })
  p.text('0', x0 - 6, base + 3, { size: 8.5, color: SOFT, end: true })
  const every = Math.ceil(list.length / 14)
  list.forEach((b, i) => {
    const mid = x0 + slot * (i + 0.5)
    if (b.value > 0) {
      const color = b.state === 'over' ? OVER : WITHIN
      if (b.state === 'open') p.box(mid - w / 2, at(b.value), w, base - at(b.value), '#FFFFFF', WITHIN)
      else p.box(mid - w / 2, at(b.value), w, base - at(b.value), color)
    } else if (b.state === 'none') {
      p.text('×', mid, base - 4, { size: 9, color: SOFT, middle: true })
    }
    if (i % every === 0) {
      const half = textWidth(b.label, 7.5) / 2
      p.text(b.label, Math.min(mid, RIGHT - half), base + 13, { size: 7.5, color: SOFT, middle: true })
    }
  })
  p.rule(base, INK, 0.9, x0)
  p.rule(at(d.limit), INK, 0.9, x0, RIGHT, true)
  if (list.length <= 16) {
    list.forEach((b, i) => {
      if (b.value <= 0) return
      const mid = x0 + slot * (i + 0.5)
      const y = at(b.value) - 4
      // a white patch keeps the figure readable where it meets the budget line
      if (at(d.limit) > y - 8 && at(d.limit) < y + 2) p.box(mid - 8, y - 7, 16, 8.5, '#FFFFFF')
      p.text(nl1(b.value), mid, y, { size: 8, middle: true })
    })
  }
  const explain = [
    'Stippellijn = dagbudget',
    ...(list.some((b) => b.state === 'none') ? ['× = niet gelogd'] : []),
    ...(list.some((b) => b.state === 'open' && b.value > 0) ? ['open balk = vandaag, loopt nog'] : []),
  ]
  p.text(explain.join(' · '), x0, base + 27, { size: 8, color: SOFT })
  p.y = base + 54
}

// -- the diary itself -------------------------------------------------------------

const COL = { meal: LEFT, time: LEFT + 64, name: LEFT + 98, amount: LEFT + 304, protein: RIGHT - 46, phe: RIGHT }

function dayByDay(p: Paper, d: Diary): void {
  const head = (): void => {
    const o = { size: 8, bold: true, color: SOFT }
    p.text('Eetmoment', COL.meal, p.y, o)
    p.text('Tijd', COL.time, p.y, o)
    p.text('Product', COL.name, p.y, o)
    p.text('Hoeveelheid', COL.amount, p.y, o)
    p.text('Eiwit', COL.protein, p.y, { ...o, end: true })
    p.text('Phe', COL.phe, p.y, { ...o, end: true })
    p.rule(p.y + 5, INK, 0.9)
    p.y += 14
  }
  const page = (): void => {
    p.next()
    head()
  }
  page()

  /** Days without a log in a row become one line. */
  let gap: string[] = []
  const closeGap = (): void => {
    if (gap.length === 0) return
    if (p.y + 24 > BOTTOM) page()
    const text = gap.length === 1 ? capital(`${weekday(gap[0])} ${dayMonth(gap[0])}`) : `${dayMonth(gap[0])} t/m ${dayMonth(gap[gap.length - 1])}`
    p.text(`${text}: niets gelogd`, COL.meal + 7, p.y + 9, { color: SOFT })
    p.y += 24
    gap = []
  }

  for (const day of d.days) {
    if (day.state === 'before') continue
    if (day.rows.length === 0) {
      if (day.state === 'none') gap.push(day.date)
      continue
    }
    closeGap()
    const lines = day.rows.map((r) => ({
      r,
      name: wrap(r.name, 9.5, COL.amount - COL.name - 8),
      amount: wrap(r.amount, 9.5, COL.protein - COL.amount - 34),
    }))
    const tall = (l: (typeof lines)[number]): number => Math.max(l.name.length, l.amount.length) * 12 + 4
    const title = (more: boolean): void => {
      p.box(LEFT, p.y - 2, WIDE, 20, BAND)
      p.text(`${capital(weekday(day.date))} ${dateShort(day.date)}${more ? ' (vervolg)' : ''}`, LEFT + 7, p.y + 12, { size: 10.5, bold: true })
      if (!more) {
        p.text(`${grams(day.protein)} g`, COL.protein, p.y + 12, { size: 10.5, bold: true, end: true })
        p.text(`${day.phe} mg`, COL.phe - 4, p.y + 12, { size: 9.5, bold: true, end: true })
        const drinks = day.drinks !== null ? ` · aminozuren ${day.drinks} van ${d.drinkTarget}` : ''
        p.text(`${budgetText(day, d.limit)}${drinks}`, COL.protein - 52, p.y + 12, {
          size: 8.5,
          color: day.state === 'over' ? OVER : SOFT,
          end: true,
        })
      }
      p.y += 32
    }
    // never a day title alone at the bottom, and short days stay in one piece
    const whole = 32 + lines.reduce((n, l) => n + tall(l), 0)
    const least = 32 + lines.slice(0, 3).reduce((n, l) => n + tall(l), 0)
    if (p.y + (whole < 260 ? whole : least) > BOTTOM) page()
    title(false)
    let meal = ''
    lines.forEach((l, i) => {
      if (p.y + tall(l) - 8 > BOTTOM) {
        page()
        title(true)
        meal = ''
      }
      if (l.r.meal !== meal) {
        if (meal && i > 0) p.rule(p.y - 9.5, RULE, 0.6)
        p.text(l.r.meal, COL.meal + 7, p.y, { size: 9, bold: true })
        meal = l.r.meal
      }
      p.text(l.r.time ?? '', COL.time, p.y, { size: 9, color: SOFT })
      l.name.forEach((line, n) => p.text(line, COL.name, p.y + n * 12))
      l.amount.forEach((line, n) => p.text(line, COL.amount, p.y + n * 12, { color: SOFT }))
      p.text(`${grams(l.r.protein)} g`, COL.protein, p.y, { end: true })
      p.text(`${l.r.phe} mg`, COL.phe - 4, p.y, { size: 9, color: SOFT, end: true })
      p.y += tall(l)
    })
    p.y += 10
  }
  closeGap()
  if (d.days.some((day) => day.rows.some((r) => r.time === null))) {
    if (p.y + 14 > BOTTOM) page()
    p.text('Geen tijd erbij? Dan is het op een andere dag ingevuld.', LEFT, p.y + 6, { size: 8, color: SOFT })
  }
}

/** One line per day, with the moments next to each other. */
function totals(p: Paper, d: Diary): void {
  const drinks = d.drinkTarget > 0
  const ends = [LEFT + 178, LEFT + 230, ...[0, 1, 2, 3].map((i) => LEFT + 288 + i * (drinks ? 58 : 74))]
  const head = (): void => {
    const o = { size: 8, bold: true, color: SOFT }
    p.text('Dag', LEFT, p.y, o)
    ;['Eiwit', 'Phe', ...MEAL_NAMES].forEach((name, i) => p.text(name, ends[i], p.y, { ...o, end: true }))
    if (drinks) p.text('Aminoz.', RIGHT, p.y, { ...o, end: true })
    p.rule(p.y + 5, INK, 0.9)
    p.y += 17
  }
  p.next()
  head()
  let week = ''
  for (const day of d.days) {
    if (day.state === 'before') continue
    if (p.y > BOTTOM) {
      p.next()
      head()
      week = ''
    }
    const monday = weekStartISO(day.date)
    if (week && monday !== week) p.rule(p.y - 10.5, INK, 0.5)
    week = monday
    const logged = day.rows.length > 0
    p.text(`${weekday(day.date, 'short')} ${dateShort(day.date)}`, LEFT, p.y)
    if (!logged) p.text(day.state === 'open' ? 'loopt nog' : 'niet gelogd', ends[0], p.y, { size: 9, color: SOFT, end: true })
    else {
      p.text(`${grams(day.protein)} g`, ends[0], p.y, { bold: true, end: true, color: day.state === 'over' ? OVER : INK })
      if (day.state !== 'within') p.text(day.state === 'over' ? 'boven' : 'loopt', ends[0] - 52, p.y, { size: 8, end: true, color: day.state === 'over' ? OVER : SOFT })
      p.text(`${day.phe} mg`, ends[1], p.y, { color: SOFT, end: true })
      day.meals.forEach((v, i) => p.text(v > 0 ? grams(v) : '-', ends[i + 2], p.y, { color: SOFT, end: true }))
    }
    if (drinks && day.drinks !== null) p.text(`${day.drinks} van ${d.drinkTarget}`, RIGHT, p.y, { color: SOFT, end: true })
    p.rule(p.y + 5, RULE, 0.5)
    p.y += 16
  }
}
