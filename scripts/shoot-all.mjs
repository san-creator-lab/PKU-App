// Captures every screen at both 390×844 (phone) and 1194×834 (tablet landscape)
// using the built-in demo mode (`startDemoMode`) for realistic populated data.
// Usage: node scripts/shoot-all.mjs [baseUrl] [outBaseDir]
import fs from 'node:fs'
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:5173'
const outBase = process.argv[3] ?? 'test-results'

const candidateBrowsers = [
  '/opt/pw-browsers/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]
const executablePath = candidateBrowsers.find((p) => fs.existsSync(p))
const browser = await chromium.launch(executablePath ? { executablePath } : {})

const ROUNDS = [
  { label: 'phone', width: 390, height: 844, outDir: `${outBase}/screens-phone` },
  { label: 'tablet', width: 1194, height: 834, outDir: `${outBase}/screens-tablet` },
]

async function dismissModals(page) {
  for (let i = 0; i < 6; i++) {
    const closeBtn = page
      .getByRole('button', { name: /start vandaag|pak je buit|in mijn boek/i })
      .first()
    if (await closeBtn.isVisible().catch(() => false)) {
      await closeBtn.click({ force: true })
      await page.waitForTimeout(350)
    } else {
      break
    }
  }
  await page.waitForTimeout(400) // let the last dialog fade out
}

async function captureRound({ label, width, height, outDir }) {
  fs.mkdirSync(outDir, { recursive: true })
  const ctx = await browser.newContext({
    viewport: { width, height },
    locale: 'nl-NL',
  })
  const page = await ctx.newPage()

  const shot = async (name, ms = 700) => {
    await dismissModals(page)
    await page.waitForTimeout(ms)
    await page.screenshot({ path: `${outDir}/${name}.png` })
    console.log(`📸 [${label}] ${name}`)
  }

  // 1. Start / Onboarding screen (before demo login)
  await page.goto(base, { waitUntil: 'networkidle' })
  await shot('01-start', 900)

  // 2. Enter Hero demo mode (seeded entries, badges, potions, streak)
  await page.evaluate(async () => {
    await window.__appStore.getState().startDemoMode('hero')
  })
  await page.goto(`${base}/#/`, { waitUntil: 'networkidle' })
  await shot('02-basis', 900)

  await page.goto(`${base}/#/add?tab=search`, { waitUntil: 'networkidle' })
  await page.getByLabel(/zoek eten/i).fill('brood')
  await shot('03-loggen-zoek', 700)

  await page.goto(`${base}/#/add?tab=manual`, { waitUntil: 'networkidle' })
  await shot('04-loggen-zelf', 600)

  await page.goto(`${base}/#/library`, { waitUntil: 'networkidle' })
  await shot('05-handboek', 700)

  await page.goto(`${base}/#/badges`, { waitUntil: 'networkidle' })
  await shot('06-kaartenboek', 800)

  await page.goto(`${base}/#/avatar`, { waitUntil: 'networkidle' })
  await shot('07-heldenkamer', 800)

  await page.goto(`${base}/#/shop`, { waitUntil: 'networkidle' })
  await shot('08-winkel', 700)

  await page.goto(`${base}/#/strip`, { waitUntil: 'networkidle' })
  await shot('09-bliksemstad', 800)

  await page.goto(`${base}/#/schrift`, { waitUntil: 'networkidle' })
  await shot('10-schrift', 800)

  await page.goto(`${base}/#/scan`, { waitUntil: 'networkidle' })
  await shot('11-scanner', 800)

  // 3. Switch to Sidekick (parent) demo mode for HQ, History, Settings
  await page.evaluate(async () => {
    await window.__appStore.getState().startDemoMode('sidekick')
  })

  await page.goto(`${base}/#/hq`, { waitUntil: 'networkidle' })
  await shot('12-ouders-hq', 1000)

  await page.goto(`${base}/#/hq/history`, { waitUntil: 'networkidle' })
  await shot('13-geschiedenis', 800)

  await page.goto(`${base}/#/settings`, { waitUntil: 'networkidle' })
  await shot('14-instellingen', 700)

  await ctx.close()
}

for (const round of ROUNDS) {
  await captureRound(round)
}

await browser.close()
console.log('done (phone 390x844 + tablet 1194x834)')
