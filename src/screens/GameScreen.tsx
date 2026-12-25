import { AnimatePresence } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArcadeFrame, IntroCard, MeteorArt, PauseCard, ResultCard } from '@/components/arcade/ArcadeFrame'
import {
  drawBolt,
  drawFruit,
  drawMeteor,
  drawNight,
  drawShield,
  drawStar,
  drawWord,
} from '@/components/arcade/sprites'
import { drawHero, useHeroSprite } from '@/components/arcade/useHeroSprite'
import { ComicBolt, ComicStar } from '@/components/ComicIcons'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { parseGear } from '@/lib/economy'
import { buzz, HAPTIC } from '@/lib/haptics'
import { sfx } from '@/lib/sfx'

/**
 * Fuel Rush, the catching game. Bolts, stars and power fruit score, meteors
 * cost a shield, a row of catches multiplies. A run costs one game token
 * (earned by logging); the score pays out stars. Pure canvas, 45 seconds,
 * tuned for one thumb.
 */

const GAME_SECONDS = 45
const START_SHIELDS = 3
const HERO_H = 104
/** Where the hero floats above the bottom, so a thumb never covers him. */
const HERO_LIFT = 118

type ItemKind = 'bolt' | 'star' | 'fruit' | 'meteor'

interface FallingItem {
  kind: ItemKind
  x: number
  y: number
  speed: number
  size: number
  wobble: number
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  color: string
}

interface FloatText {
  x: number
  y: number
  text: string
  age: number
  color: string
  size: number
}

const POINTS: Record<ItemKind, number> = { bolt: 10, star: 15, fruit: 10, meteor: 0 }
const SPARK: Record<ItemKind, string> = {
  bolt: '#FFD60A',
  star: '#FFF1A8',
  fruit: '#2ECC71',
  meteor: '#FF9F1C',
}

type Phase = 'intro' | 'playing' | 'paused' | 'done'

const RULES = [
  { art: <ComicBolt className="h-9 w-9" />, text: 'Vang bliksems' },
  { art: <ComicStar className="h-9 w-9" />, text: 'Vijf op rij is extra' },
  { art: <MeteorArt />, text: 'Ontwijk meteoren' },
]

export function GameScreen() {
  const startGame = useAppStore((s) => s.startGame)
  const finishGame = useAppStore((s) => s.finishGame)
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const hero = heroProfileOf({ familyProfiles, myProfile })
  const tokens = hero?.game_tokens ?? 0
  const gear = parseGear(hero)
  const { image, holder } = useHeroSprite(hero?.avatar_level ?? 1, gear.equipped)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<Phase>('intro')
  const phaseRef = useRef<Phase>('intro')
  phaseRef.current = phase

  const [finalScore, setFinalScore] = useState(0)
  const [coinsWon, setCoinsWon] = useState<number | null>(null)
  const [isNewHiscore, setIsNewHiscore] = useState(false)

  // mutable game state lives in refs — React only renders overlays
  const game = useRef({
    score: 0,
    combo: 0,
    multiplier: 1,
    shields: START_SHIELDS,
    timeLeft: GAME_SECONDS,
    heroX: 195,
    targetX: 195,
    items: [] as FallingItem[],
    particles: [] as Particle[],
    floats: [] as FloatText[],
    spawnTimer: 0,
    shake: 0,
    width: 390,
    height: 560,
  })

  const record = gear.stats.hiscore
  const endRun = useCallback(
    async (score: number) => {
      if (phaseRef.current === 'done') return
      phaseRef.current = 'done'
      setPhase('done')
      setFinalScore(score)
      setIsNewHiscore(score > record)
      const coins = await finishGame(score)
      setCoinsWon(coins)
    },
    [finishGame, record],
  )

  const beginRun = useCallback(async () => {
    const ok = await startGame()
    if (!ok) return
    const g = game.current
    g.score = 0
    g.combo = 0
    g.multiplier = 1
    g.shields = START_SHIELDS
    g.timeLeft = GAME_SECONDS
    g.heroX = g.targetX = g.width / 2
    g.items = []
    g.particles = []
    g.floats = []
    g.spawnTimer = 0
    g.shake = 0
    setCoinsWon(null)
    setPhase('playing')
  }, [startGame])

  // -- input -----------------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let dragging = false
    const toGameX = (clientX: number) => {
      const rect = canvas.getBoundingClientRect()
      return ((clientX - rect.left) / rect.width) * game.current.width
    }
    const down = (e: PointerEvent) => {
      dragging = true
      game.current.targetX = toGameX(e.clientX)
    }
    const move = (e: PointerEvent) => {
      if (dragging) game.current.targetX = toGameX(e.clientX)
    }
    const up = () => {
      dragging = false
    }
    canvas.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)

    const keys = (e: KeyboardEvent) => {
      const g = game.current
      if (e.key === 'ArrowLeft') g.targetX = Math.max(30, g.targetX - 46)
      if (e.key === 'ArrowRight') g.targetX = Math.min(g.width - 30, g.targetX + 46)
      if (e.key === 'Escape' && phaseRef.current === 'playing') setPhase('paused')
    }
    window.addEventListener('keydown', keys)
    return () => {
      canvas.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('keydown', keys)
    }
  }, [])

  // pause when the tab goes hidden
  useEffect(() => {
    const onHide = () => {
      if (document.hidden && phaseRef.current === 'playing') setPhase('paused')
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  // -- game loop ---------------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const g = game.current
      g.heroX *= rect.width / g.width
      g.targetX *= rect.width / g.width
      g.width = rect.width
      g.height = rect.height
      canvas.width = rect.width * dpr
      canvas.height = rect.height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    let raf = 0

    const spawn = (g: typeof game.current, elapsed: number) => {
      const meteorChance = 0.15 + 0.12 * (elapsed / GAME_SECONDS)
      const roll = Math.random()
      const kind: ItemKind =
        roll < meteorChance
          ? 'meteor'
          : roll < meteorChance + 0.2
            ? 'star'
            : roll < meteorChance + 0.4
              ? 'fruit'
              : 'bolt'
      g.items.push({
        kind,
        x: 28 + Math.random() * (g.width - 56),
        y: -30,
        speed: 130 + 130 * (elapsed / GAME_SECONDS) + Math.random() * 40,
        size: kind === 'meteor' ? 40 : 34,
        wobble: Math.random() * Math.PI * 2,
      })
    }

    const drawItem = (item: FallingItem, x: number, t: number) => {
      if (item.kind === 'meteor') drawMeteor(ctx, x, item.y, item.size, 0, t)
      else if (item.kind === 'star') drawStar(ctx, x, item.y, item.size, Math.sin(item.wobble) * 0.35)
      else if (item.kind === 'fruit') drawFruit(ctx, x, item.y, item.size, Math.sin(item.wobble) * 0.25)
      else drawBolt(ctx, x, item.y, item.size, Math.sin(item.wobble) * 0.25)
    }

    const drawFlyer = (g: typeof game.current, t: number) => {
      const tilt = Math.max(-0.35, Math.min(0.35, (g.targetX - g.heroX) / 160))
      const bob = calm ? 0 : Math.sin(t * 3) * 4
      const y = g.height - HERO_LIFT + bob
      // jet of light under the boots
      ctx.fillStyle = '#FFD60A'
      ctx.beginPath()
      ctx.moveTo(g.heroX - 13, y + HERO_H * 0.46)
      ctx.quadraticCurveTo(g.heroX, y + HERO_H * 0.72 + Math.sin(t * 30) * 5, g.heroX + 13, y + HERO_H * 0.46)
      ctx.fill()
      drawHero(ctx, image.current, g.heroX, y, HERO_H, tilt)
    }

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const t = now / 1000
      const g = game.current

      drawNight(ctx, g.width, g.height, calm ? 0 : t * 40)

      if (phaseRef.current !== 'playing') {
        drawFlyer(g, t)
        return
      }

      const elapsed = GAME_SECONDS - g.timeLeft
      g.timeLeft -= dt
      if (g.timeLeft <= 0 || g.shields <= 0) {
        void endRun(g.score)
        return
      }

      // spawn
      g.spawnTimer -= dt
      if (g.spawnTimer <= 0) {
        spawn(g, elapsed)
        g.spawnTimer = Math.max(0.34, 0.72 - 0.38 * (elapsed / GAME_SECONDS))
      }

      // hero movement (smooth chase)
      g.heroX += (g.targetX - g.heroX) * Math.min(1, dt * 14)
      g.heroX = Math.max(28, Math.min(g.width - 28, g.heroX))

      // shake decay
      if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 30)
      ctx.save()
      if (g.shake > 0 && !calm) {
        ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake)
      }

      // items
      const heroY = g.height - HERO_LIFT
      g.items = g.items.filter((item) => {
        item.y += item.speed * dt
        item.wobble += dt * 4
        const drawX = item.x + Math.sin(item.wobble) * 6
        drawItem(item, drawX, t)

        // a catch is generous, a hit is not: meteors need a real touch
        const reach = item.kind === 'meteor' ? 28 : 42
        const near = item.y > heroY - HERO_H * 0.5 && item.y < heroY + HERO_H * 0.4
        if (near && Math.abs(drawX - g.heroX) < reach) {
          if (item.kind === 'meteor') {
            g.shields -= 1
            g.combo = 0
            g.multiplier = 1
            g.shake = 14
            sfx.hit()
            buzz(HAPTIC.tap)
            g.floats.push({ x: drawX, y: item.y, text: 'Boink!', age: 0, color: '#FFFFFF', size: 26 })
          } else {
            g.combo += 1
            const before = g.multiplier
            g.multiplier = Math.min(3, 1 + Math.floor(g.combo / 5) * 0.5)
            const pts = Math.round(POINTS[item.kind] * g.multiplier)
            g.score += pts
            if (item.kind === 'star') sfx.coin()
            else sfx.pop()
            g.floats.push({ x: drawX, y: item.y, text: `+${pts}`, age: 0, color: SPARK[item.kind], size: 22 })
            if (g.multiplier > before) {
              g.floats.push({
                x: g.width / 2,
                y: g.height * 0.36,
                text: `${g.combo} op rij!`,
                age: 0,
                color: '#FFD60A',
                size: 40,
              })
            }
            for (let i = 0; i < 8; i++) {
              g.particles.push({
                x: drawX,
                y: item.y,
                vx: (Math.random() - 0.5) * 200,
                vy: -Math.random() * 160 - 30,
                age: 0,
                color: SPARK[item.kind],
              })
            }
          }
          return false
        }
        return item.y < g.height + 40
      })

      // particles
      g.particles = g.particles.filter((p) => {
        p.age += dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += 300 * dt
        ctx.globalAlpha = Math.max(0, 1 - p.age * 2.2)
        ctx.fillStyle = p.color
        ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5)
        ctx.globalAlpha = 1
        return p.age < 0.5
      })

      drawFlyer(g, t)

      // float texts
      g.floats = g.floats.filter((f) => {
        f.age += dt
        ctx.globalAlpha = Math.max(0, Math.min(1, 2 - f.age * 2.4))
        drawWord(ctx, f.text, f.x, f.y - f.age * 44, f.color, f.size)
        ctx.globalAlpha = 1
        return f.age < 0.85
      })
      ctx.restore()

      // HUD: score in the middle, shields under it, time along the bottom
      drawWord(ctx, String(g.score), g.width / 2, 50, '#FFFFFF', 42)
      for (let i = 0; i < START_SHIELDS; i++) {
        drawShield(ctx, g.width / 2 + (i - 1) * 27, 74, 22, i < g.shields)
      }
      if (g.multiplier > 1) {
        drawWord(ctx, `×${String(g.multiplier).replace('.', ',')}`, g.width / 2 + 62, 46, '#FFD60A', 26)
      }
      const frac = Math.max(0, g.timeLeft / GAME_SECONDS)
      ctx.fillStyle = '#141414'
      ctx.fillRect(14, g.height - 26, g.width - 28, 14)
      ctx.fillStyle = frac < 0.2 ? '#FF9F1C' : '#FFD60A'
      ctx.fillRect(17, g.height - 23, (g.width - 34) * frac, 8)
    }

    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [endRun, image])

  return (
    <ArcadeFrame label="Fuel Rush" tokens={tokens}>
      {holder}
      <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      <AnimatePresence>
        {phase === 'intro' && (
          <IntroCard
            key="intro"
            title="FUEL RUSH"
            rules={RULES}
            record={record}
            tokens={tokens}
            onStart={() => void beginRun()}
          />
        )}
        {phase === 'paused' && <PauseCard key="paused" onResume={() => setPhase('playing')} />}
        {phase === 'done' && (
          <ResultCard
            key="done"
            score={finalScore}
            record={record}
            isRecord={isNewHiscore}
            coins={coinsWon}
            tokens={tokens}
            onAgain={() => void beginRun()}
          />
        )}
      </AnimatePresence>
    </ArcadeFrame>
  )
}
