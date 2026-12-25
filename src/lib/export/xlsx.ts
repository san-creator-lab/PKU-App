/**
 * A small Excel writer: a few sheets with real dates and numbers, column
 * widths, a frozen header and a filter. An .xlsx file is a zip with XML in it;
 * nothing is compressed, so no library is needed.
 */

export type Cell = string | number | null | { date: string } | { value: number; decimals: 0 | 2 } | { bold: string }

export interface SheetData {
  name: string
  /** Header row; without one the sheet has no filter and nothing is frozen. */
  head?: string[]
  widths: number[]
  rows: Cell[][]
}

const xml = (text: string): string =>
  text
    // characters XML does not allow at all
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

/** Days since 30 December 1899, the way Excel counts. */
export const excelDate = (iso: string): number =>
  Math.round(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000) + 25_569

const column = (i: number): string => (i < 26 ? String.fromCharCode(65 + i) : column(Math.floor(i / 26) - 1) + column(i % 26))

/** Order of `cellXfs` in `STYLES`. */
const STYLE = { plain: 0, head: 1, date: 2, whole: 3, two: 4, bold: 5 } as const

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="[$-413]ddd\\ d\\ mmm\\ yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE680"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf><xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`

const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'

export function xlsxFile(sheets: readonly SheetData[], made: Date): Uint8Array {
  const strings = new Map<string, number>()
  let used = 0
  const shared = (text: string): number => {
    used++
    if (!strings.has(text)) strings.set(text, strings.size)
    return strings.get(text)!
  }
  const cell = (value: Cell, ref: string, head: boolean): string => {
    if (value === null || value === '') return ''
    if (typeof value === 'number') return `<c r="${ref}"><v>${value}</v></c>`
    if (typeof value === 'string') return `<c r="${ref}" s="${head ? STYLE.head : STYLE.plain}" t="s"><v>${shared(value)}</v></c>`
    if ('date' in value) return `<c r="${ref}" s="${STYLE.date}"><v>${excelDate(value.date)}</v></c>`
    if ('bold' in value) return `<c r="${ref}" s="${STYLE.bold}" t="s"><v>${shared(value.bold)}</v></c>`
    return `<c r="${ref}" s="${value.decimals ? STYLE.two : STYLE.whole}"><v>${value.value}</v></c>`
  }
  const sheetXml = sheets.map((s, n) => {
    const rows = s.head ? [s.head, ...s.rows] : s.rows
    const last = `${column(s.widths.length - 1)}${Math.max(1, rows.length)}`
    const body = rows
      .map((r, y) => `<row r="${y + 1}">${r.map((v, x) => cell(v, `${column(x)}${y + 1}`, Boolean(s.head) && y === 0)).join('')}</row>`)
      .join('')
    const view = s.head
      ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/>'
      : ''
    return (
      `${DECL}<worksheet ${NS}><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${last}"/>` +
      `<sheetViews><sheetView ${n === 0 ? 'tabSelected="1" ' : ''}workbookViewId="0">${view}</sheetView></sheetViews>` +
      `<cols>${s.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` +
      `<sheetData>${body}</sheetData>${s.head ? `<autoFilter ref="A1:${last}"/>` : ''}` +
      '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>'
    )
  })
  const filters = sheets
    .map((s, i) =>
      s.head
        ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(s.name)}'!$A$1:$${column(s.widths.length - 1)}$${s.rows.length + 1}</definedName>`
        : '',
    )
    .join('')
  const files: Array<[string, string]> = [
    [
      '[Content_Types].xml',
      `${DECL}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    ],
    ['_rels/.rels', `${DECL}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    [
      'xl/workbook.xml',
      `${DECL}<workbook ${NS} xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${filters ? `<definedNames>${filters}</definedNames>` : ''}</workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      `${DECL}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId${sheets.length + 2}" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
    ],
    ['xl/styles.xml', STYLES],
    [
      'xl/sharedStrings.xml',
      `${DECL}<sst ${NS} count="${used}" uniqueCount="${strings.size}">${[...strings.keys()].map((s) => `<si><t xml:space="preserve">${xml(s)}</t></si>`).join('')}</sst>`,
    ],
    ...sheetXml.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, s]),
  ]
  return zip(files, made)
}

// -- zip ---------------------------------------------------------------------

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** Files behind each other plus an index, stored as they are. */
function zip(files: ReadonlyArray<[string, string]>, made: Date): Uint8Array {
  const text = new TextEncoder()
  const time = (made.getHours() << 11) | (made.getMinutes() << 5) | (made.getSeconds() >> 1)
  const date = ((made.getFullYear() - 1980) << 9) | ((made.getMonth() + 1) << 5) | made.getDate()
  const parts = files.map(([name, body]) => {
    const data = text.encode(body)
    return { name: text.encode(name), data, crc: crc32(data) }
  })
  const size = parts.reduce((n, p) => n + 76 + p.name.length * 2 + p.data.length, 22)
  const out = new Uint8Array(size)
  const view = new DataView(out.buffer)
  let at = 0
  const u16 = (v: number): void => {
    view.setUint16(at, v, true)
    at += 2
  }
  const u32 = (v: number): void => {
    view.setUint32(at, v, true)
    at += 4
  }
  const bytes = (b: Uint8Array): void => {
    out.set(b, at)
    at += b.length
  }
  /** The fields both the file header and the index share. */
  const fields = (p: (typeof parts)[number]): void => {
    u16(20)
    u16(0)
    u16(0)
    u16(time)
    u16(date)
    u32(p.crc)
    u32(p.data.length)
    u32(p.data.length)
    u16(p.name.length)
    u16(0)
  }
  const starts = parts.map((p) => {
    const start = at
    u32(0x04034b50)
    fields(p)
    bytes(p.name)
    bytes(p.data)
    return start
  })
  const index = at
  parts.forEach((p, i) => {
    u32(0x02014b50)
    u16(20)
    fields(p)
    u16(0)
    u16(0)
    u16(0)
    u32(0)
    u32(starts[i])
    bytes(p.name)
  })
  const length = at - index
  u32(0x06054b50)
  u16(0)
  u16(0)
  u16(parts.length)
  u16(parts.length)
  u32(length)
  u32(index)
  u16(0)
  return out
}
