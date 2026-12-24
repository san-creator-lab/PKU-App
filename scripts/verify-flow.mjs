// End-to-end verification of the core flows at a 390px viewport.
// Drives: onboarding → create family → manual log → library log →
// second tab join-by-code → realtime cross-tab sync timing.
// Usage: node scripts/verify-flow.mjs [baseUrl] [shotDir]
import fs from 'node:fs'
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:5173'
const shotDir = process.argv[3] ?? 'test-results'
const results = []

function ok(name, pass, extra = '') {
  results.push({ name, pass, extra })
  console.log(`${pass ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
}

const candidateBrowsers = [
  '/opt/pw-browsers/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]
const executablePath = candidateBrowsers.find((p) => fs.existsSync(p))
const browser = await chromium.launch(executablePath ? { executablePath } : {})
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  locale: 'nl-NL',
})
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

async function dismissCelebrations(p) {
  let sawBadge = false
  await p.waitForTimeout(450)
  for (let i = 0; i < 12; i++) {
    // New cards are part of the celebration screen, or come in their own dialog.
    if (await p.locator('[role="dialog"]').getByText(/nieuwe kaart/i).first().isVisible().catch(() => false)) {
      sawBadge = true
    }
    const rewardBtn = p.getByRole('button', { name: /ka-boem|pak je buit/i })
    if (await rewardBtn.isVisible().catch(() => false)) {
      await rewardBtn.click({ force: true })
      await p.waitForTimeout(450)
      continue
    }
    const badgeBtn = p.getByRole('button', { name: /in mijn boek/i })
    if (await badgeBtn.isVisible().catch(() => false)) {
      sawBadge = true
      await badgeBtn.click({ force: true })
      await p.waitForTimeout(450)
      continue
    }
    const levelUp = p.getByText(/level up!/i)
    if (await levelUp.isVisible().catch(() => false)) {
      await p.waitForTimeout(2000)
      continue
    }
    const dialogCount = await p.locator('[role="dialog"]').count()
    if (dialogCount === 0) break
    await p.waitForTimeout(400)
  }
  return sawBadge
}

async function openDiaryDrawer(p) {
  const toggle = p.getByRole('button', { name: /missies & dagboek/i })
  await toggle.waitFor({ timeout: 10000 })
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click()
    await p.waitForTimeout(300)
  }
}

// ---- onboarding: splash → new team ----------------------------------------
await page.goto(base, { waitUntil: 'networkidle' })
await page.screenshot({ path: `${shotDir}/01-splash.png` })
ok('splash renders', await page.getByText('Hero Fuel').first().isVisible())

await page.getByRole('button', { name: /start missie/i }).click()
await page.getByRole('button', { name: /nieuw team starten/i }).click()
await page.locator('#su-name').fill('Sanne')
await page.locator('#su-email').fill(`sanne${Date.now()}@test.nl`)
await page.locator('#su-pass').fill('supergeheim1')
await page.screenshot({ path: `${shotDir}/02-signup.png` })
await page.getByRole('button', { name: /account maken/i }).click()

await page.waitForSelector('text=/teamcode/i', { timeout: 15000 })
const codeText = await page
  .locator('div', { hasText: /^\d{6}$/ })
  .last()
  .textContent()
const familyCode = (codeText ?? '').trim()
ok('family code shown after signup', /^\d{6}$/.test(familyCode), familyCode)
await page.screenshot({ path: `${shotDir}/03-family-code.png` })

await page.getByRole('button', { name: /naar jullie basis/i }).click()
await page.waitForSelector('text=/brandstof vandaag/i', { timeout: 15000 })
ok('hero dashboard reached', true)
await page.screenshot({ path: `${shotDir}/04-dashboard-charging.png` })

// ---- manual log -------------------------------------------------------------
await page.getByRole('button', { name: /^loggen$/i }).click()
await page.getByRole('button', { name: /zelf (invullen|wegen)/i }).first().click()
await page.getByRole('tab', { name: /direct brandstof/i }).click()
await page.locator('#m-grams').fill('2,1')
await page.locator('#m-name').fill('Rijstwafel met jam')
await page.screenshot({ path: `${shotDir}/05-manual-entry.png` })
await page.getByRole('button', { name: /op mijn bord/i }).click()
await page.getByRole('dialog').waitFor({ state: 'hidden' })
await page.getByRole('button', { name: /loggen!/i }).click()
await page.waitForSelector('text=/brandstof vandaag/i', { timeout: 10000 })
const sawBadge = await dismissCelebrations(page)
ok('first-mission badge modal shown', sawBadge)

await openDiaryDrawer(page)
await page.waitForSelector('text=Rijstwafel met jam', { timeout: 10000 })
ok('manual entry appears on dashboard', true)
const meterValue = await page.locator('text=2,1').first().isVisible()
ok('power meter shows 2,1', meterValue)

// ---- library log ------------------------------------------------------------
await page.goto(`${base}/#/library`, { waitUntil: 'networkidle' })
await page.waitForSelector('text=/heldenhandboek/i')
await page.getByLabel(/zoek eten/i).fill('appel')
await page.screenshot({ path: `${shotDir}/07-library-search.png` })
await page.getByRole('button', { name: /^Appel op je bord/ }).first().click()
await page.getByRole('button', { name: /^bekijk je bord: 1 ding/i }).waitFor()
await page.screenshot({ path: `${shotDir}/08-library-plate.png` })
await page.getByRole('button', { name: /loggen!/i }).click()
await page.waitForSelector('text=/brandstof vandaag/i', { timeout: 10000 })
await dismissCelebrations(page)
ok('library entry logged, back on dashboard', true)
await page.screenshot({ path: `${shotDir}/09-dashboard-2-entries.png` })

// ---- second device: hero joins via family code ------------------------------
const heroPage = await ctx.newPage()
heroPage.on('pageerror', (e) => errors.push(`hero: ${e.message}`))
await heroPage.goto(base, { waitUntil: 'networkidle' })
await heroPage.evaluate(() => localStorage.removeItem('hero-fuel-local-session'))
await heroPage.reload({ waitUntil: 'networkidle' })
await heroPage.getByRole('button', { name: /start missie/i }).click()
await heroPage.getByRole('button', { name: /join met teamcode/i }).click()
await heroPage.getByRole('radio', { name: /held/i }).click()
await heroPage.locator('#j-code').fill(familyCode)
await heroPage.locator('#j-name').fill('Max')
await heroPage.locator('#j-email').fill(`max${Date.now()}@test.nl`)
await heroPage.locator('#j-pass').fill('maxgeheim1')
await heroPage.screenshot({ path: `${shotDir}/10-join-form.png` })
await heroPage.getByRole('button', { name: /join!/i }).click()
await heroPage.waitForSelector('text=/brandstof vandaag/i', { timeout: 15000 })
await dismissCelebrations(heroPage)
ok('hero joined family via 6-digit code', true)
await openDiaryDrawer(heroPage)
const heroSeesEntries = await heroPage.getByText('Rijstwafel met jam').isVisible()
ok('hero sees family entries after join', heroSeesEntries)
await heroPage.screenshot({ path: `${shotDir}/11-hero-dashboard-joined.png` })

// ---- realtime: second session updates live without reload -------------------
await page.reload({ waitUntil: 'networkidle' })
await dismissCelebrations(page)
await page.getByRole('button', { name: /^loggen$/i }).click()
await page.getByRole('button', { name: /zelf (invullen|wegen)/i }).first().click()
await page.getByRole('tab', { name: /direct brandstof/i }).click()
await page.locator('#m-grams').fill('1,0')
await page.locator('#m-name').fill('Realtime banaan')
await page.getByRole('button', { name: /op mijn bord/i }).click()
await page.getByRole('dialog').waitFor({ state: 'hidden' })
// A browser slows down animation frames in a tab that is not in front, and the
// click waits for those. Measure the sync, not the throttling.
await page.bringToFront()
const before = Date.now()
await page.getByRole('button', { name: /loggen!/i }).click()
await heroPage.waitForSelector('text=Realtime banaan', { timeout: 5000 })
const elapsed = Date.now() - before
ok('realtime: entry live in second session', elapsed < 1500, `${elapsed}ms after submit`)
await heroPage.screenshot({ path: `${shotDir}/12-realtime-synced.png` })

// ---- console errors ----------------------------------------------------------
ok('zero page errors', errors.length === 0, errors.join('; '))

await browser.close()
const passed = results.filter((r) => r.pass).length
console.log(`\n${passed}/${results.length} flow checks passed`)
process.exit(passed === results.length ? 0 : 1)
