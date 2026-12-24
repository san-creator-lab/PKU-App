import { CanvasTexture } from 'three'

export type Expression = 'blij' | 'focus' | 'wow' | 'au' | 'trots'

/** SVG window of `loek-held.svg` that is projected onto the 3D head. */
export const FACE = { cx: 124, cy: 98, span: 104 }

/**
 * Redraws the hero's face from the same paths as the 2D artwork, so the 3D
 * hero and the hero on every other screen are one and the same person.
 */
export class HeroFace {
  readonly texture: CanvasTexture
  private ctx: CanvasRenderingContext2D
  private key = ''
  private maskColor = '#1D243B'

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

    // cheeks
    ctx.globalAlpha = 0.6
    oval(97, 122, 7, 7, '#F2A08F')
    oval(151, 122, 7, 7, '#F2A08F')
    ctx.globalAlpha = 1

    // mask
    fill('M80 94 C94 84 114 86 124 93 C134 86 154 84 168 94 C168 108 152 115 140 113 C132 111 128 105 124 103 C120 105 116 111 108 113 C96 115 80 108 80 94 Z', this.maskColor, 3)

    // eyes
    for (const x of [106, 143]) {
      if (blink || expression === 'trots') {
        line(`M${x - 9} 101 Q${x} ${expression === 'trots' ? 92 : 107} ${x + 9} 101`, 3.4, '#FFFFFF')
        continue
      }
      if (expression === 'au') {
        const s = x === 106 ? 1 : -1
        line(`M${x - 7 * s} 93 L${x + 6 * s} 99 L${x - 7 * s} 105`, 3.6, '#FFFFFF')
        continue
      }
      const big = expression === 'wow' ? 1.14 : 1
      oval(x, 99, 9.8 * big, 8 * big, '#FFFFFF', 2.2)
      const px = x + 0.6 + lx * 0.9
      const py = 100 + ly * 0.8
      oval(px, py, 5.4, 5.4, '#6F9DBF', 1.4)
      oval(px, py, 2.6, 2.6, '#141414')
      oval(px + 2, py - 2.2, 1.6, 1.6, '#FFFFFF')
      if (expression === 'focus') {
        const s = x === 106 ? 1 : -1
        fill(`M${x - 12 * s} 86 L${x + 12 * s} 86 L${x + 11 * s} 96.5 L${x - 11 * s} 91 Z`, this.maskColor)
        line(`M${x - 11 * s} 91 L${x + 10 * s} 96.5`, 2.6)
      }
    }

    // nose and mouth
    line('M123 111 q4 5 -2 7', 2.5)
    if (expression === 'wow') {
      oval(124, 130, 8, 9, '#7A1F1F', 3)
      oval(124, 135, 5, 3.4, '#E8655A')
    } else if (expression === 'au') {
      line('M106 130 q5 -7 9 0 q4 7 9 0 q4 -7 9 0 q4 6 8 0', 3.4)
    } else if (expression === 'focus') {
      line('M108 127 Q126 135 145 123', 3.4)
      line('M143 120 q4 2 3 6', 2.4)
    } else {
      fill('M102 122 C112 127 136 127 147 122 C144 141 106 141 102 122 Z', '#7A1F1F', 3)
      fill('M107 124.5 C116 128 133 128 142 124.5 L140 130 C131 133 118 133 109 130 Z', '#FFFFFF')
      ctx.fillStyle = '#7A1F1F'
      ctx.fillRect(121, 125.5, 7, 7.5)
    }
    this.texture.needsUpdate = true
  }
}
