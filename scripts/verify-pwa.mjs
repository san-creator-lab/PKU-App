// Verifies the PWA against the production build (vite preview):
// manifest completeness, service worker control, offline app-shell serving,
// and offline-created entries surviving reload + reconnect.
// Usage: node scripts/verify-pwa.mjs [baseUrl]
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:4173'
const results = []
const ok = (name, pass, extra = '') => {
  results.push(pass)
  console.log(`${pass ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
}

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
const page = await ctx.newPage()

async function dismissCelebrations(p) {
  const btn = p.getByRole('button', { name: /pak je buit|in mijn boek|door!/i }).first()
  while (await btn.waitFor({ state: 'visible', timeout: 1200 }).then(() => true, () => false)) {
    await p.waitForTimeout(500) // the reward ignores taps in its first moments
    await btn.click({ timeout: 3000 }).catch(() => {})
  }
}

/** The diary of today sits behind a button on the phone. */
async function openDiary(p) {
  const btn = p.getByRole('button', { name: /missies & dagboek/i })
  await btn.waitFor({ timeout: 15000 })
  if ((await btn.getAttribute('aria-expanded')) !== 'true') await btn.click()
}

// --- manifest -----------------------------------------------------------------
await page.goto(base, { waitUntil: 'networkidle' })
const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
ok('manifest linked', Boolean(manifestHref), manifestHref ?? '')
const manifest = await page.evaluate(async (href) => {
  const res = await fetch(href)
  return res.json()
}, manifestHref)
ok(
  'manifest complete (name/icons/display/theme)',
  manifest.name === 'Hero Fuel' &&
    manifest.display === 'standalone' &&
    manifest.theme_color === '#FFF8DC' &&
    manifest.icons?.length >= 3 &&
    manifest.icons.some((i) => i.purpose === 'maskable'),
  `${manifest.icons?.length} icons`,
)
const iconOk = await page.evaluate(async () => {
  const res = await fetch('/pwa-512x512.png')
  return res.ok && (res.headers.get('content-type') ?? '').includes('image')
})
ok('icon assets served', iconOk)

// --- service worker ------------------------------------------------------------
const swState = await page.evaluate(async () => {
  const { active } = await navigator.serviceWorker.ready
  // `ready` may resolve while the worker is still activating
  for (let i = 0; i < 50 && active?.state === 'activating'; i++) {
    await new Promise((done) => setTimeout(done, 100))
  }
  return active?.state ?? 'none'
})
ok('service worker active', swState === 'activated', swState)

// --- sign up (online) -----------------------------------------------------------
await page.getByRole('button', { name: /start missie/i }).click()
await page.getByRole('button', { name: /nieuw team starten/i }).click()
await page.locator('#su-name').fill('Offline Tester')
await page.locator('#su-email').fill(`pwa${Date.now()}@test.nl`)
await page.locator('#su-pass').fill('pwageheim1')
await page.getByRole('button', { name: /account maken/i }).click()
await page.waitForSelector('text=/teamcode/i', { timeout: 15000 })
await page.getByRole('button', { name: /naar jullie basis/i }).click()
await page.waitForSelector('text=/brandstof vandaag/i')
// ensure SW has the page controlled before going offline
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('text=/brandstof vandaag/i')

// --- offline: app shell + logging ------------------------------------------------
await ctx.setOffline(true)
await page.reload({ waitUntil: 'domcontentloaded' })
const shellOffline = await page
  .waitForSelector('text=/brandstof vandaag/i', { timeout: 15000 })
  .then(() => true)
  .catch(() => false)
ok('app shell loads while offline (SW cache)', shellOffline)
const banner = await page.getByText(/offline — alles wordt bewaard/i).isVisible()
ok('offline banner shown', banner)

await page.evaluate(() => (location.hash = '/add?meal=snack'))
await page.getByRole('searchbox').fill('1 appel en 1 el sojasaus')
const heard = await page
  .getByRole('region', { name: 'Dit heb ik gelezen' })
  .getByText('Sojasaus')
  .waitFor({ timeout: 8000 })
  .then(() => true)
  .catch(() => false)
ok('a sentence is read offline, with the national food table', heard)
await page.getByRole('searchbox').fill('')
await page.getByRole('button', { name: /zelf (invullen|wegen)/i }).first().click()
await page.getByRole('tab', { name: /direct/i }).click()
await page.locator('#m-grams').fill('1,3')
await page.locator('#m-name').fill('Offline snack')
await page.getByRole('dialog').getByRole('button', { name: /op mijn bord/i }).click()
await page.getByRole('button', { name: /^loggen!$/i }).first().click()
await dismissCelebrations(page)
await openDiary(page)
await page.waitForSelector('text=Offline snack', { timeout: 10000 })
ok('entry logged while offline', true)
await page.screenshot({ path: 'test-results/40-offline-logged.png' })

// survive an offline reload
await page.reload({ waitUntil: 'domcontentloaded' })
await openDiary(page)
await page.waitForSelector('text=Offline snack', { timeout: 15000 })
ok('offline entry survives offline reload', true)

// --- reconnect --------------------------------------------------------------------
await ctx.setOffline(false)
await page.reload({ waitUntil: 'networkidle' })
await openDiary(page)
await page.waitForSelector('text=Offline snack', { timeout: 15000 })
const bannerGone = !(await page
  .getByText(/offline — alles wordt bewaard/i)
  .isVisible()
  .catch(() => false))
ok('entry present after reconnect, banner gone', bannerGone)

// cross-tab visibility after reconnect (realtime path still alive)
const page2 = await ctx.newPage()
await page2.goto(base, { waitUntil: 'networkidle' })
await openDiary(page2)
await page2.waitForSelector('text=Offline snack', { timeout: 15000 })
ok('reconnected data visible in second tab', true)

await browser.close()
const failed = results.filter((r) => !r).length
console.log(`\n${results.length - failed}/${results.length} PWA checks passed`)
process.exit(failed ? 1 : 0)
