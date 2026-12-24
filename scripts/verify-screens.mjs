// Every screen, as the child and as a parent, on a phone and on a tablet:
// axe rules, touch targets, text size, sideways scrolling, Tab order with a
// visible ring, no "eiwit"/"gram" for the child, and the right menu.
// Usage: node scripts/verify-screens.mjs [baseUrl]   (needs npm run dev)
import { existsSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const base = process.argv[2] ?? 'http://localhost:5173'
const axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
const PHONE = { width: 390, height: 844 }
const TABLET = { width: 1194, height: 834 }
const SMALL_TABLET = { width: 1024, height: 768 }

const CHILD = [
  '/', '/add', '/add?tab=manual', '/library', '/badges', '/avatar', '/shop', '/schrift', '/scan',
  '/strip', '/strip/ch1-l1', '/strip/album', '/game', '/game/jump',
]
const PARENT = ['/', '/hq', '/hq/log', '/hq/scan', '/hq/history', '/hq/history > Dagboek exporteren', '/settings', '/settings?section=meldingen']
/** 'route > name' also presses a button there: the sheet it opens is a screen too. */
const PRESS = ' > '
/** Games fill the screen; the menu is for the diary. */
const FULLSCREEN = /^\/(game|strip\/ch|vlucht)/
/** The phone needs the whole height here; these have their own way back. */
const NO_BOTTOM_MENU = /^\/(hq\/)?(scan|strip)/
/** A tablet shows these inside the hero screen. */
const JOINED = { '/badges': /^#\/avatar/, '/shop': /^#\/avatar/ }

let passed = 0
const failed = []
const check = (where, name, problems) => {
  if (problems.length === 0) passed++
  else failed.push(`❌ ${where} — ${name}: ${[...new Set(problems)].slice(0, 6).join(' | ')}`)
}

const chrome = '/opt/pw-browsers/chromium'
const browser = await chromium.launch(existsSync(chrome) ? { executablePath: chrome } : {})

async function walk(role, viewport, routes) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() =>
    localStorage.setItem('hero-fuel-morning-report-date', new Date().toLocaleDateString('sv')),
  )
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.evaluate((r) => window.__appStore.getState().startDemoMode(r), role)
  await page.waitForTimeout(700)

  for (const step of routes) {
    const [route, press] = step.split(PRESS)
    const where = `${role} ${viewport.width}px ${step}`
    await page.goto(`${base}/#${route}`)
    await page.waitForTimeout(600)
    const hash = await page.evaluate(() => location.hash)
    const joined = viewport.width >= 1024 && JOINED[route]?.test(hash)
    check(where, 'route exists', hash === `#${route}` || joined ? [] : [`sent to ${hash}`])

    if (press) {
      await page.getByRole('button', { name: press }).click()
      await page.getByRole('dialog').waitFor()
      await page.waitForTimeout(500)
    }
    await page.evaluate(axe)
    const seen = await page.evaluate(async () => {
      const run = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] })
      const rules = run.violations.map((v) => `${v.id} ×${v.nodes.length} ${v.nodes[0].target.join(' ').slice(-70)}`)

      const shown = (e) => {
        const c = getComputedStyle(e)
        return e.getClientRects().length > 0 && c.visibility !== 'hidden' && c.opacity !== '0'
      }
      const label = (e) => (e.getAttribute('aria-label') || e.textContent || e.id).trim().slice(0, 30)
      const small = [...document.querySelectorAll('button,a[href],input,select,textarea')]
        .filter((e) => shown(e) && e.type !== 'file' && !e.closest('[aria-hidden=true]'))
        .filter((e) => {
          const own = e.getBoundingClientRect()
          if (own.width <= 1) return false // visually hidden, its label is the target
          const around = e.closest('label')?.getBoundingClientRect().height ?? 0
          const after = getComputedStyle(e, '::after')
          const grown = after.position === 'absolute' ? own.height - parseFloat(after.top || 0) - parseFloat(after.bottom || 0) : 0
          return Math.max(own.height, around, grown || 0) < 47.5
        })
        .map((e) => `${label(e)} ${Math.round(e.getBoundingClientRect().height)}px`)

      const tiny = []
      const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      for (let n = words.nextNode(); n; n = words.nextNode()) {
        const e = n.parentElement
        if (!n.data.trim() || !e || e.closest('svg,script,style') || !shown(e)) continue
        const size = parseFloat(getComputedStyle(e).fontSize)
        if (size < 10.9) tiny.push(`"${n.data.trim().slice(0, 24)}" ${size}px`)
      }
      const nav = [...document.querySelectorAll('nav')]
        .filter((n) => shown(n) && /fixed|sticky/.test(getComputedStyle(n).position))
        .map((n) => n.getBoundingClientRect())
      return {
        rules,
        small,
        tiny,
        wide: document.documentElement.scrollWidth - innerWidth,
        rail: nav.some((r) => r.height > innerHeight * 0.8 && r.width < 200),
        bottom: nav.some((r) => r.width > innerWidth * 0.8 && r.bottom > innerHeight - 40),
        text: `${document.body.innerText} ${[...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join(' ')}`,
      }
    })
    check(where, 'axe', seen.rules)
    check(where, 'touch targets ≥ 48px', seen.small)
    check(where, 'text ≥ 11px', seen.tiny)
    check(where, 'no sideways scrolling', seen.wide > 1 ? [`${seen.wide}px too wide`] : [])
    if (!FULLSCREEN.test(route)) {
      const tablet = viewport.width >= 1024
      const bottom = !tablet && !NO_BOTTOM_MENU.test(route)
      check(where, 'right menu', seen.rail === tablet && seen.bottom === bottom ? [] : [`rail ${seen.rail}, bottom ${seen.bottom}`])
    }
    if (role === 'hero') {
      // what a portion weighs ("1 appel (150 g)") is fine, what is in it is not;
      // "Eiwitarm brood" is the name on the bag
      check(where, 'child language', seen.text.match(/[^.\n]{0,20}\b(eiwit(?!arm)\w*|prote[ïi]ne|phe|\d+ ?mg|\d+,\d+ ?g(ram)?)\b[^.\n]{0,12}/gi) ?? [])
    }

    // Tab through it: every stop has a name, a ring and a place on the screen
    const stops = new Set()
    const wrong = []
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab')
      const stop = await page.evaluate(() => {
        const e = document.activeElement
        if (!e || e === document.body) return null
        e.dataset.stop ??= String(Math.random())
        const near = e.closest('label') ?? e.parentElement
        const ring = [e, near].some((x) => {
          const c = getComputedStyle(x)
          return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2
        })
        const r = e.getBoundingClientRect()
        const name = (e.getAttribute('aria-label') || e.labels?.[0]?.textContent || e.textContent || e.placeholder || '').trim()
        return { id: e.dataset.stop, ring, name: name.slice(0, 30), off: r.bottom < 0 || r.top > innerHeight }
      })
      if (!stop) continue
      if (stops.has(stop.id)) break
      stops.add(stop.id)
      if (!stop.name) wrong.push('stop without a name')
      if (!stop.ring) wrong.push(`no ring: ${stop.name}`)
      if (stop.off) wrong.push(`off screen: ${stop.name}`)
    }
    check(where, 'keyboard', stops.size ? wrong : ['nothing to focus'])
  }
  check(`${role} ${viewport.width}px`, 'no page errors', errors)
  await context.close()
}

const half = Math.ceil(CHILD.length / 2)
await Promise.all([
  walk('hero', PHONE, CHILD.slice(0, half)),
  walk('hero', PHONE, CHILD.slice(half)),
  walk('hero', TABLET, CHILD.slice(0, half)),
  walk('hero', TABLET, CHILD.slice(half)),
  walk('sidekick', PHONE, PARENT),
  walk('sidekick', TABLET, PARENT),
  walk('hero', SMALL_TABLET, ['/', '/add', '/badges', '/avatar', '/schrift']),
])
await browser.close()
for (const line of failed) console.log(line)
console.log(`\n${passed}/${passed + failed.length} screen checks passed`)
process.exit(failed.length ? 1 : 0)
