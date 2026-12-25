import { CanvasTexture } from 'three'
import { EYE_PATH, EYES, FACE_COLORS as C, FACE_PATHS as F } from '@/lib/heroFace'

export type Expression = 'blij' | 'focus' | 'wow' | 'au' | 'trots'

/** Window of the 2D drawing that is projected onto the 3D head. */
export const FACE = { cx: 124, cy: 98, span: 104 }

/**
 * Draws the hero's face from the very paths of the 2D figure (`lib/heroFace`), so the 3D
 * hero and the hero on every other screen are one and the same person.
 */
export class HeroFace {
  readonly texture: CanvasTexture
  private ctx: CanvasRenderingContext2D
  private key = ''
  private maskColor: string = C.mask

  constructor(private size = 512) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    this.ctx = canvas.getContext('2d')!
    this.texture = new CanvasTexture(canvas)
    this.texture.anisotropy = 4
    this.draw('blij', false, 0, 0)
  }

  setMask(color: string): void {
    this.maskColor = color
    this.key = ''
  }

  draw(expression: Expression, blink: boolean, lookX: number, lookY: number): void {
    const lx = Math.round(lookX * 3)
    const ly = Math.round(lookY * 3)
    const key = `${expression}|${blink}|${lx}|${ly}`
    if (key === this.key) return
    this.key = key
    const { ctx, size } = this
    const k = size / FACE.span
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, size, size)
    ctx.setTransform(k, 0, 0, k, -(FACE.cx - FACE.span / 2) * k, -(FACE.cy - FACE.span / 2) * k)
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.strokeStyle = '#141414'

    const fill = (d: string, color: string, line = 0): void => {
      const p = new Path2D(d)
      ctx.fillStyle = color
      ctx.fill(p)
      if (line) {
        ctx.lineWidth = line
        ctx.stroke(p)
      }
    }
    const line = (d: string, w: number, color = '#141414'): void => {
      ctx.strokeStyle = color
      ctx.lineWidth = w
      ctx.stroke(new Path2D(d))
      ctx.strokeStyle = '#141414'
    }
    const oval = (x: number, y: number, rx: number, ry: number, color: string, w = 0): void => {
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      if (w) {
        ctx.lineWidth = w
        ctx.stroke()
      }
    }

    ctx.globalAlpha = 0.55
    oval(94.5, 119, 9, 6.5, C.cheek)
    oval(154, 118, 8.5, 6.5, C.cheek)
    ctx.globalAlpha = 1

    // brows: up in surprise, down when it gets serious
    ctx.save()
    if (expression === 'wow') ctx.translate(0, -4)
    if (expression !== 'focus') {
      line(F.browLeft, 4.2, C.brow)
      line(F.browRight, 4.2, C.brow)
    }
    ctx.restore()

    if (this.maskColor) fill(F.mask, this.maskColor, 3)

    const closed = this.maskColor ? '#FFFFFF' : C.ink
    for (const { x, y } of EYES) {
      const s = x < FACE.cx ? 1 : -1
      if (blink || expression === 'trots') {
        line(`M${x - 9} ${y + 2} Q${x} ${y + (expression === 'trots' ? -7 : 8)} ${x + 9} ${y + 2}`, 3.4, closed)
        continue
      }
      if (expression === 'au') {
        line(`M${x - 7 * s} ${y - 6} L${x + 6 * s} ${y} L${x - 7 * s} ${y + 6}`, 3.6, closed)
        continue
      }
      ctx.save()
      ctx.translate(x, y)
      if (expression === 'wow') ctx.scale(1.12, 1.3)
      const eye = new Path2D(EYE_PATH)
      ctx.fillStyle = '#FFFFFF'
      ctx.fill(eye)
      ctx.save()
      ctx.clip(eye)
      const px = 0.6 + lx * 0.9
      const py = -1 + ly * 0.7
      oval(px, py, 5.6, 5.6, C.irisRing)
      oval(px, py, 4.7, 4.7, C.iris)
      oval(px, py, 2.7, 2.7, C.ink)
      oval(px + 2, py - 2.2, 1.6, 1.6, '#FFFFFF')
      ctx.restore()
      ctx.lineWidth = 2.4
      ctx.stroke(eye)
      ctx.restore()
      if (expression === 'focus') {
        fill(`M${x - 11 * s} ${y - 8.5} L${x + 11 * s} ${y - 8.5} L${x + 11 * s} ${y - 2.5} L${x - 11 * s} ${y - 8} Z`, this.maskColor || C.skin)
        line(`M${x - 11 * s} ${y - 8} L${x + 10 * s} ${y - 2.5}`, this.maskColor ? 2.6 : 4.2, this.maskColor ? C.ink : C.brow)
      }
    }

    line(F.nose, 3, C.nose)
    if (expression === 'wow') {
      oval(124, 128, 8, 8.5, C.mouth, 3)
      oval(124, 132.5, 5, 3.2, C.tongue)
    } else if (expression === 'au') {
      line('M106 128 q5 -7 9 0 q4 7 9 0 q4 -7 9 0 q4 6 8 0', 3.4)
    } else if (expression === 'focus') {
      line('M108 125 Q126 133 145 121', 3.4)
      line('M143 118 q4 2 3 6', 2.4)
    } else {
      line(F.smileLines, 2, C.nose)
      fill(F.mouth, C.mouth, 3)
      fill(F.tongue, C.tongue)
      for (const d of F.teeth) fill(d, C.teeth)
    }
    this.texture.needsUpdate = true
  }
}
