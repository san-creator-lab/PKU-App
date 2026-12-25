import { useEffect, useRef } from 'react'
import { HeroFigure } from '@/components/HeroFigure'
import type { Gear } from '@/lib/economy'

/** Aspect of the `HeroFigure` drawing (width / height). */
export const HERO_ASPECT = 225 / 350

/**
 * The child's own hero as a picture a canvas can draw: suit, cape and helmet
 * from the shop included. `holder` must be somewhere in the page; it renders
 * the drawing out of sight and the hook takes a copy of it, `height` pixels
 * high: about twice the largest size on screen, so it stays sharp.
 */
export function useHeroSprite(level: number, equipped: Gear['equipped'], height = 360) {
  const box = useRef<HTMLDivElement>(null)
  const image = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    const svg = box.current?.querySelector('svg')
    if (!svg) return
    const copy = svg.cloneNode(true) as SVGSVGElement
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    copy.setAttribute('width', String(Math.round(height * HERO_ASPECT)))
    copy.setAttribute('height', String(height))
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }),
    )
    const img = new Image()
    img.onload = () => {
      image.current = img
      URL.revokeObjectURL(url)
    }
    img.onerror = () => URL.revokeObjectURL(url)
    img.src = url
  }, [level, equipped.suit, equipped.cape, equipped.helmet, height])

  const holder = (
    <div ref={box} className="pointer-events-none absolute h-0 w-0 overflow-hidden" aria-hidden="true">
      <HeroFigure
        level={level}
        suit={equipped.suit}
        cape={equipped.cape}
        helmet={equipped.helmet}
      />
    </div>
  )
  return { image, holder }
}

/** Draws the hero centred on (x, y), `h` high, leaning by `tilt` radians. */
export function drawHero(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  h: number,
  tilt = 0,
  stretch = 1,
): void {
  if (!img) return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(tilt)
  ctx.scale(2 - stretch, stretch)
  ctx.drawImage(img, (-h * HERO_ASPECT) / 2, -h / 2, h * HERO_ASPECT, h)
  ctx.restore()
}
