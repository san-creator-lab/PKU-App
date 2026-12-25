// Bliksemvlucht end to end: menu → brief → a whole mission on autopilot →
// result, rewards and progress, then a duel round and the landscape phone.
// Needs a dev server (npm run dev) and a browser with (software) WebGL.
// Usage: node scripts/verify-flight.mjs [baseUrl] [mission|duel|landscape]
// Without a part all three run after each other.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:5173'
const part = process.argv[3]
mkdirSync('test-results', { recursive: true })
const results = []
const ok = (name, pass, extra = '') => {
  results.push(pass)
  console.log(`${pass ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})

async function open(viewport, route = '/vlucht') {
  const page = await (await browser.newContext({ viewport, hasTouch: true })).newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  // lightest picture: software WebGL draws every pixel on the processor
  await page.addInitScript(() => localStorage.setItem('hero-fuel-flight-settings', JSON.stringify({ quality: 0 })))
  await page.goto(base)
  await page.waitForFunction(() => window.__appStore)
  await page.evaluate(() => window.__appStore.getState().startDemoMode('hero'))
  await page.waitForTimeout(600)
  await page.evaluate((r) => (location.hash = `#${r}`), route)
  await page.waitForSelector('[data-flight=home]', { timeout: 90000 })
  return page
}

/** Runs the 3-2-1 without waiting for it: software WebGL is slow. */
async function countdown(page) {
  await page.waitForSelector('[data-flight=play]', { timeout: 15000 })
  await page.evaluate(() => {
    const { engine } = window.__flight
    for (let i = 0; i < 400 && engine.game.phase !== 'fly'; i++) {
      engine.accumulator = 0
      engine.framePlay(1 / 60)
    }
  })
}

/** Flies the running mission to the end; the simulation runs ahead of the clock. */
async function fly(page, skill = 0.75) {
  await countdown(page)
  return page.evaluate((s) => {
    const { engine, autopilot } = window.__flight
    const game = engine.game
    for (let i = 0; i < 12000 && game.phase !== 'done'; i++) {
      engine.accumulator = 0
      if (game.phase === 'fly') engine.input = autopilot(game, s)
      engine.framePlay(1 / 60)
    }
    return game.phase
  }, skill)
}

const heroState = (page) =>
  page.evaluate(() => {
    const s = window.__appStore.getState()
    const h = s.familyProfiles.find((p) => p.role === 'hero')
    const rows = s.storyProgress.filter((r) => r.season_id === 's2')
    return { coins: h.coins, xp: h.xp, tokens: h.game_tokens, rows: rows.length, bolts: rows.reduce((n, r) => n + r.bolts_found.length, 0) }
  })

const errors = []

async function mission() {
  const page = await open({ width: 1194, height: 834 })
  ok('city loads, menu is there', true)
  const before = await heroState(page)
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'test-results/80-flight-home.png' })

  await page.getByRole('button', { name: /stadskaart/i }).click()
  await page.getByRole('tab').first().click()
  await page.waitForTimeout(500)
  ok('map shows the missions of a district', (await page.getByRole('tab').count()) >= 6)
  await page.evaluate(async () => {
    const m = await import('/src/flight/sim/missions.ts')
    window.__first = m.MISSIONS[0].title
  })
  const title = await page.evaluate(() => window.__first)
  await page.getByRole('button', { name: new RegExp(title.slice(0, 10), 'i') }).first().click()
  await page.waitForSelector('[data-flight=brief]')
  await page.getByRole('button', { name: 'Vlieg!' }).click()
  await countdown(page)
  await page.getByRole('button', { name: 'Pauze' }).click()
  const frozen = await page.evaluate(async () => {
    const g = window.__flight.engine.game
    const at = g.time
    await new Promise((r) => setTimeout(r, 400))
    return g.time === at
  })
  ok('pause really stops the flight', frozen)
  await page.getByRole('button', { name: /verder/i }).first().click()

  ok('mission can be flown to the end', (await fly(page)) === 'done')
  await page.waitForSelector('[data-flight=result]', { timeout: 20000 })
  await page.waitForTimeout(1500)
  await page.screenshot({ path: 'test-results/81-flight-result.png' })
  const after = await heroState(page)
  ok('stars and XP are paid', after.coins > before.coins && after.xp > before.xp, `+${after.coins - before.coins} sterren`)
  ok('progress row with bliksems is saved', after.rows === before.rows + 1 && after.bolts > before.bolts, `${after.bolts} bliksems`)
  ok('flying does not cost a game token', after.tokens === before.tokens)

  await page.reload()
  await page.waitForFunction(() => window.__appStore?.getState().bootStatus === 'ready')
  const reloaded = await heroState(page)
  ok('progress survives a reload', reloaded.rows === after.rows && reloaded.coins === after.coins)
}

async function duel() {
  const page = await open({ width: 390, height: 844 })
  await page.getByRole('button', { name: /daag uit/i }).click()
  await page.waitForSelector('[data-flight=duel]')
  await page.screenshot({ path: 'test-results/82-flight-duel.png' })
  const before = await heroState(page)
  await page.locator('main button', { hasText: /start het duel/i }).click()
  for (const pilot of [1, 2]) {
    await page.waitForSelector('[data-flight=turn]', { timeout: 15000 })
    await page.waitForTimeout(400)
    await page.screenshot({ path: `test-results/83-duel-turn-${pilot}.png` })
    await page.locator('main button', { hasText: /vlieg|klaar/i }).last().click()
    await fly(page, pilot === 1 ? 0.8 : 0.5)
  }
  await page.waitForSelector('[data-flight=turn]', { timeout: 20000 })
  await page.waitForTimeout(600)
  await page.screenshot({ path: 'test-results/84-duel-winner.png' })
  const text = await page.locator('main').innerText()
  ok('duel: both fly, then a winner', /wint|gelijk/i.test(text), text.split('\n').find((l) => /wint|gelijk/i.test(l)))
  ok('duel does not touch the own progress', (await heroState(page)).rows === before.rows)
}

async function landscape() {
  const page = await open({ width: 844, height: 390 })
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'test-results/85-flight-landscape.png' })
  const out = await page.evaluate(() => {
    const seen = [...document.querySelectorAll('main button, main a')].filter((e) => e.getClientRects().length)
    // reachable: on the screen, or inside something that scrolls to it
    const scrolls = (e) => {
      for (let p = e.parentElement; p; p = p.parentElement) {
        if (/(auto|scroll)/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return true
      }
      return false
    }
    return seen
      .filter((e) => {
        if (scrolls(e)) return false
        const r = e.getBoundingClientRect()
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        return !top || !(e === top || e.contains(top))
      })
      .map((e) => (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 30))
  })
  ok('landscape phone: every menu button is reachable', out.length === 0, out.join(', '))
}

// one at a time: three cities at once is too much for software WebGL
for (const run of [mission, duel, landscape].filter((r) => !part || r.name === part)) {
  try {
    await run()
  } catch (reason) {
    ok(`${run.name} finished`, false, String(reason).slice(0, 400))
  }
}
ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
const failed = results.filter((r) => !r).length
console.log(`\n${results.length - failed}/${results.length} flight checks passed`)
process.exit(failed ? 1 : 0)
