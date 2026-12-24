// Logging from start to finish, on a phone and on a tablet: a whole meal in one
// sentence, the scale, a reward that goes back with "Foutje?", corrections, the
// check on ordinary bread, meals laid out by a parent, the pan calculator, named
// meals and the review list. Also axe and the child's language inside the sheets.
// Usage: node scripts/verify-log.mjs [baseUrl]   (needs npm run dev)
import { existsSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:5173'
const axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
const PHONE = { width: 390, height: 844 }
const TABLET = { width: 1194, height: 834 }
const CHILD_WORDS = /\b(eiwit(?!arm)\w*|prote[ïi]ne|phe|\d+ ?mg|\d+,\d+ ?g(ram)?)\b/i

let passed = 0
const failed = []
const chrome = '/opt/pw-browsers/chromium'
const browser = await chromium.launch(existsSync(chrome) ? { executablePath: chrome } : {})

async function run(who, role, viewport, story) {
  const where = `${who} ${viewport.width}px`
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', locale: 'nl-NL' })
  const page = await context.newPage()
  page.setDefaultTimeout(6000)
  await page.clock.install({ time: new Date('2026-03-12T14:10:00') })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() =>
    localStorage.setItem('hero-fuel-morning-report-date', new Date().toLocaleDateString('sv')),
  )
  const check = (name, pass, extra = '') => {
    if (pass) passed++
    else failed.push(`❌ ${where} — ${name}${extra === '' ? '' : `: ${extra}`}`)
  }
  const app = {
    page,
    check,
    tablet: viewport.width >= 1024,
    button: (name) => page.getByRole('button', { name }).first(),
    go: async (hash) => {
      await page.evaluate((h) => (location.hash = h), hash)
      await page.waitForTimeout(350)
    },
    as: async (r) => {
      await page.evaluate((x) => window.__appStore.getState().startDemoMode(x), r)
      await page.waitForTimeout(400)
    },
    today: () =>
      page.evaluate(() =>
        window.__appStore
          .getState()
          .entries.filter((e) => e.date === '2026-03-12')
          .map((e) => ({ name: e.food_name, fuel: Number(e.protein_grams), meal: e.meal_type })),
      ),
    hero: () => page.evaluate(() => {
      const s = window.__appStore.getState()
      const h = s.familyProfiles.find((p) => p.role === 'hero')
      return { xp: h.xp, coins: h.coins, tokens: h.game_tokens }
    }),
    /** Opens the plate on a phone; a tablet always shows it. */
    plate: async () => {
      if (viewport.width >= 1024) return
      await page.getByRole('button', { name: /^bekijk je bord/i }).click()
      await page.waitForTimeout(250)
    },
    sheet: async (name) => {
      const box = page.getByRole('dialog')
      await box.waitFor()
      await page.waitForTimeout(250)
      await page.evaluate(axe)
      const rules = await page.evaluate(async () => {
        const r = await window.axe.run('[role=dialog]', { runOnly: ['wcag2a', 'wcag2aa'] })
        return r.violations.map((v) => `${v.id} ${v.nodes[0].target.join(' ').slice(-60)}`)
      })
      check(`${name}: axe`, rules.length === 0, rules.join(' | '))
      const small = await box.locator('button:visible, a:visible, input:visible').evaluateAll((els) =>
        els.filter((e) => e.type !== 'checkbox' && Math.max(e.getBoundingClientRect().height, e.closest('label')?.getBoundingClientRect().height ?? 0) < 47.5).map((e) => e.getAttribute('aria-label') || e.textContent),
      )
      check(`${name}: targets ≥ 48px`, small.length === 0, small.join(' | '))
      if (role === 'hero') {
        const words = `${await box.innerText()} ${(await box.locator('[aria-label]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).join(' ')}`
        check(`${name}: child language`, !CHILD_WORDS.test(words), words.match(CHILD_WORDS)?.[0])
      }
      return box
    },
  }
  try {
    await page.goto(base, { waitUntil: 'networkidle' })
    await app.as(role)
    await story(app)
  } catch (e) {
    check('story runs to the end', false, e.message.split('\n').slice(0, 4).join(' '))
    await page.screenshot({ path: `test-results/log-${who}-${viewport.width}.png` }).catch(() => {})
  }
  check('no page errors', errors.length === 0, errors.join(' | '))
  await context.close()
}

const near = (a, b) => Math.abs(a - b) < 0.005
const sum = (rows) => rows.reduce((t, r) => t + r.fuel, 0)

async function child({ page, check, button, go, today, hero, plate, sheet, tablet }) {
  const start = await today()
  const before = await hero()

  // -- a whole meal in one sentence -----------------------------------------
  await go('/add?meal=lunch')
  await page.getByRole('searchbox').fill('2 boterhammen met jam en 60 g komkommer')
  await button(/^op mijn bord|^zet op mijn bord|zet op bord/i).click()
  await plate()
  const jam = page.getByRole('button', { name: /^hoeveel jam/i })
  check('jam goes on both slices', /Nu 2×/.test((await jam.getAttribute('aria-label')) ?? ''), await jam.getAttribute('aria-label'))
  await page.getByRole('button', { name: /^hoeveel komkommer/i }).click()
  const scale = await sheet('scale')
  check('scale starts at 60 g', /60/.test(await scale.innerText()))
  for (const key of ['8', '5']) await scale.getByRole('button', { name: key, exact: true }).click()
  await scale.getByRole('button', { name: /klaar/i }).click()
  await page.waitForTimeout(300)
  if (!tablet) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
  }
  await button(/^loggen!$/i).click()
  await page.getByRole('button', { name: /pak je buit/i }).waitFor()
  const logged = (await today()).slice(start.length)
  check('three products, one meal', logged.length === 3 && logged.every((e) => e.meal === 'lunch'), JSON.stringify(logged))
  check('weighed amount is exact', near(logged.find((e) => /komkommer/i.test(e.name)).fuel, 0.6), JSON.stringify(logged))
  check('one celebration', (await page.getByRole('dialog').count()) === 1)
  const rich = await hero()
  check('extra products pay a little', rich.coins > before.coins && rich.xp >= before.xp + 10, JSON.stringify([before, rich]))

  // -- "Foutje?" takes the plate and the reward back ------------------------
  await button(/foutje/i).click()
  await page.waitForTimeout(500)
  check('mistake: logs are gone', (await today()).length === start.length)
  const after = await hero()
  check('mistake: reward is gone too', after.coins === before.coins && after.xp === before.xp && after.tokens === before.tokens, JSON.stringify([before, after]))
  check('mistake: the plate is back', (await page.evaluate(() => location.hash)).startsWith('#/add'))
  await button(/^loggen!$/i).click()
  await page.waitForTimeout(700)
  await button(/pak je buit/i).click()
  await page.waitForTimeout(500)
  check('second try is in', (await today()).length === start.length + 3)

  // -- half of it was left --------------------------------------------------
  await go('/schrift')
  await button(/iets verbeteren/i).click()
  await sheet('day list')
  await button(/^komkommer.* verbeteren/i).click()
  const fix = await sheet('correction')
  await fix.getByRole('button', { name: '½ op' }).click()
  await fix.getByRole('button', { name: /klopt zo/i }).click()
  await fix.waitFor({ state: 'hidden' })
  check('half eaten is half the fuel', near((await today()).find((e) => /komkommer/i.test(e.name)).fuel, 0.3), JSON.stringify(await today()))
  await button(/iets verbeteren/i).click()
  await button(/^komkommer.* verbeteren/i).click()
  await button(/^haal weg$/i).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  check('a log can be taken away', !(await today()).some((e) => /komkommer/i.test(e.name)))
  await button(/^zet terug$/i).click()
  await page.waitForTimeout(400)
  check('and put back', (await today()).some((e) => /komkommer/i.test(e.name)))

  // -- ordinary bread where it is always low-protein bread ------------------
  await go('/library')
  await page.getByRole('searchbox').fill('wit brood')
  await button(/^wit brood.* op je bord/i).click()
  await page.waitForTimeout(250)
  if (await page.getByRole('dialog').isVisible()) await page.getByRole('dialog').getByRole('button', { name: /op mijn bord/i }).click()
  const count = (await today()).length
  await button(/^loggen!$/i).click()
  const doubt = await sheet('doubt')
  check('asks about ordinary bread', /gewoon|loprofin/i.test(await doubt.innerText()), await doubt.innerText())
  check('nothing is logged before the answer', (await today()).length === count)
  await page.screenshot({ path: `test-results/90-doubt-${tablet ? 'tablet' : 'phone'}.png` })
  await doubt.getByRole('button', { name: /^wissel voor/i }).click()
  await doubt.waitFor({ state: 'hidden' })
  check('one tap trades it for the usual bread', await page.evaluate(() => /loprofin/i.test(localStorage.getItem('hero-fuel-plate')) && !/wit brood"/i.test(localStorage.getItem('hero-fuel-plate'))))
  await plate()
  const less = page.getByRole('button', { name: /^minder |^haal .* van je bord/i })
  for (let i = 0; i < 6 && (await less.count()) > 0; i++) {
    await less.first().click()
    await page.waitForTimeout(250)
  }
  check('minus empties the plate', (await page.evaluate(() => localStorage.getItem('hero-fuel-plate')?.includes('"key"') ?? false)) === false)

  // -- the meal a parent laid out -------------------------------------------
  await page.clock.setSystemTime(new Date('2026-03-12T17:20:00'))
  await go('/')
  const ready = page.locator('a[aria-label^="Klaargezet"]').first()
  await ready.waitFor()
  await ready.click()
  await page.waitForTimeout(400)
  await button(/^loggen!$/i).click()
  await button(/pak je buit/i).waitFor()
  const supper = (await today()).filter((e) => e.meal === 'dinner')
  check('laid out dinner is one tap', supper.length === 3, JSON.stringify(supper))
  await page.waitForTimeout(500)
  await button(/pak je buit/i).click()
  await page.waitForTimeout(500)
  check('then it is off the table', (await page.locator('a[aria-label^="Klaargezet"]').count()) === 0)
}

async function parent({ page, check, button, go, as, today, sheet }) {
  const start = await today()

  // -- a sentence, exact figures, undo --------------------------------------
  await go('/hq/log')
  await page.getByRole('searchbox').fill('2 boterhammen met jam, 60 g komkommer en appelsap')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: /nu loggen/i }).click()
  await page.getByText(/middag gelogd: 1,02 g/i).waitFor()
  check('sentence logged with Enter', near(sum((await today()).slice(start.length)), 1.02), JSON.stringify(await today()))
  check('parents stay calm: no celebration', (await page.getByRole('dialog').count()) === 0)
  await button(/^ongedaan$/i).click()
  await page.waitForTimeout(500)
  check('undo empties the day', (await today()).length === start.length)
  check('undo puts the plate back', (await page.getByRole('button', { name: /^hoeveel /i }).count()) === 4)
  await page.getByRole('button', { name: 'Leeg', exact: true }).click()

  // -- one pan for everybody ------------------------------------------------
  await page.getByRole('group', { name: 'Eetmoment' }).getByRole('button', { name: /^avondeten/i }).click()
  await page.getByRole('searchbox').fill('600 g aardappel, 300 g wortel, 1 el margarine')
  await page.keyboard.press('Enter')
  check('every ingredient understood', (await page.getByRole('searchbox').inputValue()) === '', await page.getByRole('searchbox').inputValue())
  const total = await page.evaluate(() => Number(document.body.innerText.match(/avondeten\s+vandaag\s+(\d+,\d+) g/i)?.[1].replace(',', '.')))
  await button(/eén pan/i).click()
  const pan = await sheet('pan')
  await pan.locator('#pan-name').fill('Stamppot')
  await pan.locator('#pan-cooked').fill('800')
  await pan.locator('#pan-portion').fill('200')
  await pan.getByRole('button', { name: /zet de portie/i }).click()
  await pan.waitFor({ state: 'hidden' })
  const portion = await page.evaluate(() => Number(document.body.innerText.match(/avondeten\s+vandaag\s+(\d+,\d+) g/i)?.[1].replace(',', '.')))
  check('a quarter of the pan is a quarter of the protein', Math.abs(portion - total / 4) < 0.02, `${portion} of ${total}`)
  check('the dish is in the handbook', await page.evaluate(() => window.__appStore.getState().customFoods.some((f) => f.name === 'Stamppot')))

  // -- laid out instead of logged; the child sees it ------------------------
  await page.getByRole('button', { name: /^klaarzetten$/i }).click()
  await page.getByText(/avondeten staat klaar/i).waitFor()
  check('laying out logs nothing', (await today()).length === start.length)
  await page.getByRole('radio', { name: 'Morgen' }).click()
  await button(/zet de rest van de dag klaar/i).click()
  await page.getByText(/morgen staat klaar/i).waitFor()
  const planned = await page.evaluate(() => {
    const me = window.__appStore.getState().myProfile
    return Object.keys(me.gear.plan['2026-03-13'] ?? {})
  })
  check('tomorrow filled in one tap', planned.length >= 3, planned.join(','))

  // -- a named meal ---------------------------------------------------------
  await page.getByRole('searchbox').fill('eiwitarme pasta en tomatensaus')
  await page.keyboard.press('Enter')
  await button(/bewaar als maaltijd/i).click()
  const save = await sheet('save meal')
  await save.locator('#meal-name').fill('Pastadag')
  await save.getByRole('button', { name: /bewaar maaltijd/i }).click()
  await save.waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Leeg', exact: true }).click()

  await as('hero')
  await page.clock.setSystemTime(new Date('2026-03-12T17:20:00'))
  await go('/')
  await button(/in mijn boek/i).click()
  await go('/add?meal=dinner')
  check('the child sees what is laid out for tonight', /klaargezet[^]{0,80}stamppot/i.test(await page.locator('main, #root').first().innerText()))
  check('the child sees the named meal', await page.getByRole('button', { name: /^pastadag/i }).isVisible())

  // -- the child makes a mistake, the parent sees it ------------------------
  await page.evaluate(async () => {
    const item = (name, perServing) => ({ key: name, name, per100: 0, perServing, serving: '', source: 'library', amount: { kind: 'portion', qty: 1 } })
    await window.__appStore.getState().logPlate({ items: [item('Volkoren boterham', 2.7)], meal: 'lunch' })
  })
  await button(/pak je buit/i).waitFor()
  await page.waitForTimeout(700)
  const loot = await button(/pak je buit/i).boundingBox()
  check('the loot button is in sight', loot.y + loot.height <= page.viewportSize().height - 40, JSON.stringify(loot))
  await page.screenshot({ path: `test-results/91-loot-${page.viewportSize().width}.png` })
  await button(/pak je buit/i).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await as('sidekick')
  await go('/hq')
  const review = page.getByRole('region', { name: 'Even nakijken' })
  check('ordinary bread is on the review list', /volkoren boterham/i.test(await review.innerText()))
  await review.getByRole('button', { name: /volkoren boterham aanpassen/i }).click()
  const edit = await sheet('edit log')
  await edit.locator('#ed-name').fill('Loprofin boterham')
  await edit.locator('#ed-grams').fill('0,25')
  await edit.locator('#ed-date').fill('2026-03-11')
  await edit.getByRole('button', { name: /^opslaan$/i }).click()
  await edit.waitFor({ state: 'hidden' })
  const fixed = () => page.evaluate(() => window.__appStore.getState().entries.find((e) => /^(loprofin|volkoren) boterham/i.test(e.food_name)))
  const moved = await fixed()
  check('name, value and day can be corrected', moved.date === '2026-03-11' && near(Number(moved.protein_grams), 0.25) && moved.food_name === 'Loprofin boterham', JSON.stringify(moved))
  check('and it leaves the list', (await review.count()) === 0)
  await page.getByRole('button', { name: /^ongedaan$/i }).last().click()
  await page.waitForTimeout(400)
  const back = await fixed()
  check('a correction can be undone', back.date === '2026-03-12' && near(Number(back.protein_grams), 2.7), JSON.stringify(back))
}

await Promise.all([
  run('child', 'hero', PHONE, child),
  run('child', 'hero', TABLET, child),
  run('parent', 'sidekick', PHONE, parent),
  run('parent', 'sidekick', TABLET, parent),
])
await browser.close()
for (const line of failed) console.log(line)
console.log(`\n${passed}/${passed + failed.length} logging checks passed`)
process.exit(failed.length ? 1 : 0)
