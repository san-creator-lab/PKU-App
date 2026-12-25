/**
 * Comic sprites for the two arcade games, drawn on a canvas with the same ink
 * outline as the rest of the app. Everything is centred on (x, y).
 */
const INK = '#141414'
const PAPER = '#FFF8DC'

type Ctx = CanvasRenderingContext2D

function poly(ctx: Ctx, points: ReadonlyArray<readonly [number, number]>): void {
  ctx.beginPath()
  points.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)))
  ctx.closePath()
}

/** Paper edge outside, ink inside: reads on the night sky and on a platform. */
function inked(ctx: Ctx, fill: string, line: number, halo = true): void {
  ctx.lineJoin = 'round'
  if (halo) {
    ctx.strokeStyle = PAPER
    ctx.lineWidth = line * 2.1
    ctx.stroke()
  }
  ctx.strokeStyle = INK
  ctx.lineWidth = line
  ctx.stroke()
  ctx.fillStyle = fill
  ctx.fill()
}

function at(ctx: Ctx, x: number, y: number, size: number, turn: number, draw: () => void): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(turn)
  ctx.scale(size / 24, size / 24)
  draw()
  ctx.restore()
}

export function drawBolt(ctx: Ctx, x: number, y: number, size = 26, turn = 0): void {
  at(ctx, x, y, size, turn, () => {
    poly(ctx, [[2, -12], [-8, 2], [-1, 2], [-3, 12], [8, -3], [1, -3]])
    inked(ctx, '#FFD60A', 2.6)
  })
}

export function drawStar(ctx: Ctx, x: number, y: number, size = 28, turn = 0): void {
  at(ctx, x, y, size, turn, () => {
    const pts: Array<[number, number]> = []
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      const r = i % 2 ? 5.2 : 12
      pts.push([Math.cos(a) * r, Math.sin(a) * r])
    }
    poly(ctx, pts)
    inked(ctx, '#FFF1A8', 2.6)
    ctx.fillStyle = '#FFC21A'
    poly(ctx, [[0, 0], pts[2], pts[3], pts[4], pts[5]])
    ctx.fill()
  })
}

export function drawFruit(ctx: Ctx, x: number, y: number, size = 28, turn = 0): void {
  at(ctx, x, y, size, turn, () => {
    ctx.beginPath()
    ctx.moveTo(0, -5)
    ctx.bezierCurveTo(5, -10, 12, -6, 11, 1)
    ctx.bezierCurveTo(10, 8, 5, 12, 0, 10)
    ctx.bezierCurveTo(-5, 12, -10, 8, -11, 1)
    ctx.bezierCurveTo(-12, -6, -5, -10, 0, -5)
    inked(ctx, '#2ECC71', 2.6)
    ctx.fillStyle = 'rgba(255,255,255,.75)'
    ctx.beginPath()
    ctx.ellipse(-5.5, -1.5, 1.8, 3.4, 0.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(0, -5)
    ctx.quadraticCurveTo(0, -10, 4, -12)
    ctx.stroke()
  })
}

/** `turn` is the way it flies: 0 falls straight down. */
export function drawMeteor(ctx: Ctx, x: number, y: number, size = 32, turn = 0, time = 0): void {
  at(ctx, x, y, size, turn, () => {
    const lick = Math.sin(time * 18) * 2
    poly(ctx, [[-8, -2], [-9, -17 - lick], [-3, -11], [0, -23 + lick], [3, -11], [9, -16 + lick], [8, -2]])
    inked(ctx, '#FF9F1C', 2.4)
    poly(ctx, [[-4, -4], [-3, -11], [0, -14 + lick], [3, -10], [4, -4]])
    ctx.fillStyle = '#FFD60A'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2)
    inked(ctx, '#7C86A8', 2.6, false)
    ctx.fillStyle = '#535C7C'
    for (const [cx, cy, r] of [[-3.4, -1.6, 2.5], [3.4, 2.8, 2], [2.4, -4.4, 1.4]]) {
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fill()
    }
  })
}

export function drawShield(ctx: Ctx, x: number, y: number, size = 22, on = true): void {
  at(ctx, x, y, size, 0, () => {
    ctx.beginPath()
    ctx.moveTo(0, -11)
    ctx.lineTo(9, -7.5)
    ctx.lineTo(9, 1)
    ctx.quadraticCurveTo(8, 8, 0, 11.5)
    ctx.quadraticCurveTo(-8, 8, -9, 1)
    ctx.lineTo(-9, -7.5)
    ctx.closePath()
    if (!on) {
      ctx.strokeStyle = 'rgba(255,255,255,.35)'
      ctx.lineWidth = 2
      ctx.stroke()
      return
    }
    inked(ctx, '#00A8E8', 2.4)
    poly(ctx, [[1.4, -6], [-4, 1.4], [-0.4, 1.4], [-1.6, 6.4], [4, -1.4], [0.6, -1.4]])
    ctx.fillStyle = '#FFD60A'
    ctx.fill()
  })
}

export type PlatformKind = 'normal' | 'moving' | 'spring'

/** (x, y) is the top left corner; `springy` 0..1 pushes the trampoline down. */
export function drawPlatform(ctx: Ctx, x: number, y: number, w: number, kind: PlatformKind): void {
  const fill = kind === 'spring' ? '#E62E2D' : kind === 'moving' ? '#8B5CF6' : '#00A8E8'
  ctx.beginPath()
  ctx.roundRect(x, y, w, 14, 5)
  inked(ctx, fill, 2.6)
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x + 1.5, y + 1.5, w - 3, 11, 4)
  ctx.clip()
  ctx.fillStyle = 'rgba(255,255,255,.35)'
  ctx.fillRect(x, y + 1, w, 3.5)
  if (kind === 'spring') {
    ctx.fillStyle = '#FFD60A'
    for (let sx = x - 6; sx < x + w; sx += 18) {
      poly(ctx, [[sx, y + 14], [sx + 9, y + 14], [sx + 17, y], [sx + 8, y]])
      ctx.fill()
    }
  }
  ctx.restore()
  if (kind === 'moving') {
    ctx.fillStyle = '#FFFFFF'
    const mid = x + w / 2
    poly(ctx, [[mid - 12, y + 7], [mid - 6, y + 3], [mid - 6, y + 11]])
    ctx.fill()
    poly(ctx, [[mid + 12, y + 7], [mid + 6, y + 3], [mid + 6, y + 11]])
    ctx.fill()
  }
}

/** Skyline of Bliksemstad under a night sky; `scroll` moves the stars down. */
export function drawNight(ctx: Ctx, w: number, h: number, scroll: number, ground = 1): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#141A33')
  sky.addColorStop(0.65, '#2C2F63')
  sky.addColorStop(1, '#5B3F8F')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  for (let i = 0; i < 30; i++) {
    const depth = 0.35 + (i % 4) * 0.22
    const sy = (((i * 137 + scroll * depth) % (h + 20)) + h + 20) % (h + 20) - 10
    ctx.fillStyle = `rgba(255,248,220,${0.25 + (i % 3) * 0.2})`
    ctx.beginPath()
    ctx.arc((i * 73) % w, sy, 0.8 + (i % 3) * 0.6, 0, Math.PI * 2)
    ctx.fill()
  }

  if (ground <= 0) return
  const base = h + (1 - ground) * 200
  for (const [row, color, tall] of [[0, '#33306A', 150], [1, '#1D1F45', 96]] as const) {
    ctx.fillStyle = color
    for (let i = 0, bx = -14 - row * 22; bx < w; i++) {
      const bw = 38 + ((i * 29 + row * 17) % 34)
      const bh = tall * (0.55 + (((i * 47 + row * 31) % 45) / 100))
      ctx.fillRect(bx, base - bh, bw, bh)
      if (row) {
        ctx.fillStyle = 'rgba(255,214,10,.55)'
        for (let wy = base - bh + 10; wy < base - 8; wy += 15) {
          if ((i + Math.round(wy)) % 3) ctx.fillRect(bx + 8 + ((i * 7) % 12), wy, 5, 6)
        }
        ctx.fillStyle = color
      }
      bx += bw + 3
    }
  }
}

/** Short comic words that jump off a hit; white type with an ink edge. */
export function drawWord(ctx: Ctx, text: string, x: number, y: number, color: string, size = 20): void {
  ctx.font = `italic 900 ${size}px 'Barlow Condensed', sans-serif`
  ctx.textAlign = 'center'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = INK
  ctx.lineWidth = size / 4
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
}
