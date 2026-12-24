import { AnimatePresence } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArcadeFrame, IntroCard, MeteorArt, PauseCard, ResultCard } from '@/components/arcade/ArcadeFrame'
import {
  drawBolt,
  drawMeteor,
  drawNight,
  drawPlatform,
  drawShield,
  drawStar,
  drawWord,
  type PlatformKind,
} from '@/components/arcade/sprites'
import { drawHero, useHeroSprite } from '@/components/arcade/useHeroSprite'
import { ComicBolt } from '@/components/ComicIcons'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { parseGear } from '@/lib/economy'
import { buzz, HAPTIC } from '@/lib/haptics'
import { sfx } from '@/lib/sfx'

/**
 * Astro Sprong, the jumping game. Bounce up over the roofs of Bliksemstad,
 * hit the red trampolines, grab bolts and stars, dodge meteors. Costs one
 * game token (earned by logging) and pays out stars and XP.
 */

const START_SHIELDS = 2
/** The physics are tuned per step; a 120 Hz tablet must not play twice as fast. */
const STEP_MS = 1000 / 60
const HERO_H = 82

type Phase = 'intro' | 'playing' | 'paused' | 'done'

interface Platform {
  x: number
  y: number
  w: number
  kind: PlatformKind
  vx: number
  bonus: 'bolt' | 'star' | null
}

interface FloatText {
  x: number
  y: number
  text: string
  age: number
  color: string
  size: number
}

interface Meteor {
  x: number
  y: number
  vx: number
  vy: number
  r: number
}

const RULES = [
  { art: <TrampolineArt />, text: 'Rood springt hoger' },
  { art: <ComicBolt className="h-9 w-9" />, text: 'Pak bliksems en sterren' },
  { art: <MeteorArt />, text: 'Ontwijk meteoren' },
]

function TrampolineArt() {
  return (
    <svg viewBox="0 0 48 24" className="w-12" aria-hidden="true">
      <rect x="2" y="7" width="44" height="13" rx="5" fill="#E62E2D" stroke="#141414" strokeWidth="3" />
      <path d="M10 19 L17 8 M22 19 L29 8 M34 19 L41 8" stroke="#FFD60A" strokeWidth="4.5" />
    </svg>
  )
}

export function AstroJumpScreen() {
  const startGame = useAppStore((s) => s.startGame)
  const finishJumpGame = useAppStore((s) => s.finishJumpGame)
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const hero = heroProfileOf({ familyProfiles, myProfile })
  const tokens = hero?.game_tokens ?? 0
  const gear = parseGear(hero)
  const { image, holder } = useHeroSprite(hero?.avatar_level ?? 1, gear.equipped)
  const record = gear.stats.jumpHiscore

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<Phase>('intro')
  const phaseRef = useRef<Phase>('intro')
  phaseRef.current = phase

  const [finalScore, setFinalScore] = useState(0)
  const [coinsWon, setCoinsWon] = useState<number | null>(null)
  const [isNewHiscore, setIsNewHiscore] = useState(false)

  const stateRef = useRef({
    width: 390,
    height: 600,
    heroX: 195,
    targetX: 195,
    heroY: 440,
    vy: -11,
    score: 0,
    heightClimbed: 0,
    shields: START_SHIELDS,
    keyDir: 0,
    floats: [] as FloatText[],
    squash: 0,
    platforms: [] as Platform[],
    meteors: [] as Meteor[],
    meteorTimer: 0,
  })

  const endRun = useCallback(
    async (score: number) => {
      if (phaseRef.current === 'done') return
      phaseRef.current = 'done'
      setPhase('done')
      setFinalScore(score)
      setIsNewHiscore(score > record)
      const coins = await finishJumpGame(score)
      setCoinsWon(coins)
    },
    [finishJumpGame, record],
  )

  const beginRun = useCallback(async () => {
    const ok = await startGame()
    if (!ok) return
    const g = stateRef.current
    const w = g.width
    const h = g.height
    g.heroX = w / 2
    g.targetX = w / 2
    g.heroY = h - 120
    g.vy = -12.5
    g.score = 0
    g.heightClimbed = 0
    g.shields = START_SHIELDS
    g.floats = []
    g.squash = 0
    g.meteors = []
    g.meteorTimer = 0

    // Seed initial platforms from bottom to top
    const plats: Platform[] = [
      { x: w / 2 - 48, y: h - 60, w: 96, kind: 'normal', vx: 0, bonus: null },
    ]
    for (let y = h - 140; y > -40; y -= 72) {
      const pw = 76
      const roll = Math.random()
      const kind: PlatformKind = roll < 0.16 ? 'spring' : roll < 0.42 ? 'moving' : 'normal'
      plats.push({
        x: 16 + Math.random() * (w - pw - 32),
        y,
        w: pw,
        kind,
        vx: kind === 'moving' ? (Math.random() < 0.5 ? -1.8 : 1.8) : 0,
        bonus: Math.random() < 0.35 ? (Math.random() < 0.3 ? 'star' : 'bolt') : null,
      })
    }
    g.platforms = plats
    setCoinsWon(null)
    setIsNewHiscore(false)
    phaseRef.current = 'playing'
    setPhase('playing')
  }, [startGame])

  // Keyboard arrow controls
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') stateRef.current.keyDir = -1
      if (e.key === 'ArrowRight' || e.key === 'd') stateRef.current.keyDir = 1
    }
    const onUp = (e: KeyboardEvent) => {
      if (
        (e.key === 'ArrowLeft' || e.key === 'a') &&
        stateRef.current.keyDir === -1
      ) {
        stateRef.current.keyDir = 0
      }
      if (
        (e.key === 'ArrowRight' || e.key === 'd') &&
        stateRef.current.keyDir === 1
      ) {
        stateRef.current.keyDir = 0
      }
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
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

  // Main animation loop
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let last = performance.now()
    let behind = 0

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      stateRef.current.width = rect.width
      stateRef.current.height = rect.height
    }
    resize()
    window.addEventListener('resize', resize)

    const say = (
      g: typeof stateRef.current,
      text: string,
      x: number,
      y: number,
      color: string,
      size: number,
    ) => {
      g.floats.push({ text, x: Math.max(50, Math.min(g.width - 50, x)), y, color, size, age: 0 })
    }

    /** One 60th of a second of play. */
    const step = (g: typeof stateRef.current) => {
      const w = g.width
      const h = g.height

      // Horizontal movement
      if (g.keyDir !== 0) {
        g.heroX += g.keyDir * 6.2
        g.targetX = g.heroX
      } else {
        g.heroX += (g.targetX - g.heroX) * 0.22
      }
      // Screen wrap
      if (g.heroX < 0) {
        g.heroX = w
        g.targetX = w
      } else if (g.heroX > w) {
        g.heroX = 0
        g.targetX = 0
      }

      g.squash = Math.max(0, g.squash - 0.12)

      // Gravity & vertical velocity
      g.vy += 0.42
      g.heroY += g.vy

      // Camera scroll upward when hero climbs above upper 42%
      const camThreshold = h * 0.42
      if (g.heroY < camThreshold) {
        const shift = camThreshold - g.heroY
        g.heroY = camThreshold
        g.heightClimbed += shift
        g.score = Math.max(g.score, Math.floor(g.heightClimbed / 14))

        for (const p of g.platforms) p.y += shift
        for (const m of g.meteors) m.y += shift

        // Recycle fallen platforms at the top
        g.platforms = g.platforms.filter((p) => p.y < h + 40)
        let highestY = g.platforms.reduce((min, p) => Math.min(min, p.y), h)
        while (highestY > -20) {
          highestY -= 68 + Math.random() * 18
          const pw = Math.max(58, 78 - Math.min(18, g.score / 25))
          const roll = Math.random()
          const kind: PlatformKind =
            roll < 0.15 ? 'spring' : roll < 0.46 ? 'moving' : 'normal'
          g.platforms.push({
            x: 14 + Math.random() * (w - pw - 28),
            y: highestY,
            w: pw,
            kind,
            vx: kind === 'moving' ? (Math.random() < 0.5 ? -2.1 : 2.1) : 0,
            bonus: Math.random() < 0.34 ? (Math.random() < 0.3 ? 'star' : 'bolt') : null,
          })
        }
      }

      // Move moving platforms & check landing (only when falling)
      for (const p of g.platforms) {
        if (p.kind === 'moving') {
          p.x += p.vx
          if (p.x < 10 || p.x + p.w > w - 10) p.vx *= -1
        }

        if (
          g.vy > 0 &&
          g.heroX >= p.x - 14 &&
          g.heroX <= p.x + p.w + 14 &&
          g.heroY + 20 >= p.y &&
          g.heroY + 20 <= p.y + 18 + g.vy
        ) {
          g.heroY = p.y - 20
          g.squash = 1
          if (p.kind === 'spring') {
            g.vy = -17.5
            g.score += 10
            say(g, 'Boing!', g.heroX, p.y - 40, '#FFFFFF', 28)
            sfx.claim()
          } else {
            g.vy = -12.2
            sfx.pop()
          }
        }

        // Collect bonus on platform
        if (p.bonus) {
          const bx = p.x + p.w / 2
          const by = p.y - 20
          if (Math.hypot(g.heroX - bx, g.heroY - 14 - by) < 38) {
            const points = p.bonus === 'star' ? 25 : 15
            g.score += points
            say(g, `+${points}`, bx, by - 12, '#FFD60A', 22)
            p.bonus = null
            sfx.coin()
          }
        }
      }

      // Occasional drifting meteors after score > 40
      g.meteorTimer++
      if (g.score > 35 && g.meteorTimer > 170) {
        g.meteorTimer = 0
        g.meteors.push({
          x: 30 + Math.random() * (w - 60),
          y: -30,
          vx: (Math.random() - 0.5) * 1.4,
          vy: 2.2 + Math.min(2, g.score / 180),
          r: 16,
        })
      }
      g.meteors = g.meteors.filter((m) => m.y < h + 50)
      for (let i = g.meteors.length - 1; i >= 0; i--) {
        const m = g.meteors[i]
        m.x += m.vx
        m.y += m.vy
        if (Math.hypot(g.heroX - m.x, g.heroY - m.y) < m.r + 16) {
          g.meteors.splice(i, 1)
          if (g.shields > 0) {
            g.shields -= 1
            g.vy = -10
            say(g, 'Boink!', g.heroX, g.heroY - 50, '#FFFFFF', 28)
            buzz(HAPTIC.tap)
            sfx.hit()
          } else {
            sfx.hit()
            void endRun(g.score)
            break
          }
        }
      }

      // Fell below screen: consume shield for super-rescue bounce, else finish!
      if (g.heroY > h + 28) {
        if (g.shields > 0) {
          g.shields -= 1
          g.heroY = h - 40
          g.vy = -16.5
          say(g, 'Gered!', g.heroX, h - 100, '#FFD60A', 30)
          sfx.whoosh()
        } else {
          void endRun(g.score)
        }
      }
    }

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(now - last, 100)
      last = now
      const g = stateRef.current
      const w = g.width
      const h = g.height

      behind = phaseRef.current === 'playing' ? behind + dt : 0
      while (behind >= STEP_MS && phaseRef.current === 'playing') {
        step(g)
        behind -= STEP_MS
      }

      drawNight(ctx, w, h, g.heightClimbed * 0.4, 1 - g.heightClimbed / 900)

      for (const p of g.platforms) {
        drawPlatform(ctx, p.x, p.y, p.w, p.kind)
        const sway = calm ? 0 : Math.sin(now / 260 + p.x) * 0.15
        if (p.bonus === 'star') drawStar(ctx, p.x + p.w / 2, p.y - 20, 30, sway)
        if (p.bonus === 'bolt') drawBolt(ctx, p.x + p.w / 2, p.y - 20, 28, sway)
      }
      for (const m of g.meteors) {
        drawMeteor(ctx, m.x, m.y, 40, -Math.atan2(m.vx, m.vy), now / 1000)
      }

      if (phaseRef.current === 'playing' || phaseRef.current === 'paused') {
        // squash on the landing, stretch on the way up
        const stretch = 1 - g.squash * 0.18 + Math.max(0, -g.vy) * 0.006
        const tilt = Math.max(-0.3, Math.min(0.3, (g.targetX - g.heroX) / 200 + g.keyDir * 0.2))
        drawHero(ctx, image.current, g.heroX, g.heroY + 20 - HERO_H / 2, HERO_H, tilt, calm ? 1 : stretch)

        g.floats = g.floats.filter((f) => {
          f.age += dt / 1000
          ctx.globalAlpha = Math.max(0, Math.min(1, 2 - f.age * 2.4))
          drawWord(ctx, f.text, f.x, f.y - f.age * 40, f.color, f.size)
          ctx.globalAlpha = 1
          return f.age < 0.85
        })

        drawWord(ctx, String(g.score), w / 2, 50, '#FFFFFF', 42)
        for (let i = 0; i < START_SHIELDS; i++) {
          drawShield(ctx, w / 2 + (i - 0.5) * 27, 74, 22, i < g.shields)
        }
      }
    }

    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [endRun, image])

  function handlePointer(clientX: number) {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    stateRef.current.targetX = Math.max(12, Math.min(rect.width - 12, clientX - rect.left))
  }

  return (
    <ArcadeFrame label="Astro Sprong" tokens={tokens}>
      {holder}
      <canvas
        ref={canvasRef}
        className="block h-full w-full touch-none"
        onPointerDown={(e) => handlePointer(e.clientX)}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'touch') handlePointer(e.clientX)
        }}
      />
      <AnimatePresence>
        {phase === 'intro' && (
          <IntroCard
            key="intro"
            title="Astro Sprong"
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
