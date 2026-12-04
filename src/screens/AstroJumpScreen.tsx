import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ComicBolt } from '@/components/ComicIcons'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { parseGear } from '@/lib/economy'
import { sfx } from '@/lib/sfx'

/**
 * Astro Sprong — second arcade mini-game. Bounce your hero up cosmic
 * platforms, hit rocket boost pads, collect ⚡ bolts & ⭐ stars, and dodge
 * drifting neutral meteors. Costs 1 game token (earned by logging fuel) and
 * awards coins + XP on finish.
 */

type PlatformKind = 'normal' | 'moving' | 'spring'
type Phase = 'intro' | 'playing' | 'done'

interface Platform {
  x: number
  y: number
  w: number
  kind: PlatformKind
  vx: number
  bonus: 'bolt' | 'star' | null
}

interface Meteor {
  x: number
  y: number
  vx: number
  vy: number
  r: number
}

const SUIT_COLORS: Record<string, { main: string; dark: string }> = {
  suit_classic: { main: '#FFD60A', dark: '#D97706' },
  suit_blauw: { main: '#00A8E8', dark: '#0077B6' },
  suit_rood: { main: '#FF5A5A', dark: '#D43C3C' },
  suit_groen: { main: '#35D46A', dark: '#22A34E' },
  suit_zwart: { main: '#4A5568', dark: '#2D3748' },
  suit_paars: { main: '#9B5CFF', dark: '#6B35D4' },
  suit_goud: { main: '#FFD700', dark: '#C99700' },
}

export function AstroJumpScreen() {
  const navigate = useNavigate()
  const startGame = useAppStore((s) => s.startGame)
  const finishJumpGame = useAppStore((s) => s.finishJumpGame)
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const hero = heroProfileOf({ familyProfiles, myProfile })
  const tokens = hero?.game_tokens ?? 0
  const gear = parseGear(hero)
  const suit = SUIT_COLORS[gear.equipped.suit ?? 'suit_classic'] ?? SUIT_COLORS.suit_classic

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<Phase>('intro')
  const phaseRef = useRef<Phase>('intro')
  phaseRef.current = phase

  const [hudScore, setHudScore] = useState(0)
  const [hudShields, setHudShields] = useState(2)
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
    shields: 2,
    keyDir: 0,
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
      setIsNewHiscore(score > gear.stats.jumpHiscore)
      const coins = await finishJumpGame(score)
      setCoinsWon(coins)
    },
    [finishJumpGame, gear.stats.jumpHiscore],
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
    g.shields = 2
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
    setHudScore(0)
    setHudShields(2)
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

  // Main animation loop
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    let raf = 0
    let frameCount = 0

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

    const tick = () => {
      const g = stateRef.current
      const w = g.width
      const h = g.height

      // Deep space background
      const grad = ctx.createLinearGradient(0, 0, 0, h)
      grad.addColorStop(0, '#090E1A')
      grad.addColorStop(1, '#13233D')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)

      // Twinkling background stars
      ctx.fillStyle = 'rgba(255,255,255,0.45)'
      for (let i = 0; i < 24; i++) {
        const sx = ((i * 73) % w)
        const sy = ((i * 137 + g.heightClimbed * 0.25) % h)
        ctx.beginPath()
        ctx.arc(sx, sy, (i % 3) * 0.7 + 0.8, 0, Math.PI * 2)
        ctx.fill()
      }

      if (phaseRef.current === 'playing') {
        frameCount++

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
            if (p.kind === 'spring') {
              g.vy = -17.5
              g.score += 10
              sfx.claim()
            } else {
              g.vy = -12.2
              sfx.pop()
            }
          }

          // Collect bonus on platform
          if (p.bonus) {
            const bx = p.x + p.w / 2
            const by = p.y - 16
            if (Math.hypot(g.heroX - bx, g.heroY - by) < 28) {
              g.score += p.bonus === 'star' ? 25 : 15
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
              setHudShields(g.shields)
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
            setHudShields(g.shields)
            sfx.whoosh()
          } else {
            void endRun(g.score)
          }
        }

        if (frameCount % 6 === 0) {
          setHudScore(g.score)
        }
      }

      // Draw platforms
      for (const p of g.platforms) {
        ctx.fillStyle =
          p.kind === 'spring'
            ? '#FFD700'
            : p.kind === 'moving'
              ? '#A855F7'
              : '#00D4FF'
        ctx.beginPath()
        ctx.roundRect(p.x, p.y, p.w, 12, 6)
        ctx.fill()

        if (p.kind === 'spring') {
          ctx.font = '14px sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText('🚀', p.x + p.w / 2, p.y - 2)
        }
        if (p.bonus) {
          ctx.font = '18px sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText(p.bonus === 'star' ? '⭐' : '⚡', p.x + p.w / 2, p.y - 10)
        }
      }

      // Draw meteors
      ctx.font = '26px sans-serif'
      ctx.textAlign = 'center'
      for (const m of g.meteors) {
        ctx.fillText('☄️', m.x, m.y + 8)
      }

      // Draw jumping hero
      if (phaseRef.current === 'playing') {
        const hx = g.heroX
        const hy = g.heroY
        // Cape flutter
        ctx.fillStyle = '#FFD700'
        ctx.beginPath()
        ctx.moveTo(hx - 12, hy - 4)
        ctx.lineTo(hx - 20, hy + 18)
        ctx.lineTo(hx + 20, hy + 18)
        ctx.lineTo(hx + 12, hy - 4)
        ctx.closePath()
        ctx.fill()

        // Suit body
        ctx.fillStyle = suit.main
        ctx.beginPath()
        ctx.arc(hx, hy, 16, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = suit.dark
        ctx.lineWidth = 3
        ctx.stroke()

        // Visor
        ctx.fillStyle = '#0F1B2D'
        ctx.fillRect(hx - 10, hy - 7, 20, 7)
        ctx.fillStyle = '#FFFFFF'
        ctx.beginPath()
        ctx.arc(hx - 4, hy - 3.5, 2, 0, Math.PI * 2)
        ctx.arc(hx + 4, hy - 3.5, 2, 0, Math.PI * 2)
        ctx.fill()
      }

      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [endRun, suit.dark, suit.main])

  function handlePointer(clientX: number) {
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    stateRef.current.targetX = Math.max(12, Math.min(rect.width - 12, clientX - rect.left))
  }

  return (
    <div className="relative mx-auto flex h-dvh max-w-lg select-none flex-col overflow-hidden bg-[#0A1220] text-white">
      {/* Top HUD */}
      <header className="relative z-20 flex items-center justify-between border-b-[3px] border-ink bg-white px-4 py-2.5 text-ink">
        <button
          className="flex h-10 w-10 items-center justify-center rounded-[6px] border-2 border-ink bg-paper text-lg font-black text-ink shadow-comic-sm"
          onClick={() => navigate('/avatar')}
          aria-label="Terug naar heldenkamer"
        >
          ←
        </button>
        <div className="flex items-center gap-3 font-display">
          <span className="text-lg font-black text-ink">🚀 {hudScore}</span>
          <span className="text-sm">
            {'🛡️'.repeat(hudShields) || '—'}
          </span>
        </div>
        <Link
          to="/game"
          className="rounded-[6px] border-2 border-ink bg-comic-yellow px-3 py-1 font-display text-xs font-black text-ink shadow-comic-sm"
        >
          🕹️ Fuel Rush
        </Link>
      </header>

      <div
        className="relative flex-1 touch-none"
        onPointerDown={(e) => handlePointer(e.clientX)}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'touch') handlePointer(e.clientX)
        }}
      >
        <canvas ref={canvasRef} className="h-full w-full" />

        <AnimatePresence>
          {phase === 'intro' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-[#0A1220]/80 p-6 text-center backdrop-blur-sm"
            >
              <div className="comic-panel flex max-w-xs flex-col items-center gap-3 p-6 text-ink">
                <div className="text-5xl" aria-hidden="true">🚀</div>
                <h1 className="comic-heading text-3xl text-comic-red">Astro Sprong</h1>
                <p className="text-xs font-semibold text-stone-700">
                  Spring omhoog door de ruimte! Pak ⚡ en ⭐ voor bonuspunten en ontwijk kometen.
                </p>
                <div className="rounded-[6px] border-2 border-ink bg-paper px-3 py-1 font-display text-xs font-black text-ink">
                  Record: {gear.stats.jumpHiscore} pt · ⚡ {tokens} speelbeurten
                </div>
                {tokens > 0 ? (
                  <button
                    className="btn-hero w-full whitespace-nowrap text-base"
                    onClick={() => void beginRun()}
                  >
                    <ComicBolt className="h-5 w-5 shrink-0" />
                    <span>START! (1 beurt)</span>
                  </button>
                ) : (
                  <div className="rounded-[8px] border-2 border-ink bg-paper p-3 text-xs font-bold text-ink">
                    Je speelbeurten zijn op. Log je brandstof voor nieuwe!
                    <button
                      className="btn-gold mt-2 w-full whitespace-nowrap text-sm"
                      onClick={() => navigate('/add')}
                    >
                      <ComicBolt className="h-4 w-4 shrink-0" />
                      <span>Brandstof loggen</span>
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {phase === 'done' && (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-[#0A1220]/85 p-6 text-center backdrop-blur-sm"
            >
              <div className="comic-panel flex w-full max-w-xs flex-col items-center gap-2.5 p-6 text-ink">
                <div className="text-4xl" aria-hidden="true">
                  {isNewHiscore ? '🏆' : '🌟'}
                </div>
                <h2 className="comic-heading text-2xl text-comic-red">
                  {isNewHiscore ? 'Nieuw hoogterecord!' : 'Super gesprongen!'}
                </h2>
                <div className="font-display text-5xl font-black text-ink">
                  {finalScore}
                </div>
                {coinsWon !== null && (
                  <div className="font-display text-base font-black text-ink">
                    ⭐ +{coinsWon} sterren &amp; +10 XP!
                  </div>
                )}

                <div className="mt-2 flex w-full gap-2">
                  <button className="btn-ghost flex-1" onClick={() => navigate('/avatar')}>
                    Klaar
                  </button>
                  {tokens > 0 ? (
                    <button
                      className="btn-hero flex-[2] whitespace-nowrap"
                      onClick={() => void beginRun()}
                    >
                      <ComicBolt className="h-4 w-4 shrink-0" />
                      <span>Nog eens! (1 beurt)</span>
                    </button>
                  ) : (
                    <button className="btn-gold flex-[2]" onClick={() => navigate('/shop')}>
                      🛍️ Winkel
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
