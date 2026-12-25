import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EYE_PATH, FACE_COLORS, FACE_PATHS } from '../heroFace'

describe('one hero everywhere', () => {
  const file = readFileSync('public/assets/hero/loek-held.svg', 'utf8')

  it('the picture file is the same drawing as the figure on screen', () => {
    // out of date? run: node scripts/render-hero-svg.mjs
    for (const path of [EYE_PATH, ...Object.values(FACE_PATHS).flat()]) expect(file).toContain(path)
    for (const color of [FACE_COLORS.hair, FACE_COLORS.iris, FACE_COLORS.skin]) expect(file).toContain(color)
  })

  it('the picture file is only a drawing: no photo and no text', () => {
    expect(file).not.toMatch(/<image|<text|data:|href=/)
  })
})
