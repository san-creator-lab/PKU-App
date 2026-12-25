// Verifies the Hero Scanner end-to-end with the keyless Tesseract provider:
// happy path (synthetic Dutch nutrition label → detected value → plate → log)
// and the low-confidence fallback (noise image → fill it in), our own barcode
// reader from a photo and live from a (fake) camera, and the memory of packs
// that were scanned before (corrections included, also without internet).
// Usage: node scripts/verify-scanner.mjs [baseUrl]
import fs from 'node:fs'
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:5173'
const results = []
const ok = (name, pass, extra = '') => {
  results.push(pass)
  console.log(`${pass ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
}

const LABEL_HTML = `<!doctype html><html><body style="margin:0;background:#fff">
<div style="font-family: Arial, sans-serif; color:#111; padding:28px; width:560px">
  <h2 style="margin:0 0 10px">Voedingswaarde</h2>
  <table style="border-collapse:collapse; font-size:26px; width:100%">
    <tr style="border-bottom:2px solid #111">
      <th style="text-align:left; padding:8px 4px">Per</th>
      <th style="text-align:right; padding:8px 4px">100 g</th>
      <th style="text-align:right; padding:8px 4px">per portie (30 g)</th>
    </tr>
    <tr><td style="padding:8px 4px">Energie</td><td style="text-align:right">1046 kJ</td><td style="text-align:right">314 kJ</td></tr>
    <tr><td style="padding:8px 4px">Vetten</td><td style="text-align:right">1,2 g</td><td style="text-align:right">0,4 g</td></tr>
    <tr><td style="padding:8px 4px">Koolhydraten</td><td style="text-align:right">82 g</td><td style="text-align:right">24,6 g</td></tr>
    <tr style="background:#eee"><td style="padding:8px 4px"><b>Eiwitten</b></td><td style="text-align:right"><b>7,0 g</b></td><td style="text-align:right"><b>2,1 g</b></td></tr>
    <tr><td style="padding:8px 4px">Zout</td><td style="text-align:right">0,10 g</td><td style="text-align:right">0,03 g</td></tr>
  </table>
</div></body></html>`

const candidateBrowsers = [
  '/opt/pw-browsers/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]
const executablePath = candidateBrowsers.find((p) => fs.existsSync(p))
const browser = await chromium.launch(executablePath ? { executablePath } : {})
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })

/** Dismiss any queued badge-unlock modals. */
async function dismissModals(page) {
  for (let i = 0; i < 5; i++) {
    const btn = page.getByRole('button', { name: /pak je buit|in mijn boek|door!/i })
    if (await btn.isVisible().catch(() => false)) {
      await btn.click()
      await page.waitForTimeout(400)
    } else break
  }
}

// --- generate test images ----------------------------------------------------
const gen = await ctx.newPage()
await gen.setContent(LABEL_HTML)
const labelPng = await gen.locator('div').first().screenshot()
await gen.setContent(
  '<body style="margin:0"><canvas id="c" width="600" height="400"></canvas><script>const x=document.getElementById("c").getContext("2d");x.fillStyle="#888";x.fillRect(0,0,600,400);for(let i=0;i<4000;i++){x.fillStyle=`rgb(${Math.random()*255},${Math.random()*255},${Math.random()*255})`;x.fillRect(Math.random()*600,Math.random()*400,3,3)}</script></body>',
)
const noisePng = await gen.locator('canvas').screenshot()

/** Black and white modules of an EAN-13, quiet zones included. */
function eanModules(code) {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
  const R = L.map((c) => [...c].map((b) => (b === '1' ? '0' : '1')).join(''))
  const G = R.map((c) => [...c].reverse().join(''))
  const parity = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][code[0]]
  const left = [...code.slice(1, 7)].map((d, i) => (parity[i] === 'L' ? L : G)[d]).join('')
  const right = [...code.slice(7)].map((d) => R[d]).join('')
  return `${'0'.repeat(12)}101${left}01010${right}101${'0'.repeat(12)}`
}
const EAN = '8715700407760'
const bars = [...eanModules(EAN)]
  .map((b) => `<i style="display:block;width:5px;height:220px;background:${b === '1' ? '#1a1a1a' : '#f4f1ea'}"></i>`)
  .join('')
await gen.setContent(`<body style="margin:0"><div id="b" style="display:flex;padding:60px 40px;background:#f4f1ea;width:max-content;transform:rotate(1.5deg)">${bars}</div></body>`)
const barcodePng = await gen.locator('#b').screenshot()
await gen.close()

/** One uncompressed Y4M frame with the barcode: Chromium plays it as camera. */
function barcodeVideo(file) {
  const [w, h, px] = [1280, 720, 8]
  const modules = eanModules(EAN)
  const from = Math.floor((w - modules.length * px) / 2)
  const luma = Buffer.alloc(w * h, 200)
  for (let y = 200; y < 520; y++) {
    for (let m = 0; m < modules.length; m++) {
      if (modules[m] === '1') luma.fill(35, y * w + from + m * px, y * w + from + (m + 1) * px)
    }
  }
  const chroma = Buffer.alloc((w * h) / 2, 128)
  const frame = Buffer.concat([Buffer.from('FRAME\n'), luma, chroma])
  fs.writeFileSync(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${w} H${h} F10:1 Ip A1:1 C420\n`), ...Array(5).fill(frame)]))
}

// --- sign up a fresh family ---------------------------------------------------
const page = await ctx.newPage()
page.setDefaultTimeout(12000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(base, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: /start missie/i }).click()
await page.getByRole('button', { name: /nieuw team starten/i }).click()
await page.locator('#su-name').fill('ScanTester')
await page.locator('#su-email').fill(`scan${Date.now()}@test.nl`)
await page.locator('#su-pass').fill('scangeheim1')
await page.getByRole('button', { name: /account maken/i }).click()
await page.waitForSelector('text=/teamcode/i', { timeout: 15000 })
await page.getByRole('button', { name: /naar jullie basis/i }).click()
await page.waitForSelector('text=/brandstof vandaag/i')

const openScanner = async () => {
  await page.goto(`${base}/#/add`)
  await page.getByRole('button', { name: 'Scan', exact: true }).click()
  await page.waitForSelector('text=/heldenscanner/i', { timeout: 10000 })
}
const plate = () => page.evaluate(() => JSON.parse(localStorage.getItem('hero-fuel-plate') ?? '{"items":[]}').items)
const today = () =>
  page.evaluate(() => {
    const d = new Date()
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return window.__appStore.getState().entries.filter((e) => e.date === iso)
  })

// --- happy path ---------------------------------------------------------------
await openScanner()
await page.screenshot({ path: 'test-results/20-scanner-hud.png' })
await page.setInputFiles('input[type=file]', { name: 'label.png', mimeType: 'image/png', buffer: labelPng })
await page.waitForSelector('text=/gelezen!/i', { timeout: 90000 })
ok('OCR detected the label', true)
const value = await page.locator('#sc-grams').inputValue()
ok('value per 100 g is shown to check (7,0)', value === '7', `got "${value}"`)
ok('serving size shown (30 g)', await page.getByText(/30 g/).first().isVisible().catch(() => false))
await page.getByLabel('Wat is het?').fill('Crackers')
await page.screenshot({ path: 'test-results/21-scanner-confirm.png', fullPage: true })
await page.getByRole('button', { name: 'Op mijn bord' }).click()
await page.waitForURL(/#\/add$/, { timeout: 15000 })
await page.waitForFunction(() => JSON.parse(localStorage.getItem('hero-fuel-plate') ?? '{"items":[]}').items[0]?.photo, null, { timeout: 5000 }).catch(() => null)
const [crackers] = await plate()
ok('scan is on the plate, not logged yet', crackers?.name === 'Crackers' && crackers.perServing === 2.1 && (await today()).length === 0, JSON.stringify(crackers?.perServing))
ok('picture of the label follows on its own', Boolean(crackers?.photo))

// --- low-confidence fallback, on the same plate ---------------------------------
await openScanner()
await page.setInputFiles('input[type=file]', { name: 'noise.png', mimeType: 'image/png', buffer: noisePng })
await page.waitForSelector('text=/scanner heeft hulp nodig/i', { timeout: 90000 })
ok('low-confidence → fill it in yourself', true)
await page.screenshot({ path: 'test-results/23-scanner-fallback.png', fullPage: true })
await page.locator('#m-name').fill('Snoepje')
await page.locator('#m-per100').fill('1,5')
await page.locator('#m-weight').fill('20')
await page.getByRole('button', { name: 'Op mijn bord' }).click()
await page.waitForURL(/#\/add$/, { timeout: 15000 })
ok('both products on one plate', (await plate()).length === 2)
await page.getByRole('button', { name: 'Loggen!', exact: true }).click()
await page.waitForURL(/#\/$/, { timeout: 15000 })
await dismissModals(page)
const rows = await today()
ok(
  'plate with both scans is in the diary',
  rows.length === 2 && rows.some((e) => e.food_name === 'Crackers' && e.source === 'scan') && rows.some((e) => e.food_name === 'Snoepje (20 g)' && Number(e.protein_grams) === 0.3),
  rows.map((e) => `${e.food_name} ${e.protein_grams}`).join(', '),
)

// --- barcode from a photo, with our own reader (no BarcodeDetector here) ------
await openScanner()
ok(
  'browser has no BarcodeDetector, like Safari',
  await page.evaluate(() => typeof window.BarcodeDetector === 'undefined'),
)
await page.setInputFiles('input[type=file]', { name: 'barcode.png', mimeType: 'image/png', buffer: barcodePng })
const heading = await page.waitForSelector('h2:has-text("ketchup")', { timeout: 20000 }).catch(() => null)
ok('barcode photo is read', Boolean(heading), (await heading?.innerText()) ?? 'nothing found')
await page.screenshot({ path: 'test-results/24-barcode-photo.png', fullPage: true })

// --- a corrected value is known the next time ---------------------------------
await page.getByRole('button', { name: /klopt niet/i }).click()
await page.locator('#sc-grams').fill('2')
await page.getByRole('button', { name: 'Op mijn bord' }).click()
await page.waitForURL(/#\/add$/, { timeout: 15000 })
ok('corrected value moves the portion along', (await plate())[0]?.perServing === 0.3, JSON.stringify((await plate())[0]?.perServing))
await openScanner()
ok('last scans are one tap away', await page.getByText('Laatst gescand').isVisible())
await ctx.setOffline(true)
await page.getByLabel('Streepjescode invoeren').fill(EAN)
await page.getByRole('button', { name: 'Zoek' }).click()
await page.waitForSelector('text=/die ken ik nog/i', { timeout: 3000 }).catch(() => null)
ok('known pack without internet, with the corrected value', await page.getByRole('button', { name: /2,0 brandstof per 100 g/i }).isVisible())
await page.getByRole('button', { name: 'Opnieuw scannen' }).click()
await page.getByLabel('Streepjescode invoeren').fill('8710400000006')
await page.getByRole('button', { name: 'Zoek' }).click()
await page.waitForSelector('text=/ik kan nu niet zoeken/i', { timeout: 9000 }).catch(() => null)
ok('unknown pack without internet says so', await page.getByText('Ik kan nu niet zoeken').isVisible())
await ctx.setOffline(false)

// --- barcode live from the camera ---------------------------------------------
const video = 'test-results/barcode.y4m'
barcodeVideo(video)
const camBrowser = await chromium.launch({
  ...(executablePath ? { executablePath } : {}),
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`],
})
const cam = await (await camBrowser.newContext({ viewport: { width: 1194, height: 834 }, permissions: ['camera'] })).newPage()
cam.on('pageerror', (e) => errors.push(e.message))
await cam.goto(base)
await cam.waitForFunction(() => window.__appStore)
await cam.evaluate(() => window.__appStore.getState().startDemoMode('hero'))
await cam.waitForTimeout(500)
await cam.goto(`${base}/#/scan`)
const liveFound = await cam.waitForSelector('h2:has-text("ketchup")', { timeout: 15000 }).catch(() => null)
ok('barcode is read live from the camera', Boolean(liveFound))
await cam.screenshot({ path: 'test-results/25-barcode-live.png' })
await camBrowser.close()
fs.rmSync(video, { force: true })

ok('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '))
await browser.close()
const failed = results.filter((r) => !r).length
console.log(`\n${results.length - failed}/${results.length} scanner checks passed`)
process.exit(failed ? 1 : 0)
