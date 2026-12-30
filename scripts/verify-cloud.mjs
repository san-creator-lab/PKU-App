// Verifies logging on the hosted (Supabase) backend without a real project:
// the browser talks to an in-memory stand-in for the REST and auth API that can
// go down at will. Covers opening the app without internet, logging meanwhile,
// and delivery afterwards.
// Usage: node scripts/verify-cloud.mjs   (starts its own dev server)
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { chromium } from 'playwright'

const API = 'http://cloud.test'
const base = 'http://localhost:5199'
const results = []
const ok = (name, pass, extra = '') => {
  results.push(pass)
  console.log(`${pass ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
}

const vite = spawn('npx', ['vite', '--port', '5199', '--strictPort'], {
  env: { ...process.env, VITE_SUPABASE_URL: API, VITE_SUPABASE_ANON_KEY: 'test-key' },
  stdio: 'ignore',
  detached: true,
})
const stop = () => {
  try {
    process.kill(-vite.pid)
  } catch {
    /* already gone */
  }
}
process.on('exit', stop)
for (let i = 0; i < 60; i++) {
  if (await fetch(base).then((r) => r.ok, () => false)) break
  await new Promise((r) => setTimeout(r, 250))
}

// --- in-memory database ------------------------------------------------------
const iso = () => new Date().toISOString().replace('Z', `${String(tick++ % 1000).padStart(3, '0')}+00:00`)
let tick = 0
const profile = (id, role, name) => ({
  id, family_id: 'fam', role, display_name: name, avatar_level: 1, xp: 0, coins: 0, game_tokens: 0,
  streak_current: 0, streak_best: 0, streak_shields: 1, streak_last_date: null, shields_refilled_on: null,
  daily_protein_limit: 8, language: 'nl', gear: {}, created_at: iso(), updated_at: iso(),
})
const tables = {
  profiles: [profile('hero', 'hero', 'Max'), profile('papa', 'sidekick', 'Papa')],
  families: [{ id: 'fam', family_code: '123456', created_at: iso() }],
  food_entries: [], foods: [], custom_foods: [], badges: [], weekly_challenges: [], story_progress: [],
}
let up = true
/** Answers with this status instead, for urls that contain the text. */
let fault = null
/** What the app asked of the sign-in server. */
const asked = []

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
function session(seconds) {
  const exp = Math.floor(Date.now() / 1000) + seconds
  return {
    access_token: `${b64({ alg: 'HS256' })}.${b64({ sub: 'hero', exp })}.x`, token_type: 'bearer',
    expires_in: seconds, expires_at: exp, refresh_token: 'refresh',
    user: { id: 'hero', email: 'held@test.nl', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: iso() },
  }
}
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }

async function api(route) {
  const req = route.request()
  if (!up) return route.abort('internetdisconnected')
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors })
  if (req.url().includes('/auth/v1/')) asked.push(req.url().split('/auth/v1/')[1])
  if (fault && req.url().includes(fault.at)) return route.fulfill({ status: fault.status, headers: cors, json: { message: 'no' } })
  const url = new URL(req.url())
  const json = (body, status = 200) => route.fulfill({ status, headers: cors, json: body })
  if (url.pathname.startsWith('/auth/v1/token')) {
    return json(session(3600))
  }
  if (url.pathname.startsWith('/auth/v1')) return json(session(3600).user)
  const table = url.pathname.split('/').pop()
  const rows = tables[table]
  if (!rows) return json({ message: `no table ${table}` }, 404)
  const match = (row) =>
    [...url.searchParams].every(([col, v]) => {
      const f = /^(eq|gte|lte)\.(.*)$/.exec(v)
      if (!f || !(col in row)) return true
      return f[1] === 'eq' ? String(row[col]) === f[2] : f[1] === 'gte' ? row[col] >= f[2] : row[col] <= f[2]
    })
  const single = (req.headers().accept ?? '').includes('vnd.pgrst.object')
  const reply = (list) => json(single ? (list[0] ?? null) : list, list.length || !single ? 200 : 406)
  if (req.method() === 'GET') {
    // like the real server: never more than 1000 rows, and no word about the rest
    const start = Number(url.searchParams.get('offset') ?? 0)
    const most = Math.min(1000, Number(url.searchParams.get('limit') ?? 1000))
    return reply(rows.filter(match).slice(start, start + most))
  }
  if (req.method() === 'PATCH') {
    const hit = rows.filter(match)
    for (const row of hit) Object.assign(row, req.postDataJSON(), { updated_at: iso() })
    return reply(hit)
  }
  if (req.method() === 'DELETE') {
    tables[table] = rows.filter((r) => !match(r))
    return json([])
  }
  const data = [req.postDataJSON()].flat()
  const keys = url.searchParams.get('on_conflict')?.split(',')
  const saved = data.map((d) => {
    const old = keys && rows.find((r) => keys.every((k) => r[k] === d[k]))
    if (old) return Object.assign(old, d)
    const row = { id: crypto.randomUUID(), created_at: iso(), updated_at: iso(), ...d }
    rows.push(row)
    return row
  })
  return reply(saved)
}

// --- browser -----------------------------------------------------------------
const chrome = '/opt/pw-browsers/chromium'
const browser = await chromium.launch(fs.existsSync(chrome) ? { executablePath: chrome } : {})
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
await ctx.route(`${API}/**`, api)
await ctx.addInitScript(() => {
  Object.defineProperty(navigator, 'onLine', { get: () => localStorage.getItem('test-offline') !== '1' })
})
const page = await ctx.newPage()
page.setDefaultTimeout(12000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const reload = async () => {
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('text=/brandstof vandaag|start missie/i')
}
const log = (name, grams) =>
  page.evaluate(([food_name, protein_grams]) =>
    window.__appStore.getState().addEntry({ food_name, protein_grams, meal_type: 'lunch', source: 'manual' }).then(() => null, (e) => String(e?.message ?? e)),
  [name, grams])
const shown = () => page.evaluate(() => window.__appStore.getState().entries.map((e) => e.food_name).sort().join(','))
const stored = () => tables.food_entries.map((e) => e.food_name).sort().join(',')
const settle = async (test, seconds = 5) => {
  for (let i = 0; i < seconds * 10 && !(await test()); i++) await page.waitForTimeout(100)
  return test()
}

await page.goto(base, { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__appStore)
await page.evaluate(() => window.__appStore.getState().signIn('held@test.nl', 'geheim123'))
await page.waitForSelector('text=/brandstof vandaag/i')
ok('hero signs in on the hosted backend', true)
await log('Appel', 0.4)
ok('a log is stored', stored() === 'Appel', stored())
await page.waitForTimeout(500) // the device copy is written a moment later

// 1. The network dies while the device still believes it is online.
up = false
const err = await log('Rijstwafel', 0.5)
ok('dead network: the log stays on screen and waits', err === null && (await shown()) === 'Appel,Rijstwafel', `${err ?? 'no error'}; ${await shown()}`)
await page.waitForTimeout(400)

// 2. The app is closed and opened again, without internet.
await page.evaluate(() => localStorage.setItem('test-offline', '1'))
await reload()
ok('opens without internet, with today still there', (await shown()) === 'Appel,Rijstwafel', await shown())
await log('Banaan', 1.3)
ok('logging without internet works', (await shown()) === 'Appel,Banaan,Rijstwafel', await shown())
ok('waiting logs are announced', await page.getByText(/offline/i).first().isVisible())
await page.waitForTimeout(400)
await page.screenshot({ path: 'test-results/60-cloud-offline.png' })

// 3. Back online: everything is delivered once, in one place.
up = true
await page.evaluate(() => localStorage.removeItem('test-offline'))
tables.food_entries.push({
  ...tables.food_entries[0], id: 'other', client_id: 'other', logged_by: 'papa', food_name: 'Door papa gelogd', created_at: iso(),
})
await page.evaluate(() => window.dispatchEvent(new Event('online')))
const all = 'Appel,Banaan,Door papa gelogd,Rijstwafel'
ok('waiting logs are delivered exactly once', await settle(() => stored() === all), stored())
ok('logs of the other device arrive too', await settle(async () => (await shown()) === all), await shown())
ok('nothing left waiting', await settle(() => page.evaluate(() => window.__appStore.getState().outboxPending === 0)))
const coins = await page.evaluate(() => window.__appStore.getState().familyProfiles.find((p) => p.role === 'hero').coins)
ok('stars earned offline reach the database', await settle(() => tables.profiles[0].coins === coins && coins > 0), `${tables.profiles[0].coins} / ${coins}`)

await page.waitForTimeout(500) // the device copy again

// 4. A token that has run out and a network that only looks alive: the
// Supabase client keeps trying for half a minute, the app must not wait for it.
up = false
await page.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))
  const s = JSON.parse(localStorage.getItem(key))
  s.expires_at = Math.floor(Date.now() / 1000) - 60
  localStorage.setItem(key, JSON.stringify(s))
})
const started = Date.now()
await page.reload({ waitUntil: 'domcontentloaded' })
const opened = await page.waitForSelector('text=/brandstof vandaag/i', { timeout: 20000 }).then(() => true, () => false)
ok('opens quickly with an old token and a dead network', opened && Date.now() - started < 9000 && (await shown()) === all, `${Date.now() - started} ms; ${await shown()}`)
up = true
await reload()
ok('and picks up again once the network is back', await settle(async () => (await log('Druiven', 0.2)) === null && stored().includes('Druiven')), stored())

// 5. A whole year of logs: more than the server gives in one go.
const today = new Date()
const dayOf = (back) => new Date(today.getTime() - back * 864e5).toLocaleDateString('sv')
const before = tables.food_entries.length
for (let i = 0; i < 2300; i++) {
  tables.food_entries.push({ ...tables.food_entries[0], id: `old-${i}`, client_id: `old-${i}`, food_name: `Oud ${i}`, date: dayOf(61 + (i % 300)) })
}
const year = () => page.evaluate(([from, to]) =>
  window.__appStore.getState().loadEntries(from, to).then((r) => ({ live: r.live, n: r.entries.length })), [dayOf(364), dayOf(0)])
const full = await year()
ok('a busy year is exported to the last row', full.live && full.n === before + 2300, JSON.stringify(full))
up = false
const local = await year()
ok('without a network the export says so and uses what is here', !local.live && local.n === before, JSON.stringify(local))
up = true

// 6. Whoever signed in stays signed in; a server in trouble never asks for the password.
const status = () => page.evaluate(() => window.__appStore.getState().bootStatus)
const open = () => page.reload({ waitUntil: 'domcontentloaded' }).then(() => page.waitForFunction(() => window.__appStore?.getState().bootStatus !== 'booting'))
const oldKey = () => page.evaluate(() => {
  const k = Object.keys(localStorage).find((key) => key.endsWith('-auth-token'))
  localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), expires_at: 1 }))
})
await oldKey()
await open()
ok('still signed in after hours, without a password', (await status()) === 'ready' && asked.at(-1).includes('refresh_token'), asked.at(-1))
fault = { at: '/rest/v1/food_entries', status: 503 }
const busy = await log('Peer', 0.5)
ok('a log during a busy server stays and waits', busy === null && (await shown()).includes('Peer') && !stored().includes('Peer'), String(busy))
fault = null
await page.evaluate(() => window.__appStore.getState().refresh())
ok('and is delivered afterwards', await settle(() => stored().includes('Peer')))
await page.waitForTimeout(500)
for (const [at, code] of [['/rest/v1/profiles', 500], ['/rest/v1/custom_foods', 404]]) {
  fault = { at, status: code }
  await open()
  ok(`opens with the copy when the server answers ${code}`, (await status()) === 'ready', await status())
}
await oldKey()
fault = { at: '/auth/v1/token', status: 429 }
await open()
ok('too many requests does not sign anyone out', (await status()) === 'ready' && (await page.evaluate(() => Object.keys(localStorage).some((k) => k.endsWith('-auth-token')))), await status())
fault = null
await open()
await page.evaluate(() => new Promise((done) => {
  indexedDB.open('hero-fuel-snapshot').onsuccess = (e) => {
    const t = e.target.result.transaction('last', 'readwrite')
    t.objectStore('last').clear()
    t.oncomplete = done
  }
}))
fault = { at: '/rest/v1/profiles', status: 503 }
await open()
ok('without a copy it waits, and says you are still signed in', (await page.getByText(/je bent nog gewoon aangemeld/i).isVisible()) && (await status()) === 'waiting', await status())
fault = null
await page.getByRole('button', { name: /probeer nu/i }).click()
ok('and opens as soon as it can', await settle(async () => (await status()) === 'ready'), await status())

// 7. Signing out: this device only, and it removes the copy.
await page.evaluate(() => window.__appStore.getState().signOut())
await page.waitForSelector('text=/start missie/i')
await page.evaluate(() => localStorage.setItem('test-offline', '1'))
await reload()
ok('signing out leaves the other devices alone', asked.some((a) => a === 'logout?scope=local'), asked.filter((a) => a.startsWith('logout')).join())
ok('after signing out nothing of the family is left to open', await page.getByText(/start missie/i).first().isVisible())

await page.evaluate(() => localStorage.removeItem('test-offline'))
await open()
await page.evaluate(() => window.__appStore.getState().signIn('held@test.nl', 'geheim123'))
up = false
await page.evaluate(() => window.__appStore.getState().signOut())
up = true
await open()
ok('signing out without internet holds too', (await status()) === 'signedOut', await status())

ok('no page errors', errors.length === 0, errors.join(' | '))
await browser.close()
stop()
const failed = results.filter((r) => !r).length
console.log(`\n${results.length - failed}/${results.length} hosted logging checks passed`)
process.exit(failed ? 1 : 0)
