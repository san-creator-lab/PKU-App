/**
 * A small PDF writer: text in the two fonts every reader has (Helvetica and
 * Helvetica Bold), boxes, lines and shapes. That is all a report needs, it
 * works offline and saves the app a library of a few hundred kilobytes.
 *
 * Pages are plain lists of marks in points from the top left, so the very same
 * page can be shown on screen (`PagePreview`).
 */

export const A4 = { width: 595.28, height: 841.89 } as const

export type Mark =
  | { kind: 'text'; x: number; y: number; size: number; bold: boolean; color: string; text: string }
  | { kind: 'box'; x: number; y: number; w: number; h: number; color: string; line?: string }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; width: number; dash?: boolean }
  | { kind: 'shape'; points: ReadonlyArray<readonly [number, number]>; color: string; line?: string }

export type Page = Mark[]

// -- text --------------------------------------------------------------------

/** Advance widths of character codes 32 to 255 in WinAnsi, per 1000 units. */
const WIDTHS = {
  regular:
    '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584 0 556 0 222 556 333 1000 556 556 333 1000 667 333 1000 0 611 0 0 222 222 333 333 350 556 1000 333 1000 500 333 944 0 500 667 278 333 556 556 556 556 260 556 333 737 370 556 584 333 737 552 400 549 333 333 333 576 537 333 333 333 365 556 834 834 834 611 667 667 667 667 667 667 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 500 556 556 556 556 278 278 278 278 556 556 556 556 556 556 556 549 611 556 556 556 556 500 556 500'.split(' ').map(Number),
  bold:
    '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584 0 556 0 278 556 500 1000 556 556 333 1000 667 333 1000 0 611 0 0 278 278 500 500 350 556 1000 333 1000 556 333 944 0 500 667 278 333 556 556 556 556 280 556 333 737 370 556 584 333 737 552 400 549 333 333 333 576 556 333 333 333 365 556 834 834 834 611 722 722 722 722 722 722 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 556 556 556 556 556 278 278 278 278 611 611 611 611 611 611 611 549 611 611 611 611 611 556 611 556'.split(' ').map(Number),
}

/** Characters outside Latin-1 that WinAnsi does have. */
const EXTRA: Record<string, number> = {
  '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‰': 0x89, 'Š': 0x8a, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92,
  '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99, 'š': 0x9a, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f,
}
const SAME: Record<string, string> = { '−': '-', '≈': '~', 'ł': 'l', 'Ł': 'L', 'ı': 'i', 'đ': 'd', '⅓': '1/3', '⅔': '2/3', '→': '-' }

const codeOf = (ch: string): number | null => {
  const c = ch.codePointAt(0)!
  if ((c >= 32 && c < 127) || (c >= 0xa0 && c <= 0xff)) return c
  return EXTRA[ch] ?? null
}

/** The text as the font can write it: other letters lose their accent, pictures are left out. */
export function printable(text: string): string {
  let out = ''
  for (const ch of text.replace(/\s+/g, ' ')) {
    if (codeOf(ch) !== null) out += ch
    else for (const part of SAME[ch] ?? ch.normalize('NFKD')) if (codeOf(part) !== null) out += part
  }
  return out.replace(/ {2,}/g, ' ').trim()
}

export function textWidth(text: string, size: number, bold = false): number {
  const widths = bold ? WIDTHS.bold : WIDTHS.regular
  let sum = 0
  for (const ch of text) sum += widths[(codeOf(ch) ?? 32) - 32]
  return (sum * size) / 1000
}

/** Breaks text over lines; a word that is too long on its own is cut. */
export function wrap(text: string, size: number, width: number, bold = false): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of printable(text).split(' ')) {
    let rest = word
    const next = line ? `${line} ${rest}` : rest
    if (textWidth(next, size, bold) <= width) {
      line = next
      continue
    }
    if (line) lines.push(line)
    while (textWidth(rest, size, bold) > width && rest.length > 1) {
      let n = rest.length - 1
      while (n > 1 && textWidth(rest.slice(0, n), size, bold) > width) n--
      lines.push(rest.slice(0, n))
      rest = rest.slice(n)
    }
    line = rest
  }
  if (line || lines.length === 0) lines.push(line)
  return lines
}

// -- file --------------------------------------------------------------------

const num = (v: number): string => String(Math.round(v * 100) / 100)
const rgb = (hex: string): string =>
  [1, 3, 5].map((i) => num(parseInt(hex.slice(i, i + 2), 16) / 255)).join(' ')

/** A PDF string: brackets and everything outside ASCII as octal codes. */
function literal(text: string): string {
  let out = ''
  for (const ch of printable(text)) {
    const c = codeOf(ch)!
    out += c < 127 && ch !== '(' && ch !== ')' && ch !== '\\' ? ch : `\\${c.toString(8).padStart(3, '0')}`
  }
  return `(${out})`
}

function content(page: Page): string {
  const y = (v: number): string => num(A4.height - v)
  return page
    .map((m) => {
      if (m.kind === 'text') {
        return `BT /F${m.bold ? 2 : 1} ${num(m.size)} Tf ${rgb(m.color)} rg ${num(m.x)} ${y(m.y)} Td ${literal(m.text)} Tj ET`
      }
      if (m.kind === 'box') {
        const shape = `${num(m.x)} ${y(m.y + m.h)} ${num(m.w)} ${num(m.h)} re`
        return `${rgb(m.color)} rg ${m.line ? `${rgb(m.line)} RG 1 w ` : ''}${shape} ${m.line ? 'B' : 'f'}`
      }
      if (m.kind === 'line') {
        return `${m.dash ? '[4 3] 0 d ' : ''}${rgb(m.color)} RG ${num(m.width)} w ${num(m.x1)} ${y(m.y1)} m ${num(m.x2)} ${y(m.y2)} l S${m.dash ? ' [] 0 d' : ''}`
      }
      const path = m.points.map(([px, py], i) => `${num(px)} ${y(py)} ${i ? 'l' : 'm'}`).join(' ')
      return `${rgb(m.color)} rg ${m.line ? `${rgb(m.line)} RG 1.2 w 1 j ` : ''}${path} h ${m.line ? 'B' : 'f'}`
    })
    .join('\n')
}

/** The whole file. Everything in it is ASCII, so a byte is a character. */
export function pdfFile(pages: readonly Page[], info: { title: string; made: Date }): Uint8Array {
  const two = (v: number): string => String(v).padStart(2, '0')
  const d = info.made
  const stamp = `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`
  const font = (name: string): string =>
    `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`
  const kids = pages.map((_, i) => `${6 + i * 2} 0 R`).join(' ')
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /Lang (nl-NL) /ViewerPreferences << /DisplayDocTitle true >> >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${kids}] >>`,
    font('Helvetica'),
    font('Helvetica-Bold'),
    `<< /Title ${literal(info.title)} /Producer (Hero Fuel) /CreationDate (D:${stamp}) >>`,
  ]
  pages.forEach((page, i) => {
    const stream = content(page)
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.width} ${A4.height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${7 + i * 2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    )
  })
  let file = '%PDF-1.4\n'
  const at: number[] = []
  objects.forEach((body, i) => {
    at.push(file.length)
    file += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const start = file.length
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  file += at.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${start}\n%%EOF\n`
  const bytes = new Uint8Array(file.length)
  for (let i = 0; i < file.length; i++) bytes[i] = file.charCodeAt(i)
  return bytes
}
