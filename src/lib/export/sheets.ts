import { nl2 } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import { dateShort, MEAL_NAMES, periodText, type Diary } from './diary'
import type { Cell, SheetData } from './xlsx'

const two = (value: number): Cell => ({ value, decimals: 2 })
const whole = (value: number): Cell => ({ value, decimals: 0 })

const STATE: Record<Diary['days'][number]['state'], string> = {
  within: 'binnen budget',
  over: 'boven budget',
  open: 'loopt nog',
  none: 'niet gelogd',
  before: '',
}

/** Three sheets: the figures, one row per day and every product. */
export function diarySheets(d: Diary, note: string, today: string): SheetData[] {
  const drinks = d.drinkTarget > 0
  const label = (text: string): Cell => ({ bold: text })
  return [
    {
      name: 'Overzicht',
      widths: [30, 14, 14],
      rows: [
        [label(`Voedingsdagboek ${d.hero}`)],
        [periodText(d.from, d.to)],
        [`Gemaakt op ${dateShort(today)}`],
        [],
        [null, label('Eiwit (g)'), label('Phe (mg)')],
        [label('Dagbudget'), two(d.limit), whole(gramsToPhe(d.limit))],
        [label('Gemiddeld per gelogde dag'), ...(d.average === null ? [] : [two(d.average), whole(gramsToPhe(d.average))])],
        ...MEAL_NAMES.map((name, i): Cell[] => [
          `  waarvan ${name.toLowerCase()}`,
          two(d.mealAverages[i]),
          whole(gramsToPhe(d.mealAverages[i])),
        ]),
        [],
        [null, label('Dagen')],
        [label('Binnen budget'), whole(d.within)],
        [label('Boven budget'), whole(d.over)],
        [label('Niet gelogd'), whole(d.none)],
        ...(drinks && d.drinksAverage !== null
          ? [[], [label('Aminozuren per dag'), two(d.drinksAverage)], [label('Afgesproken per dag'), whole(d.drinkTarget)]]
          : []),
        ...(note.trim() ? [[], [label('Opmerking')], ...note.trim().split('\n').map((line): Cell[] => [line])] : []),
        [],
        ['Gerekend met 1 g eiwit = 50 mg fenylalanine (Phe). Vandaag telt niet mee in het gemiddelde.'],
      ],
    },
    {
      name: 'Per dag',
      head: [
        'Datum',
        'Eiwit (g)',
        'Phe (mg)',
        'Budget (g)',
        'Verschil (g)',
        ...MEAL_NAMES.map((m) => `${m} (g)`),
        ...(drinks ? ['Aminozuren', 'Afgesproken'] : []),
        'Producten',
        'Status',
      ],
      widths: [18, 10, 10, 11, 12, 12, 12, 15, 15, ...(drinks ? [12, 12] : []), 11, 15],
      rows: d.days
        .filter((day) => day.state !== 'before')
        .map((day) => {
          const logged = day.rows.length > 0
          const grams = (v: number): Cell => (logged ? two(v) : null)
          return [
            { date: day.date },
            grams(day.protein),
            logged ? whole(day.phe) : null,
            two(d.limit),
            grams(Math.round((day.protein - d.limit) * 100) / 100),
            ...day.meals.map(grams),
            ...(drinks ? [day.drinks === null ? null : whole(day.drinks), whole(d.drinkTarget)] : []),
            whole(day.rows.length),
            STATE[day.state],
          ]
        }),
    },
    {
      name: 'Alles',
      head: ['Datum', 'Tijd', 'Eetmoment', 'Product', 'Hoeveelheid', 'Gewogen (g)', 'Eiwit (g)', 'Phe (mg)', 'Gelogd door'],
      widths: [18, 8, 13, 38, 26, 12, 10, 10, 14],
      rows: d.days.flatMap((day) =>
        day.rows.map((r): Cell[] => [
          { date: day.date },
          r.time,
          r.meal,
          r.name,
          r.amount,
          r.weight === null ? null : r.weight,
          two(r.protein),
          whole(r.phe),
          r.by,
        ]),
      ),
    },
  ]
}

/**
 * A field of a semicolon file. A text that starts like a formula gets a quote
 * in front, so a spreadsheet shows it instead of working it out.
 */
function field(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[;"\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** One row per product, the way Dutch Excel reads it: semicolons and decimal commas. */
export function diaryCsv(d: Diary): string {
  const rows = d.days.flatMap((day) =>
    day.rows.map((r) =>
      [day.date, r.time ?? '', field(r.meal), field(r.name), field(r.amount), nl2(r.protein), String(r.phe), field(r.by)].join(';'),
    ),
  )
  return ['datum;tijd;eetmoment;product;hoeveelheid;eiwit_gram;phe_mg;gelogd_door', ...rows].join('\r\n')
}
