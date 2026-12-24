import { describe, expect, it } from 'vitest'
import type { FoodEntry, MealType } from '@/lib/backend'
import { addDays } from '@/lib/dates'
import { budgetText, buildDiary, fileBase, hasLogs, periodText, type DiaryInput } from '../diary'
import { A4, pdfFile, printable, textWidth, wrap, type Page } from '../pdf'
import { bars, reportPages } from '../report'
import { diaryCsv, diarySheets } from '../sheets'
import { excelDate, xlsxFile } from '../xlsx'

const TODAY = '2026-12-24'
let n = 0
const log = (date: string, food_name: string, protein_grams: number, meal_type: MealType = 'lunch', at = `${date}T12:30:00`): FoodEntry => {
  const id = `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
  return { id, client_id: id, food_name, protein_grams, meal_type, date, source: 'library', photo_url: null, family_id: 'f', logged_by: 'h', created_at: at } as FoodEntry
}
const diary = (entries: FoodEntry[], more: Partial<DiaryInput> = {}) =>
  buildDiary({
    hero: 'Max',
    from: '2026-12-18',
    to: TODAY,
    today: TODAY,
    limit: 8,
    drinkTarget: 2,
    dailyLog: {},
    entries,
    profiles: [{ id: 'h', display_name: 'Max' }],
    ...more,
  })
const words = (pages: Page[]) => pages.map((p) => p.flatMap((m) => (m.kind === 'text' ? [m.text] : [])))
const ascii = (bytes: Uint8Array) => Array.from(bytes, (b) => String.fromCharCode(b)).join('')

describe('the diary of a period', () => {
  it('has every day of the period, and counts only closed days with a log', () => {
    const d = diary([log('2026-12-20', 'Friet (150 g)', 9), log('2026-12-22', 'Appel', 0.5), log(TODAY, 'Banaan', 1)])
    expect(d.days.map((x) => x.state)).toEqual(['before', 'before', 'over', 'none', 'within', 'none', 'open'])
    expect([d.counted, d.within, d.over, d.none]).toEqual([2, 1, 1, 2])
    expect(d.average).toBe(4.75)
  })

  it('days before the period starts do not leak in, and an older first log counts as started', () => {
    const d = diary([log('2026-12-10', 'Appel', 5), log('2026-12-22', 'Appel', 0.5)])
    expect(d.days).toHaveLength(7)
    expect(d.days[0].state).toBe('none')
    expect(d.top).toEqual([{ name: 'Appel', times: 1, protein: 0.5 }])
  })

  it('8,04 g is not over a budget of 8,0, the same as in the app', () => {
    expect(diary([log('2026-12-20', 'Soep', 8.04)]).over).toBe(0)
    expect(diary([log('2026-12-20', 'Soep', 8.05)]).over).toBe(1)
  })

  it('splits amount from name and says what a portion is', () => {
    const d = diary(
      [log('2026-12-20', 'Friet (150 g)', 4.2), log('2026-12-20', 'Loprofin brood ×2', 0.4), log('2026-12-20', 'Soep ×0,5', 1), log('2026-12-20', 'Koekje', 0.1)],
      { servingOf: (name) => (name === 'Loprofin brood' ? '1 snee (30 g)' : undefined) },
    )
    expect(d.days[2].rows.map((r) => [r.name, r.amount, r.weight])).toEqual([
      ['Friet', '150 g', 150],
      ['Loprofin brood', '2 × 1 snee (30 g)', null],
      ['Soep', '½ portie', null],
      ['Koekje', '1 portie', null],
    ])
  })

  it('orders a day by moment, and leaves out a time that means nothing', () => {
    const d = diary([
      log('2026-12-20', 'Friet', 4, 'dinner'),
      log('2026-12-20', 'Brood', 0.2, 'breakfast', '2026-12-21T09:00:00'),
    ])
    expect(d.days[2].rows.map((r) => [r.meal, r.time])).toEqual([['Ontbijt', null], ['Avondeten', '12:30']])
    expect(d.days[2].meals).toEqual([0.2, 0, 0, 4])
  })

  it('knows drinks only for days they were kept', () => {
    const d = diary([], { dailyLog: { '2026-12-22': { potions: 1 }, '2026-12-23': { potions: 2 }, [TODAY]: { potions: 0 } } })
    expect(d.days.map((x) => x.drinks)).toEqual([null, null, null, null, 1, 2, 0])
    expect(d.drinksAverage).toBe(1.5)
    expect(hasLogs(d)).toBe(false)
  })

  it('writes periods, budgets and file names in plain words', () => {
    expect(periodText('2026-12-11', TODAY)).toBe('11 december t/m 24 december 2026')
    expect(periodText('2025-12-31', '2026-01-02')).toBe('31 december 2025 t/m 2 januari 2026')
    expect(periodText(TODAY, TODAY)).toBe('24 december 2026')
    expect(budgetText({ protein: 7.5, state: 'within' }, 8)).toBe('0,5 g onder budget')
    expect(budgetText({ protein: 9, state: 'over' }, 8)).toBe('1 g boven budget')
    expect(budgetText({ protein: 8.04, state: 'within' }, 8)).toBe('precies op budget')
    expect(fileBase({ hero: ' Zoë / 2', from: TODAY, to: TODAY })).toBe('voedingsdagboek-zoe-2-2026-12-24')
  })
})

describe('text in the PDF', () => {
  it('keeps Dutch letters, and never stumbles over others', () => {
    expect(printable('Crème brûlée ½ × €')).toBe('Crème brûlée ½ × €')
    expect(printable('Pączek 🍎 ≈ 3 − 1\n')).toBe('Paczek ~ 3 - 1')
  })

  it('measures like Helvetica does', () => {
    expect(textWidth('A', 1000)).toBe(667)
    expect(textWidth('A', 1000, true)).toBe(722)
    expect(textWidth('0,5 g', 10)).toBeCloseTo(22.24)
  })

  it('breaks lines within the width, also a word without spaces', () => {
    const lines = wrap(`Tomatensoep ${'x'.repeat(60)} einde`, 10, 90)
    expect(lines.length).toBeGreaterThan(3)
    for (const line of lines) expect(textWidth(line, 10)).toBeLessThanOrEqual(90)
    expect(lines.join('').replaceAll(' ', '')).toBe(`Tomatensoep${'x'.repeat(60)}einde`)
  })
})

describe('the PDF file', () => {
  const year = Array.from({ length: 365 }, (_, i) => addDays(TODAY, -i)).flatMap((date) =>
    ['breakfast', 'lunch', 'snack', 'dinner'].flatMap((meal) => [
      log(date, 'Loprofin brood ×2', 0.4, meal as MealType),
      log(date, `Een (gerecht) met \\ een naam die ${'heel '.repeat(9)}lang is`, 1.1, meal as MealType),
    ]),
  )
  const o = { detail: 'all' as const, note: '', today: TODAY }

  it('points to every object at the right byte', () => {
    const text = ascii(pdfFile(reportPages(diary(year), o), { title: 'Proef (1)', made: new Date(2026, 11, 24) }))
    const start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(text)![1])
    expect(text.slice(start, start + 4)).toBe('xref')
    const offsets = [...text.slice(start).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]))
    expect(offsets.length).toBeGreaterThan(8)
    offsets.forEach((at, i) => expect(text.startsWith(`${i + 1} 0 obj\n`, at)).toBe(true))
    for (const [, length, body] of text.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/g)) expect(body.length).toBe(Number(length))
    expect(text).toContain('Proef \\0501\\051')
  })

  it('nothing falls off the paper, however long the names and the period', () => {
    for (const detail of ['all', 'totals'] as const) {
      const pages = reportPages(diary(year, { from: addDays(TODAY, -364) }), { ...o, detail, note: 'Lang verhaal. '.repeat(120) })
      expect(pages.length).toBeGreaterThan(5)
      for (const m of pages.flat()) {
        if (m.kind !== 'text') continue
        expect(m.x).toBeGreaterThanOrEqual(30)
        expect(m.x + textWidth(m.text, m.size, m.bold)).toBeLessThanOrEqual(A4.width - 40)
        expect(m.y).toBeLessThanOrEqual(A4.height - 25)
      }
    }
  })

  it('has every product in it once, with the totals of the day', () => {
    const d = diary([log('2026-12-20', 'Friet (150 g)', 4.2, 'dinner'), log('2026-12-20', 'Banaan', 1.3, 'snack')])
    const [first, ...rest] = words(reportPages(d, o))
    expect(first).toContain('Voedingsdagboek Max')
    expect(first).toContain('5,5 g')
    const body = rest.flat()
    expect(body.filter((w) => w === 'Friet')).toHaveLength(1)
    expect(body).toEqual(expect.arrayContaining(['Zondag 20 dec 2026', '5,50 g', '275 mg', '150 g', '4,20 g', '210 mg', '21 dec t/m 23 dec: niets gelogd']))
  })

  it('a day without anything is said, not hidden', () => {
    const body = words(reportPages(diary([log('2026-12-20', 'Friet', 4), log('2026-12-22', 'Friet', 4)]), o)).flat()
    expect(body).toContain('Maandag 21 dec: niets gelogd')
    expect(words(reportPages(diary([log('2026-12-20', 'Friet', 4)]), { ...o, detail: 'totals' })).flat().filter((w) => w === 'niet gelogd')).toHaveLength(3)
  })

  it('a long period becomes weeks in the chart', () => {
    expect(bars(diary(year)).per).toBe('dag')
    const long = bars(diary(year, { from: addDays(TODAY, -89) }))
    expect(long.per).toBe('week')
    expect(long.list).toHaveLength(14)
    expect(long.list[3].value).toBeCloseTo(6)
  })
})

describe('Excel and CSV', () => {
  it('counts days like Excel', () => {
    expect(excelDate('1900-03-01')).toBe(61)
    expect(excelDate('2026-12-24')).toBe(46380)
  })

  it('is a zip with real numbers and dates, and escapes what a parent types', () => {
    const d = diary([log('2026-12-20', 'Kaas & <uitjes> "extra" (30 g)', 0.04)])
    const file = ascii(xlsxFile(diarySheets(d, 'Let op & <b>', TODAY), new Date(2026, 11, 24)))
    expect(file.slice(0, 4)).toBe('PK\u0003\u0004')
    expect(file).toContain('Kaas &amp; &lt;uitjes&gt; &quot;extra&quot;')
    expect(file).not.toContain('<uitjes>')
    expect(file).toContain(`<v>${excelDate('2026-12-20')}</v>`)
    expect(file).toContain('<v>0.04</v>')
    expect(file.match(/worksheets\/sheet\d\.xml/g)!.length).toBeGreaterThanOrEqual(9)
  })

  it('every row is as wide as its header', () => {
    for (const drinkTarget of [0, 2]) {
      const [, days, all] = diarySheets(diary([log('2026-12-20', 'Friet', 4)], { drinkTarget }), '', TODAY)
      for (const sheet of [days, all]) {
        expect(sheet.widths).toHaveLength(sheet.head!.length)
        for (const row of sheet.rows) expect(row).toHaveLength(sheet.head!.length)
      }
    }
  })

  it('CSV reads well in Dutch Excel, and a name can not act as a formula', () => {
    const d = diary([log('2026-12-20', 'Soep; "pittig" (200 g)', 1.25), log('2026-12-20', '=1+1', 0.1)])
    expect(diaryCsv(d).split('\r\n')).toEqual([
      'datum;tijd;eetmoment;product;hoeveelheid;eiwit_gram;phe_mg;gelogd_door',
      '2026-12-20;12:30;Middag;"Soep; ""pittig""";200 g;1,25;63;Max',
      "2026-12-20;12:30;Middag;'=1+1;1 portie;0,1;5;Max",
    ])
  })
})
