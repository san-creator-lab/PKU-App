/**
 * Writes public/assets/hero/loek-held.svg from the live drawing in
 * `HeroFigure`, so the file and the figure on screen can never drift apart.
 *   node scripts/render-hero-svg.mjs
 */
import { writeFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { HeroFigure } = await vite.ssrLoadModule('/src/components/HeroFigure.tsx')
const svg = renderToStaticMarkup(createElement(HeroFigure, { level: 5 }))
  .replace(/^<svg [^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 28 225 350" width="225" height="350">')
  .replace(/ class="[^"]*"/g, '')
writeFileSync('public/assets/hero/loek-held.svg', `${svg}\n`)
console.log(`loek-held.svg ${Math.round(svg.length / 102.4) / 10} KB`)
await vite.close()
