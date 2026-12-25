/**
 * Renders the Bliksemvlucht comic pictures from the game's own 3D models.
 * Needs a running dev server: `npm run dev`, then
 *   node scripts/render-flight-art.mjs [out-dir] [names...]
 * Without arguments everything goes to public/assets/flight/.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

const [out = 'public/assets/flight', ...only] = process.argv.slice(2)
const PAGE = [640, 480]
const KEYS = { 'key-wide': [960, 540] }
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ executablePath: ['/opt/pw-browsers/chromium', process.env.CHROMIUM_PATH ?? ''].find((p) => existsSync(p)), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 960, height: 720 } })
page.on('pageerror', (e) => console.error('page error:', e.message))
await page.goto(process.env.BASE_URL ?? 'http://localhost:5173/')
await page.evaluate(async () => {
  const { artStudio } = await import('/src/flight/art/pages.ts')
  window.__studio = await artStudio(960, 720)
})
const count = await page.evaluate(() => window.__studio.count)
const jobs = [
  ...Object.entries(KEYS).map(([name, size]) => ({ name, size, key: true })),
  ...Array.from({ length: count }, (_, i) => ({ name: `page-${String(i + 1).padStart(2, '0')}`, size: PAGE, index: i })),
].filter((j) => !only.length || only.includes(j.name))
for (const j of jobs) {
  const url = await page.evaluate(
    ({ j }) => (j.key ? window.__studio.key(j.name, ...j.size, 0.82) : window.__studio.page(j.index, ...j.size, 0.78)),
    { j },
  )
  const data = Buffer.from(url.split(',')[1], 'base64')
  writeFileSync(join(out, `${j.name}.webp`), data)
  console.log(j.name, `${Math.round(data.length / 1024)} KB`)
}
await browser.close()
