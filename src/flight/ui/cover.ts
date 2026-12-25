/** Turns a snapshot into the front page of a comic book. */
export interface CoverInfo {
  title: string
  hero: string
  issue: number
  shout: string
}

const W = 1200
const H = 1600
const INK = '#141414'

function fitted(ctx: CanvasRenderingContext2D, text: string, max: number, size: number): number {
  let s = size
  do {
    ctx.font = `italic 900 ${s}px "Barlow Condensed", Nunito, sans-serif`
    s -= 6
  } while (ctx.measureText(text).width > max && s > 24)
  return s + 6
}

function outlined(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, fill: string, line: number, shadow: string, drop: number): void {
  ctx.lineJoin = 'round'
  ctx.lineWidth = line
  ctx.strokeStyle = INK
  ctx.fillStyle = INK
  ctx.strokeText(text, x + drop, y + drop)
  ctx.fillStyle = shadow
  ctx.fillText(text, x + drop, y + drop)
  ctx.strokeText(text, x, y)
  ctx.fillStyle = fill
  ctx.fillText(text, x, y)
}

export async function drawCover(shot: HTMLCanvasElement, info: CoverInfo): Promise<Blob | null> {
  await document.fonts?.load('italic 900 100px "Barlow Condensed"').catch(() => undefined)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, W, H)

  // picture: fill the page, crop around the middle
  const m = 22
  const iw = W - m * 2
  const ih = H - m * 2
  const scale = Math.max(iw / shot.width, ih / shot.height)
  const sw = iw / scale
  const sh = ih / scale
  ctx.drawImage(shot, (shot.width - sw) / 2, (shot.height - sh) / 2, sw, sh, m, m, iw, ih)

  // darken towards the masthead so the letters always read
  const top = ctx.createLinearGradient(0, 0, 0, 460)
  top.addColorStop(0, 'rgba(12,16,32,.55)')
  top.addColorStop(1, 'rgba(12,16,32,0)')
  ctx.fillStyle = top
  ctx.fillRect(m, m, iw, 460)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.save()
  ctx.translate(W / 2, 236)
  ctx.rotate(-0.045)
  fitted(ctx, 'BLIKSEMVLUCHT', W - 150, 250)
  outlined(ctx, 'BLIKSEMVLUCHT', 0, 0, '#FFD60A', 26, '#D92B2A', 10)
  ctx.restore()

  // corner box, like the old issues
  ctx.save()
  ctx.translate(52, 300)
  ctx.fillStyle = INK
  ctx.fillRect(8, 8, 214, 168)
  ctx.fillStyle = '#FFF8DC'
  ctx.strokeStyle = INK
  ctx.lineWidth = 7
  ctx.fillRect(0, 0, 214, 168)
  ctx.strokeRect(0, 0, 214, 168)
  ctx.fillStyle = INK
  ctx.font = '900 44px "Barlow Condensed", Nunito, sans-serif'
  ctx.fillText(`NR. ${info.issue}`, 107, 58)
  fitted(ctx, info.hero.toUpperCase(), 186, 54)
  ctx.fillStyle = '#D92B2A'
  ctx.fillText(info.hero.toUpperCase(), 107, 116)
  ctx.fillStyle = INK
  ctx.font = '800 28px Nunito, sans-serif'
  ctx.fillText('de stripheld', 107, 150)
  ctx.restore()

  // title banner
  ctx.save()
  ctx.translate(W / 2, H - 150)
  ctx.rotate(-0.025)
  const size = fitted(ctx, info.title.toUpperCase(), W - 240, 120)
  const tw = ctx.measureText(info.title.toUpperCase()).width + 110
  const th = size + 58
  ctx.fillStyle = INK
  ctx.fillRect(-tw / 2 + 12, -th / 2 + 12, tw, th)
  ctx.fillStyle = '#D92B2A'
  ctx.fillRect(-tw / 2, -th / 2, tw, th)
  ctx.lineWidth = 9
  ctx.strokeStyle = INK
  ctx.strokeRect(-tw / 2, -th / 2, tw, th)
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(info.title.toUpperCase(), 0, size * 0.34)
  ctx.restore()

  // shout balloon
  ctx.save()
  ctx.translate(W - 250, 430)
  ctx.rotate(0.12)
  ctx.beginPath()
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2
    const r = i % 2 ? 0.74 : 1 - 0.09 * Math.sin(i * 3.1)
    ctx.lineTo(Math.cos(a) * 208 * r, Math.sin(a) * 134 * r)
  }
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.lineWidth = 18
  ctx.strokeStyle = INK
  ctx.stroke()
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  const s = fitted(ctx, info.shout, 262, 92)
  ctx.fillStyle = INK
  ctx.fillText(info.shout, 0, s * 0.34)
  ctx.restore()

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88))
}
