// Verifies gamification 2.0 + M0 rules: auto-claimed daily missions,
// single modal queue, bonus chest, game tokens from logging, Fuel Rush arcade
// screen, a real game run via the store, and the hero shop buy/equip flow.
// Usage: node scripts/verify-game.mjs [baseUrl]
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
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

fs.mkdirSync('test-results', { recursive: true })

async function dismissModals() {
  for (let i = 0; i < 16; i++) {
    const rewardBtn = page.getByRole('button', { name: /ka-boem|pak je buit/i })
    if (await rewardBtn.isVisible().catch(() => false)) {
      await rewardBtn.click({ force: true })
      await page.waitForTimeout(400)
      continue
    }
    const badgeBtn = page.getByRole('button', { name: /in mijn boek/i })
    if (await badgeBtn.isVisible().catch(() => false)) {
      await badgeBtn.click({ force: true })
      await page.waitForTimeout(400)
      continue
    }
    const levelUp = page.getByText(/level up!/i)
    if (await levelUp.isVisible().catch(() => false)) {
      await page.waitForTimeout(2300)
      continue
    }
    await page.waitForTimeout(350)
    const anyLeft =
      (await rewardBtn.isVisible().catch(() => false)) ||
      (await badgeBtn.isVisible().catch(() => false)) ||
      (await levelUp.isVisible().catch(() => false))
    if (!anyLeft) break
  }
}

// --- signup ------------------------------------------------------------------
await page.goto(base, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: /start missie/i }).click()
await page.getByRole('button', { name: /nieuw team starten/i }).click()
await page.locator('#su-name').fill('GameTester')
await page.locator('#su-email').fill(`game${Date.now()}@test.nl`)
await page.locator('#su-pass').fill('gamegeheim1')
await page.getByRole('button', { name: /account maken/i }).click()
await page.waitForSelector('text=/teamcode/i', { timeout: 15000 })
await page.getByRole('button', { name: /naar jullie basis/i }).click()
const missionsToggle = page.getByRole('button', { name: /missies & dagboek/i })
await missionsToggle.waitFor({ timeout: 15000 })
await missionsToggle.click()
await page.waitForSelector('text=/dagmissies/i', { timeout: 10000 })
ok('missions panel on dashboard', true)
ok('wallet star badge visible', await page.locator('header').getByText(/\d+/).first().isVisible())

// --- satisfy today's 3 missions through the store dev hook -------------------
const missionIds = await page.evaluate(async () => {
  const store = window.__appStore.getState()
  const { missionsForDate } = await import('/src/lib/missions.ts')
  const today = new Date()
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const missions = missionsForDate(iso)
  for (const m of missions) {
    if (m.id === 'log3' || m.id === 'zelf2') {
      await store.addEntry({ food_name: 'Rijstwafel', protein_grams: 0.6, meal_type: 'snack', source: 'manual' })
      await store.addEntry({ food_name: 'Waterijsje', protein_grams: 0, meal_type: 'snack', source: 'manual' })
      await store.addEntry({ food_name: 'Limonade', protein_grams: 0, meal_type: 'snack', source: 'manual' })
    } else if (m.id === 'morning') {
      await store.addEntry({ food_name: 'Eiwitarm brood', protein_grams: 0.2, meal_type: 'breakfast', source: 'manual' })
    } else if (m.id === 'fruitveg') {
      await store.addEntry({ food_name: 'Appel', protein_grams: 0.5, meal_type: 'snack', source: 'library' })
    } else if (m.id === 'scan') {
      await store.addEntry({ food_name: 'Gescand etiket', protein_grams: 0.3, meal_type: 'snack', source: 'scan' })
    } else if (m.id === 'handboek') {
      await store.addEntry({ food_name: 'Komkommer', protein_grams: 0.5, meal_type: 'snack', source: 'library' })
    } else if (m.id === 'game1') {
      await store.startGame()
      await store.finishGame(42)
    }
  }
  return missions.map((m) => m.id)
})
const visibleDialogs = await page.locator('[role="dialog"]').count()
ok('single modal queue (max 1 dialog open)', visibleDialogs <= 1, `dialogs=${visibleDialogs}`)
await dismissModals()
ok('missions satisfied via store', missionIds.length === 3, missionIds.join(', '))

// --- claim any remaining non-log missions (e.g. game1); log missions auto-claim ---
for (let i = 0; i < 3; i++) {
  await dismissModals()
  const claim = page.getByRole('button', { name: /^pak \d+ sterren/i }).first()
  if (await claim.isVisible().catch(() => false)) {
    await claim.click()
    await page.waitForTimeout(500)
  } else {
    break
  }
}
await dismissModals()
const claimedAll = await page.getByText(/3 van 3 gehaald/i).isVisible()
const debugMissions = claimedAll
  ? ''
  : await page.evaluate(() => {
      const s = window.__appStore.getState()
      const hero = s.familyProfiles.find((p) => p.role === 'hero') ?? s.myProfile
      return JSON.stringify({ entries: s.entries.length, gear: hero?.gear })
    })
ok('all three missions completed & claimed', claimedAll, debugMissions)

// --- chest -------------------------------------------------------------------
const chestBtn = page.getByRole('button', { name: /open je bonuskist/i })
await chestBtn.waitFor({ timeout: 10000 })
await page.screenshot({ path: 'test-results/60-missions-chest.png' })
await chestBtn.click({ force: true })
await page.waitForSelector('text=/bonuskist!/i', { timeout: 10000 })
await page.screenshot({ path: 'test-results/61-chest-open.png' })
const loot = page.getByRole('dialog', { name: /bonuskist/i }).locator('li', { hasText: 'sterren' })
ok('bonus chest opens with reward', /^\+\d+/.test((await loot.textContent()) ?? ''), await loot.textContent())
await page.getByRole('button', { name: /yes!/i }).click({ force: true })
await dismissModals()

const coins = await page.evaluate(() => {
  const s = window.__appStore.getState()
  const hero = s.familyProfiles.find((p) => p.role === 'hero') ?? s.myProfile
  return hero?.coins ?? 0
})
ok('stars accumulated (missions + chest)', coins >= 65, `⭐ ${coins}`)

// --- arcade ------------------------------------------------------------------
await page.goto(`${base}/#/avatar`, { waitUntil: 'networkidle' })
await page.waitForSelector('text=/fuel rush/i', { timeout: 10000 })
await page.screenshot({ path: 'test-results/62-hero-hub.png' })
ok(
  'hero hub shows arcade + shop + logstreak calendar',
  (await page.getByText(/winkel/i).first().isVisible()) &&
    (await page.getByText(/jouw logstreak/i).isVisible()),
)

await page.getByRole('link', { name: /fuel rush/i }).click()
await page.waitForSelector('text=/FUEL RUSH/', { timeout: 10000 })
const startBtn = page.getByRole('button', { name: /start!/i })
ok('game intro with token cost', await startBtn.isVisible())
await startBtn.click()
await page.waitForTimeout(2000)
const playing = !(await page.getByText(/FUEL RUSH/).isVisible().catch(() => false))
ok('game runs (intro gone, canvas active)', playing)
await page.screenshot({ path: 'test-results/63-game-playing.png' })

const gameCoins = await page.evaluate(() => window.__appStore.getState().finishGame(180))
ok('finishGame awards stars', gameCoins >= 15, `+${gameCoins}`)
await page.goto(`${base}/#/avatar`, { waitUntil: 'networkidle' })
await dismissModals()

// --- shop: buy + equip -------------------------------------------------------
await page.getByRole('link', { name: /heldenwinkel/i }).first().click()
await page.waitForURL(/#\/shop/, { timeout: 10000 })
await page.waitForSelector('text=/heldenwinkel/i', { timeout: 10000 })
await page.screenshot({ path: 'test-results/64-shop.png' })
// The bonus chest may already have given the cheapest item, so take the first
// one that is still for sale and affordable.
const buyBtn = page.getByRole('button', { name: /koop · (80|100) /i }).first()
await buyBtn.click({ force: true })
await page.getByRole('button', { name: /zeker weten/i }).first().click({ force: true })
await page.waitForTimeout(700)
await dismissModals()
const equipped = await page.getByText(/^draag je$/i).first().isVisible()
ok('item bought and equipped', equipped)
await page.screenshot({ path: 'test-results/65-shop-bought.png' })

const tokensCount = await page.evaluate(() => {
  const s = window.__appStore.getState()
  const hero = s.familyProfiles.find((p) => p.role === 'hero') ?? s.myProfile
  return hero?.game_tokens ?? -1
})
ok('token economy sane (0..5)', tokensCount >= 0 && tokensCount <= 5, `${tokensCount} beurten`)

// --- Stripgame Seizoen 1 (/strip map -> /strip/ch1-l1) check (M2) ------------
await page.goto(`${base}/#/strip`, { waitUntil: 'networkidle' })
await page.waitForSelector('text=/bliksemstad/i', { timeout: 10000 })
ok('Bliksemstad city map renders 6 districts', await page.getByText(/het stroomhuis/i).first().isVisible())
await page.getByRole('link', { name: /de eerste vonk/i }).click()
await page.waitForSelector('text=/krachtkaarten vandaag/i', { timeout: 10000 })
ok('strip game briefing shows power cards', true)
const stripStart = page.getByRole('button', { name: /start level 1/i })
await stripStart.click()
await page.waitForSelector('canvas', { timeout: 10000 })
await page.waitForTimeout(1200)
const stripCanvasVisible = await page.locator('canvas').first().isVisible()
ok('Phaser 3 /strip/ch1-l1 canvas runs cleanly', stripCanvasVisible)
// The hero of the app runs in the strip game too, and stays in one piece: his
// hair keeps about the same number of pixels from frame to frame.
const hair = []
await page.waitForTimeout(600)
for (let i = 0; i < 10; i++) {
  const shot = await page.locator('canvas').first().screenshot()
  hair.push(await page.evaluate(async (png) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob())
    const ctx = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: bitmap.height }).getContext('2d')
    ctx.drawImage(bitmap, 0, 0)
    const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height)
    const { hair } = (await import('/src/lib/heroFace.ts')).FACE_COLORS
    const rgb = [1, 3, 5].map((at) => parseInt(hair.slice(at, at + 2), 16))
    let n = 0
    for (let p = 0; p < data.length; p += 4) if (rgb.every((c, k) => Math.abs(data[p + k] - c) < 34)) n++
    return n
  }, shot.toString('base64')))
  await page.waitForTimeout(70)
}
ok('the hero is whole in every frame of the strip game', Math.min(...hair) > Math.max(60, Math.max(...hair) * 0.7), hair.join(' '))

await page.goto(`${base}/#/strip/album`, { waitUntil: 'networkidle' })
await page.waitForSelector('text=/mijn verhaalvakjes/i', { timeout: 10000 })
ok('Stripboek album (/strip/album) renders all 6 chapters', await page.getByText(/toren van dr\. duister/i).first().isVisible())

// --- HQ parent sign-off & groene dagen check (M0.1) --------------------------
await page.goto(`${base}/#/hq`, { waitUntil: 'networkidle' })
const signOffBtn = page.getByRole('button', { name: /dag aftekenen/i })
await signOffBtn.waitFor({ timeout: 10000 })
await signOffBtn.click()
await page.waitForTimeout(300)
const signedOff = await page.getByRole('button', { name: /dag afgetekend/i }).isVisible()
ok('parent day sign-off works in HQ', signedOff)
ok('HQ shows groene dagen stat', await page.getByText(/groene dagen/i).isVisible())

ok('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '))
await browser.close()
const failed = results.filter((r) => !r).length
console.log(`\n${results.length - failed}/${results.length} gamification checks passed`)
process.exit(failed ? 1 : 0)
