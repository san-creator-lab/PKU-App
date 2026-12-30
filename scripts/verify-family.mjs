// Verifies a whole family on a REAL Supabase: two parents on their phones and
// the child on a tablet that already kept its own diary. Covers signing up,
// the team code, bringing the old diary along (also when it went to a trial team
// before), live updates, writing at the same moment, logging offline, closing the
// team, and an account that is removed.
//
// Needs a local Supabase (Docker): npx supabase start
// Usage: SUPABASE_KEY=<publishable key> node scripts/verify-family.mjs
//        (SUPABASE_URL defaults to http://127.0.0.1:54321; it makes accounts, so
//        never point it at the project the family uses)
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { chromium } from 'playwright'

const API = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321'
const KEY = process.env.SUPABASE_KEY
if (!KEY || !/127\.0\.0\.1|localhost/.test(API)) {
  console.error('Set SUPABASE_KEY to the publishable key of a LOCAL Supabase (npx supabase status).')
  process.exit(1)
}
const base = 'http://localhost:5198'
const results = []
const ok = (name, pass, extra = '') => {
  results.push(Boolean(pass))
  console.log(`${pass ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const until = async (test, ms = 8000) => {
  const end = Date.now() + ms
  let value = await test()
  while (!value && Date.now() < end) {
    await sleep(60)
    value = await test()
  }
  return value
}

let vite
const stop = () => {
  try {
    if (vite) process.kill(-vite.pid)
  } catch {
    /* already gone */
  }
  vite = null
}
process.on('exit', stop)
async function serve(keys) {
  stop()
  await until(() => fetch(base).then(() => false, () => true))
  vite = spawn('npx', ['vite', '--port', '5198', '--strictPort'], {
    env: { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '', ...keys },
    stdio: 'ignore',
    detached: true,
  })
  await until(() => fetch(base).then((r) => r.ok, () => false), 20_000)
}
const sql = (query) =>
  execFileSync('docker', ['exec', 'supabase_db_hero-fuel', 'psql', '-U', 'postgres', '-Atc', query], { encoding: 'utf8' }).trim()

const chrome = '/opt/pw-browsers/chromium'
const browser = await chromium.launch(fs.existsSync(chrome) ? { executablePath: chrome } : {})
const errors = []
async function device(name, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height } })
  const page = await ctx.newPage()
  page.setDefaultTimeout(12_000)
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
  return page
}
const open = async (page) => {
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__appStore && window.__appStore.getState().bootStatus !== 'booting')
}
const button = (page, name) => page.getByRole('button', { name }).first()
const state = (page) =>
  page.evaluate(() => {
    const s = window.__appStore.getState()
    const hero = s.familyProfiles.find((p) => p.role === 'hero')
    return {
      names: s.entries.map((e) => e.food_name).sort(),
      team: s.familyProfiles.map((p) => p.display_name).sort().join(','),
      hero: hero && { xp: hero.xp, coins: hero.coins, tokens: hero.game_tokens, gear: hero.gear, limit: Number(hero.daily_protein_limit), streak: hero.streak_current },
      badges: s.badges.filter((b) => b.profile_id === hero?.id).length, story: s.storyProgress.length, pending: s.outboxPending, foods: s.customFoods.map((f) => f.name),
    }
  })
const log = (page, food_name, extra = {}) =>
  page.evaluate(
    (input) => window.__appStore.getState().addEntry(input).then(() => null, (e) => String(e?.message ?? e)),
    { food_name, protein_grams: 0.5, meal_type: 'snack', source: 'manual', ...extra },
  )
/** XP and stars that this device handed out for its logs of today. */
const granted = (page) =>
  page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('hero-fuel-grants') ?? '{"grants":{}}').grants).reduce((n, g) => n + g.xp, 0))
const axe = fs.readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
/** Everyone can read it and hit it: axe rules, 48px targets, nothing off the side. */
async function usable(page, name) {
  await page.waitForTimeout(350) // entrance animation
  await page.evaluate(axe)
  const wrong = await page.evaluate(async () => {
    const run = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] })
    const small = [...document.querySelectorAll('main button, main a, form button, form input, button')]
      .map((el) => [el, el.getBoundingClientRect()])
      .filter(([, r]) => r.width > 0 && (r.width < 47.5 || r.height < 47.5))
      .map(([el, r]) => `${el.textContent.trim() || el.id} ${Math.round(r.width)}x${Math.round(r.height)}`)
    const wide = document.documentElement.scrollWidth > innerWidth ? ['scrolls sideways'] : []
    return [...run.violations.map((v) => `${v.id}: ${v.nodes[0].target}`), ...small, ...wide]
  })
  ok(`${name} is usable for everyone`, wrong.length === 0, wrong.join(' | '))
}
const day = (back) => new Date(Date.now() - back * 864e5).toLocaleDateString('sv')
const mail = (who) => `${who}.${Date.now()}@gezin-test.nl`

// --- 0. The tablet as it is now: its own diary, no shared database -----------
// Live updates start cold, as after a night without anybody in the app.
execFileSync('docker', ['restart', 'supabase_realtime_hero-fuel'], { stdio: 'ignore' })
await serve({})
const ipad = await device('ipad', 1194, 834)
await open(ipad)
await ipad.evaluate(async (days) => {
  const s = () => window.__appStore.getState()
  // Somebody tried the example first; that is not a diary.
  await s().startDemoMode('hero')
  await s().signOut()
  await s().signUp({ email: 'ouder@oud.nl', password: 'geheim123', displayName: 'Oude ouder', role: 'sidekick' })
  const code = await s().createFamily()
  s().clearFreshFamilyCode()
  await s().saveTeamMeal('Pastadag', [{ key: 'a', name: 'Pasta', per100: 0.4, perServing: 0.8, serving: 'bord', category: null, emoji: null, source: 'manual', amount: { kind: 'portion', qty: 1 } }])
  await s().addCustomFood({ name: 'Oma-koek', protein_per_100g: 1, protein_per_serving: 0.3, serving_description: '1 koek', category: 'Snacks' })
  await s().addEntry({ food_name: 'Door ouder', protein_grams: 1, meal_type: 'dinner', source: 'manual', date: days[2] })
  await s().signOut()
  await s().signUp({ email: 'held@oud.nl', password: 'geheim123', displayName: 'Oude held', role: 'hero' })
  await s().joinFamily(code)
  for (const [i, date] of days.entries()) await s().addEntry({ food_name: `Oud ${i}`, protein_grams: 0.5, meal_type: 'lunch', source: 'library', date })
  await s().updateProfile(s().myProfile.id, { daily_protein_limit: 7.5, coins: 500, xp: 1200, avatar_level: 9 })
  await s().buyItem('pet_draak')
  await s().drinkPotion()
  await s().finishFlight({ rows: [{ season_id: 's2', chapter_id: 'c1', level_id: 'm1', completed_at: new Date().toISOString(), stars_earned: 3, bolts_found: [1, 2], attempts: 2, best_time_ms: 61000 }], coins: 10, xp: 20, badges: [], playSeconds: 60 })
}, [day(40), day(12), day(3), day(1), day(0)])
const old = await state(ipad)
ok('the tablet has its own diary', old.names.length === 6 && old.hero.coins > 0, `${old.names.length} logs, ${old.hero.xp} xp, ${old.hero.coins} stars`)

// Half of it went to a team that somebody made to try things out.
const trial = createClient(API, KEY, { auth: { persistSession: false } })
await trial.auth.signUp({ email: mail('proef'), password: 'geheim123', options: { data: { display_name: 'Proef', role: 'sidekick' } } })
await trial.rpc('create_family')
const half = (await ipad.evaluate(() => window.__appStore.getState().entries)).slice(0, 3).map((e) => ({ ...e, by: 'hero' }))
const tested = await trial.rpc('import_entries', { rows: half })
ok('a trial team already has half of that diary', tested.data === 3, tested.error?.message ?? `${tested.data} logs`)

// One parent had tried it on a phone as well: a diary without a child in it.
const papa = await device('papa', 390, 844)
await open(papa)
await papa.evaluate(async (date) => {
  const s = () => window.__appStore.getState()
  await s().signUp({ email: 'papa@oud.nl', password: 'geheim123', displayName: 'Papa', role: 'sidekick' })
  await s().createFamily()
  s().clearFreshFamilyCode()
  await s().addEntry({ food_name: 'Van papa zijn telefoon', protein_grams: 0.7, meal_type: 'dinner', source: 'manual', date })
}, day(1))

// --- 1. The shared version arrives on the same tablet -------------------------
for (const page of [ipad, papa]) await page.goto('about:blank') // or the dev server reloads them on its own
await serve({ VITE_SUPABASE_URL: API, VITE_SUPABASE_ANON_KEY: KEY })
await open(ipad)
ok('the tablet says the diary is still there', await ipad.getByText(/je dagboek is er nog/i).isVisible())
await ipad.screenshot({ path: 'test-results/70-family-splash.png' })
await usable(ipad, 'the start screen')

// --- 2. First parent starts the team on a phone --------------------------------
await open(papa)
const papaMail = mail('papa')
await button(papa, /start missie/i).click()
await button(papa, /nieuw team starten/i).click()
await papa.getByLabel(/hoe heet je/i).fill('Papa')
await papa.getByLabel(/e-mail/i).fill(papaMail)
await papa.getByLabel(/wachtwoord/i).fill('geheim123')
await button(papa, /account maken/i).click()
const code = await papa.evaluate(async () => {
  while (!window.__appStore.getState().freshFamilyCode) await new Promise((r) => setTimeout(r, 50))
  return window.__appStore.getState().freshFamilyCode
})
ok('a parent starts the team and gets a code', /^\d{6}$/.test(code))
ok('the phone says its diary waits for the child', await papa.getByText(/zodra je held erbij is/i).isVisible())
await button(papa, /naar jullie basis/i).click()

// --- 3. The child joins on the tablet and brings everything along ----------------
await button(ipad, /start missie/i).click()
await button(ipad, /join met teamcode/i).click()
await ipad.getByLabel(/hoe heet jij/i).fill('Held')
await ipad.getByLabel(/teamcode/i).fill(code)
await ipad.getByLabel(/e-mail/i).fill(mail('held'))
await ipad.getByLabel(/wachtwoord/i).fill('geheim123')
await ipad.screenshot({ path: 'test-results/71-family-join.png' })
await usable(ipad, 'joining')
await button(ipad, /^join!$/i).click()
await ipad.waitForSelector('text=/neem je alles mee/i')
await ipad.screenshot({ path: 'test-results/72-family-bring.png' })
await button(ipad, /alles meenemen/i).click()
await ipad.waitForSelector('text=/alles is over/i', { timeout: 30_000 })
await ipad.screenshot({ path: 'test-results/73-family-done.png' })
await usable(ipad, 'the done screen')
await button(ipad, /naar jullie basis/i).click()
await ipad.waitForSelector('text=/brandstof vandaag/i')
const moved = await state(ipad)
ok('every old log is in the family, the example stays out', moved.names.join() === old.names.join(), moved.names.join(', '))
const trialNow = (await trial.from('food_entries').select('id, food_name')).data ?? []
ok('the trial team keeps its own copy', trialNow.length === 3 && half.every((e) => trialNow.some((t) => t.id === e.id && t.food_name === e.food_name)), `${trialNow.length} logs`)
ok('stars, level, budget and gear came along',
  moved.hero.xp >= old.hero.xp && moved.hero.coins >= old.hero.coins && moved.hero.limit === 7.5 && moved.hero.gear.owned.includes('pet_draak') && moved.hero.gear.equipped.pet === 'pet_draak',
  `${old.hero.xp} → ${moved.hero.xp} xp, ${old.hero.coins} → ${moved.hero.coins} stars, budget ${moved.hero.limit}`)
ok('today\'s drink, cards, game levels, own products and named meals too',
  moved.hero.gear.daily.potionsTaken === 1 && moved.badges >= old.badges && moved.story === 1 && moved.foods.includes('Oma-koek') && JSON.stringify(moved.hero.gear.meals ?? []).includes('Pastadag'),
  `${old.badges} → ${moved.badges} cards`)
ok('the child gets no pile of old cards to click away', await ipad.evaluate(() => window.__appStore.getState().badgeQueue.length === 0))
ok('the other parent of the log is kept', sql(`select p.role from food_entries e join profiles p on p.id = e.logged_by where e.food_name = 'Door ouder' order by e.created_at desc limit 1`) === 'sidekick')
ok('the old diary itself is still on the tablet', (await ipad.evaluate(() => new Promise((res) => {
  const r = indexedDB.open('hero-fuel-local')
  r.onsuccess = () => { const q = r.result.transaction('entries').objectStore('entries').count(); q.onsuccess = () => { r.result.close(); res(q.result) } }
}))) >= 6)
await open(ipad)
ok('it is offered only once', await until(() => ipad.getByText(/brandstof vandaag/i).isVisible()))
ok('the first parent sees it without doing anything', await until(async () => (await state(papa)).names.length === 6), `${(await state(papa)).names.length} logs`)

await papa.waitForSelector('text=/neem je alles mee/i')
ok('the phone asks as soon as the child is there, and warns for doubles', await until(() => papa.getByText(/op 1 dag staan er ook al logs/i).isVisible()))
await papa.screenshot({ path: 'test-results/76-family-phone.png' })
await usable(papa, 'bringing the diary along, on a phone')
await button(papa, /alles meenemen/i).click()
await papa.waitForSelector('text=/alles is over/i')
await button(papa, /naar jullie basis/i).click()
const both = await state(papa)
ok('the log of the phone is added, the hero keeps everything',
  both.names.length === 7 && both.names.includes('Van papa zijn telefoon') && both.hero.xp >= moved.hero.xp && both.hero.limit === 7.5 && both.hero.gear.owned.includes('pet_draak'),
  `${both.names.length} logs, ${moved.hero.xp} → ${both.hero.xp} xp`)
await until(async () => (await state(ipad)).names.length === 7)

// --- 4. The second parent, first with a typing mistake ---------------------------
const mama = await device('mama', 390, 844)
await open(mama)
await button(mama, /start missie/i).click()
await button(mama, /join met teamcode/i).click()
await mama.getByRole('radio', { name: /sidekick/i }).click()
await mama.getByLabel(/hoe heet je/i).fill('Mama')
await mama.getByLabel(/teamcode/i).fill(code === '111111' ? '222222' : '111111')
await mama.getByLabel(/e-mail/i).fill(mail('mama'))
await mama.getByLabel(/wachtwoord/i).fill('geheim123')
await button(mama, /^join!$/i).click()
ok('a wrong code is explained', await until(() => mama.getByRole('alert').filter({ hasText: /teamcode klopt niet/i }).isVisible()))
await mama.getByLabel(/teamcode/i).fill(code)
await button(mama, /join met teamcode/i).click()
ok('the second parent is in with everything there', await until(async () => (await state(mama)).names.length === 7))
const team = 'Held,Mama,Papa'
ok('everyone sees the same team', await until(async () => (await Promise.all([papa, mama, ipad].map(state))).every((s) => s.team === team)), team)

// --- 5. Live, in every direction ---------------------------------------------------
await sleep(1500) // lines are open
const all = [papa, mama, ipad]
const seenBy = async (pages, name, there = true) => {
  const start = Date.now()
  const seen = await until(async () => (await Promise.all(pages.map(state))).every((s) => s.names.includes(name) === there))
  return { seen, ms: Date.now() - start }
}
await log(ipad, 'Van de tablet')
let r = await seenBy([papa, mama], 'Van de tablet')
ok('a log of the child is on both phones', r.seen, `${r.ms} ms`)
await log(mama, 'Van mama', { meal_type: 'dinner' })
r = await seenBy([papa, ipad], 'Van mama')
ok('a log of a parent is on the tablet and the other phone', r.seen, `${r.ms} ms`)
await papa.evaluate(() => {
  const s = window.__appStore.getState()
  return s.updateEntry(s.entries.find((e) => e.food_name === 'Van mama').id, { food_name: 'Van mama, verbeterd' })
})
r = await seenBy(all, 'Van mama, verbeterd')
ok('a correction arrives everywhere', r.seen, `${r.ms} ms`)
await papa.evaluate(() => {
  const s = window.__appStore.getState()
  return s.removeEntries([s.entries.find((e) => e.food_name === 'Van mama, verbeterd').id])
})
r = await seenBy(all, 'Van mama, verbeterd', false)
ok('a removed log is gone everywhere', r.seen, `${r.ms} ms`)

await mama.evaluate(() => window.__appStore.getState().addCustomFood({ name: 'Nieuwe pasta', protein_per_100g: 0.4, protein_per_serving: 0.5, serving_description: '1 bord', category: 'Overig' }))
ok('a product that one parent adds is on the tablet too', await until(async () => (await state(ipad)).foods.includes('Nieuwe pasta')))

// --- 6. Everybody at the same moment --------------------------------------------------
const same = async () => {
  const s = await Promise.all(all.map(state))
  const [a, ...rest] = s.map(({ names, hero }) => JSON.stringify([names, hero.xp, hero.coins, hero.tokens, hero.gear.daily.potionsTaken]))
  return s.every((x) => x.pending === 0) && rest.every((x) => x === a)
}
await until(same)
const xpBefore = (await state(ipad)).hero.xp
const grantsBefore = (await Promise.all(all.map(granted))).reduce((a, b) => a + b, 0)
await Promise.all(all.map(async (page, i) => {
  for (let n = 0; n < 4; n++) await log(page, `Tegelijk ${i}-${n}`)
}))
ok('twelve logs at the same moment: all three show the same', await until(same, 15_000))
const now = await state(ipad)
const grants = (await Promise.all(all.map(granted))).reduce((a, b) => a + b, 0) - grantsBefore
ok('and every point of all three is counted', now.names.filter((x) => x.startsWith('Tegelijk')).length === 12 && now.hero.xp - xpBefore === grants, `+${now.hero.xp - xpBefore} xp of ${grants}`)

// --- 7. A parent without internet while the child plays --------------------------------
await papa.context().setOffline(true)
const start = await state(papa)
await log(papa, 'In de tunnel', { meal_type: 'lunch' })
await papa.evaluate(() => window.__appStore.getState().drinkPotion())
ok('offline the parent just carries on', (await state(papa)).names.includes('In de tunnel') && (await state(papa)).pending > 0, `${(await state(papa)).pending} waiting`)
await ipad.evaluate(async () => {
  const s = window.__appStore.getState()
  await s.finishFlight({ rows: [], coins: 40, xp: 30, badges: [], playSeconds: 90 })
  await s.equipItem('cape', 'cape_geel')
})
const lonely = await state(papa)
await papa.reload().catch(() => undefined) // the dev server cannot be reached offline; the app itself is tested in verify-pwa
await papa.context().setOffline(false)
await open(papa)
ok('back online it all comes together', await until(same, 15_000))
const end = await state(mama)
ok('nothing of either side is lost',
  end.names.includes('In de tunnel') && end.hero.gear.daily.potionsTaken === 2 && end.hero.gear.equipped.cape === 'cape_geel' && end.hero.gear.equipped.pet === 'pet_draak' && end.hero.xp === lonely.hero.xp + 30,
  `drinks ${start.hero.gear.daily.potionsTaken} → ${end.hero.gear.daily.potionsTaken}, xp ${lonely.hero.xp} + 30 = ${end.hero.xp}`)

// --- 8. The live line breaks and nobody touches the app ----------------------------------------
const realtime = (what) => execFileSync('docker', [what, 'supabase_realtime_hero-fuel'], { stdio: 'ignore' })
realtime('kill')
await log(ipad, 'Terwijl de lijn weg was')
await sleep(1500)
const missed = !(await state(mama)).names.includes('Terwijl de lijn weg was')
realtime('start')
const waited = Date.now()
const caught = await until(async () => (await state(mama)).names.includes('Terwijl de lijn weg was'), 45_000)
ok('a phone that lost its line catches up by itself', missed && caught, `${missed ? 'missed at first' : 'never missed'}, ${Date.now() - waited} ms after the server was back`)

// --- 9. The door closes ----------------------------------------------------------------------
await papa.evaluate(() => (location.hash = '#/settings'))
await papa.waitForSelector(`text=${code}`)
ok('settings show how long the code works', await papa.getByText(/werkt tot/i).isVisible())
await papa.screenshot({ path: 'test-results/74-family-code.png', fullPage: true })
sql(`update families set code_expires_at = now() - interval '1 minute' where family_code = '${code}'`)
await open(papa)
await papa.evaluate(() => (location.hash = '#/settings'))
await papa.waitForSelector('text=/op slot/i')
await papa.screenshot({ path: 'test-results/75-family-closed.png', fullPage: true })
await usable(papa, 'the team in Settings')
const stranger = createClient(API, KEY, { auth: { persistSession: false } })
await stranger.auth.signUp({ email: mail('vreemde'), password: 'geheim123', options: { data: { display_name: 'Vreemde', role: 'sidekick' } } })
const tried = await stranger.rpc('join_family', { code })
const peek = await stranger.from('food_entries').select()
const visitor = await createClient(API, KEY, { auth: { persistSession: false } }).from('food_entries').select()
ok('what a visitor hears is what the outbox keeps waiting for', /permission denied for/.test(visitor.error?.message), visitor.error?.message)
ok('a stranger gets in nowhere', tried.data === null && peek.data?.length === 0 && visitor.error?.code === '42501', `code ${tried.data}, ${peek.data?.length} rows, visitor ${visitor.error?.code}`)
await button(papa, /nieuwe teamcode maken/i).click()
const fresh = await until(() => papa.evaluate((o) => {
  const f = window.__appStore.getState().family
  return f.family_code !== o && f.family_code
}, code))
ok('a parent opens the team again with a new code', /^\d{6}$/.test(fresh) && (await papa.getByText(fresh).isVisible()))

// --- 10. A parent takes another phone ------------------------------------------------------------
const phone2 = await device('papa 2', 390, 844)
await open(phone2)
await button(phone2, /start missie/i).click()
await button(phone2, /ik heb al een account/i).click()
await phone2.getByLabel(/e-mail/i).fill(papaMail)
await phone2.getByLabel(/wachtwoord/i).fill('geheim123')
await button(phone2, /inloggen/i).click()
ok('signing in on another phone needs no code', await until(async () => (await state(phone2)).names.length === (await state(mama)).names.length))

// --- 11. The sign-in expires while a log is still waiting ----------------------------------------
await phone2.context().setOffline(true)
await log(phone2, 'Wacht op inloggen')
await sleep(300)
const waiting = await state(phone2)
await phone2.goto('about:blank').catch(() => undefined)
await phone2.context().setOffline(false)
await phone2.addInitScript(() => {
  if (sessionStorage.getItem('spoiled')) return
  for (const key of Object.keys(localStorage).filter((k) => /auth-token$/.test(k))) {
    const s = JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key, JSON.stringify({ ...s, expires_at: 1, refresh_token: 'weg' }))
    sessionStorage.setItem('spoiled', '1')
  }
})
await open(phone2)
await sleep(1500)
await phone2.evaluate(() => window.__appStore.getState().refreshOutbox())
const kept = await phone2.evaluate(() => ({ boot: window.__appStore.getState().bootStatus, pending: window.__appStore.getState().outboxPending }))
ok('an expired sign-in never costs a log', waiting.pending > 0 && kept.pending >= waiting.pending, `${waiting.pending} waiting, then ${kept.pending} (${kept.boot})`)
await phone2.evaluate((email) => window.__appStore.getState().signIn(email, 'geheim123'), papaMail)
r = await seenBy([mama, ipad], 'Wacht op inloggen')
ok('after signing in again it arrives', r.seen, `${r.ms} ms`)

// --- 12. An account is removed: what it logged stays ----------------------------------------------
await log(mama, 'Laatste van mama')
await seenBy([papa, ipad], 'Laatste van mama')
const mamaId = await mama.evaluate(() => window.__appStore.getState().myProfile.id)
await mama.goto('about:blank')
const had = (await state(ipad)).names
const hers = Number(sql(`select count(*) from food_entries where logged_by = '${mamaId}'`))
sql(`delete from auth.users where id = '${mamaId}'`)
for (const page of [papa, ipad]) await open(page)
const left = await Promise.all([papa, ipad].map(state))
ok('a removed account takes no log with it', hers > 0 && left.every((s) => s.names.join() === had.join()), `${hers} logs of that account, ${had.length} before, ${left.map((s) => s.names.length).join(' and ')} after`)
ok('and the team is one smaller', left.every((s) => s.team === 'Held,Papa'), left[0].team)
await papa.evaluate(() => (location.hash = '#/hq'))
ok('parents still see it in the list of today', await until(() => papa.getByText('Laatste van mama').first().isVisible()))
await papa.getByText('Laatste van mama').first().scrollIntoViewIfNeeded()
await papa.screenshot({ path: 'test-results/76-family-account-gone.png' })
await usable(papa, 'HQ after that')

ok('no page errors', errors.length === 0, errors.join(' | '))
await browser.close()
stop()
const failed = results.filter((x) => !x).length
console.log(`\n${results.length - failed}/${results.length} family checks passed`)
process.exit(failed ? 1 : 0)
