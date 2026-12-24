// Verifies Sidekick HQ: overview, chart with multi-day data, history,
// settings (limit stepper + CSV export), and the gamification day-close
// (streak evaluation over seeded historical days).
// Usage: node scripts/verify-hq.mjs [baseUrl]
import fs from 'node:fs'
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:5173'
const results = []
const ok = (name, pass, extra = '') => {
  results.push(pass)
  console.log(`${pass ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
}

const candidateBrowsers = [
  '/opt/pw-browsers/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]
const executablePath = candidateBrowsers.find((p) => fs.existsSync(p))
const browser = await chromium.launch(executablePath ? { executablePath } : {})
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
const page = await ctx.newPage()
page.setDefaultTimeout(10000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

/** Closes every waiting dialog, until none has shown up for `quietMs`. */
async function dismissCelebrations(quietMs) {
  const btn = page.getByRole('button', { name: /pak je buit|in mijn boek|door!|start vandaag/i }).first()
  for (let i = 0; i < 8; i++) {
    const shown = await btn.waitFor({ state: 'visible', timeout: quietMs }).then(() => true, () => false)
    if (!shown) return
    await page.waitForTimeout(500) // the reward ignores taps in its first moments
    await btn.click({ timeout: 3000 }).catch(() => {})
  }
}

// --- sidekick signup -----------------------------------------------------
await page.goto(base, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: /start missie/i }).click()
await page.getByRole('button', { name: /nieuw team starten/i }).click()
await page.locator('#su-name').fill('Papa Jan')
await page.locator('#su-email').fill(`hq${Date.now()}@test.nl`)
await page.locator('#su-pass').fill('hqgeheim1')
await page.getByRole('button', { name: /account maken/i }).click()
await page.waitForSelector('text=/teamcode/i', { timeout: 15000 })
await page.getByRole('button', { name: /naar jullie basis/i }).click()
await page.waitForSelector('text=/brandstof vandaag/i')

// --- seed 7 days of history through the store (dev hook) -------------------
await page.evaluate(async () => {
  const store = window.__appStore.getState()
  const iso = (offset) => {
    const d = new Date()
    d.setDate(d.getDate() - offset)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const plan = [
    [8, 5.5] /* 7: nothing logged */, [6, 7.2], [5, 9.4] /* over */, [4, 4.1], [3, 6.8], [2, 7.9], [1, 3.2],
  ]
  for (const [offset, grams] of plan) {
    await store.addEntry({
      food_name: `Dagtotaal test −${offset}d`,
      protein_grams: grams,
      meal_type: 'dinner',
      source: 'manual',
      date: iso(offset),
    })
  }
  // One log is not a complete day, so a parent signs them off. The empty day
  // costs the shield, never the streak.
  for (const [offset] of plan) await store.toggleParentDayApproval(iso(offset))
  await store.addEntry({
    food_name: 'Appel vandaag',
    protein_grams: 0.5,
    meal_type: 'snack',
    source: 'library',
  })
})
// let gamification effects settle, then re-evaluate streaks via reload
await page.waitForTimeout(800)
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('text=/brandstof vandaag/i')
await dismissCelebrations(1600)

// streak: 8 past days, one empty (shield), so 7 in a row
const streakText = await page.getByRole('link', { name: /op rij/i }).getAttribute('aria-label')
const streakMatch = /(\d+)/.exec(streakText ?? '')
ok('streak evaluated over seeded days (7, shield used)',
  streakMatch?.[1] === '7', `streak=${streakMatch?.[1]}`)

// --- HQ overview -----------------------------------------------------------
await page.getByRole('link', { name: /ouders/i }).first().click()
await page.waitForSelector('h1:has-text("Ouders HQ")', { timeout: 15000 })
ok('HQ renders', true)
ok('remaining budget shown', await page.getByText(/nog 7,5 g over/i).isVisible())
const bars = await page.locator('[data-day]').count()
const states = await page.locator('[data-day]').evaluateAll((els) => els.map((e) => e.getAttribute('data-state')))
ok('trend has 14 days, one over budget', bars === 14 && states.filter((s) => s === 'over').length === 1, states.join(','))
ok('trend figures leave today out', (await page.getByText('groene dagen').locator('..').textContent())?.includes('6 dgn') ?? false)
await page.getByRole('radio', { name: '7d' }).click()
ok('trend range switches', (await page.locator('[data-day]').count()) === 7)
await page.screenshot({ path: 'test-results/30-hq.png' })

// edit a log of today in the table
await page.getByRole('button', { name: /bewerk appel vandaag/i }).click()
await page.locator('#ed-grams').fill('1,2')
await page.getByRole('button', { name: /^opslaan$/i }).click()
await page.waitForSelector('text=/nog 6,8 g over/i')
ok('editing a log updates the day', true)

// correct the drink both ways
const drinks = page.getByRole('region', { name: /aminozuurmengsel/i })
await drinks.getByRole('button', { name: /\+1 genomen/i }).click()
await page.waitForFunction(() => window.__appStore.getState().familyProfiles.some((p) => p.gear?.daily?.potionsTaken === 1))
await dismissCelebrations(900)
await drinks.getByRole('button', { name: /1 drankje minder/i }).click()
await page.waitForFunction(() => window.__appStore.getState().familyProfiles.every((p) => !p.gear?.daily?.potionsTaken))
ok('drink can be added and corrected', true)

// the empty day from "Vraagt aandacht": fill it in, then sign it off
const emptyDay = await page.evaluate(() => {
  const d = new Date()
  d.setDate(d.getDate() - 7)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})
const openEmptyDay = async () => {
  const bar = page.locator(`[data-day="${emptyDay}"]`)
  await bar.scrollIntoViewIfNeeded()
  const box = await bar.boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await page.getByRole('button', { name: /open dag/i }).click()
}
await page.getByRole('radio', { name: '14d' }).click()
await page.getByRole('button', { name: /^open (maan|dins|woens|donder|vrij|zater|zon)dag/i }).first().click()
const sheet = page.getByRole('dialog')
await sheet.getByRole('link', { name: /log toevoegen/i }).click()
await page.waitForSelector('h1:has-text("Log voor")')
await page.getByRole('button', { name: /zelf invullen/i }).click()
await sheet.getByRole('tab', { name: /direct eiwit/i }).click()
await sheet.locator('#m-name').fill('Later ingevuld')
await sheet.locator('#m-grams').fill('0,4')
await sheet.getByRole('button', { name: /op het bord/i }).click()
await sheet.waitFor({ state: 'hidden' })
await page.getByRole('button', { name: /nu loggen/i }).click()
await page.waitForSelector('text=/gelogd: 0,4 g/i')
const late = await page.evaluate(() => window.__appStore.getState().entries.find((e) => e.food_name === 'Later ingevuld'))
await page.getByRole('button', { name: /terug naar ouders hq/i }).click()
await page.waitForSelector('h1:has-text("Ouders HQ")')
ok('a past day can still be filled in', Boolean(late) && Number(late.protein_grams) === 0.4 && late.date === emptyDay, late?.date)
await openEmptyDay()
await page.getByRole('dialog').getByRole('button', { name: /dag aftekenen/i }).click()
const repaired = await page.waitForFunction(() =>
  window.__appStore.getState().familyProfiles.some((p) => p.streak_current === 8), null, { timeout: 5000 }).then(() => true, () => false)
ok('signing it off late still counts for the streak', repaired)
ok('a past day can be signed off', await page.getByRole('dialog').getByRole('button', { name: /dag afgetekend/i }).isVisible())
await page.keyboard.press('Escape')
await page.getByRole('dialog').waitFor({ state: 'hidden' })

// dietitian report: preview, and a clean page for print
await page.getByRole('button', { name: /diëtistenrapport/i }).click()
ok('dietitian report opens', await page.getByText(/gemiddeld per gelogde dag/i).first().isVisible())
await page.emulateMedia({ media: 'print' })
ok('print shows only the report',
  (await page.locator('.print-paper').isVisible()) && !(await page.locator('#root').isVisible()))
await page.emulateMedia({ media: 'screen' })
await page.keyboard.press('Escape')
await page.getByRole('dialog').waitFor({ state: 'hidden' })

// --- history ----------------------------------------------------------------
await page.getByRole('link', { name: /geschiedenis/i }).click()
await page.waitForSelector('h1:has-text("Geschiedenis")')
await page.waitForTimeout(600)
const groups = await page.locator('section h2').count()
ok('history groups by date', groups >= 5, `${groups} day groups`)
await page.getByLabel(/zoek in de geschiedenis/i).fill('−3d')
await page.waitForTimeout(300)
const filtered = await page.locator('section h2').count()
ok('history search filters', filtered === 1, `${filtered} groups after search`)
await page.getByRole('button', { name: /bewerk dagtotaal/i }).click()
await page.getByRole('button', { name: /^verwijderen$/i }).click()
await page.waitForSelector('text=/niets gevonden/i')
ok('history can delete a log', true)
await page.getByRole('button', { name: /^ongedaan$/i }).last().click()
await page.getByRole('button', { name: /bewerk dagtotaal/i }).waitFor()
ok('deleting can be undone', true)
await page.screenshot({ path: 'test-results/31-history.png' })

// --- settings ------------------------------------------------------------------
await page.getByRole('link', { name: /terug/i }).click()
await page.getByRole('link', { name: /instellingen/i }).click()
await page.waitForSelector('text=/teamcode voor nieuwe apparaten/i')
ok('settings shows family code', true)

const limitBefore = await page.locator('output').first().textContent()
await page.getByRole('button', { name: /budget verhogen/i }).click()
await page.waitForTimeout(400)
const limitAfter = await page.locator('output').first().textContent()
ok('sidekick can adjust limit', limitBefore !== limitAfter,
  `${limitBefore} → ${limitAfter}`)

const download = page.waitForEvent('download', { timeout: 10000 })
await page.getByRole('button', { name: /exporteer csv/i }).click()
const dl = await download
const path = await dl.path()
ok('CSV export downloads', Boolean(path), dl.suggestedFilename())
await page.screenshot({ path: 'test-results/32-settings.png' })

// --- alerts -----------------------------------------------------------------------
await page.getByRole('link', { name: /meldingen/i }).click()
await page.waitForSelector('h1:has-text("Meldingen")')
for (const name of [/herinnering per eetmoment/i, /streak-redder/i, /budget bijna vol/i, /budget vol of erboven/i, /weekoverzicht/i]) {
  await page.getByRole('switch', { name }).click()
}
await page.getByRole('button', { name: /minder meldingen/i }).click()
const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('hero-fuel-alert-prefs')))
ok('alert rules are saved on this device',
  prefs.mealReminder && prefs.streakSaver && prefs.nearLimit && prefs.overLimit && prefs.weekReview && prefs.maxPerDay === 2,
  JSON.stringify(prefs))
await page.getByRole('button', { name: /stuur testmelding/i }).click()
await page.waitForSelector('text=/getoond als balk|verstuurd/i')
ok('test alert is shown', true)
await page.screenshot({ path: 'test-results/33-alerts.png' })

ok('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '))
await browser.close()
const failed = results.filter((r) => !r).length
console.log(`\n${results.length - failed}/${results.length} HQ checks passed`)
process.exit(failed ? 1 : 0)
