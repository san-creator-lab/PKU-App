import { forwardRef, useImperativeHandle, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { HudState } from '../engine'
import type { MissionDef } from '../sim/missions'
import { STICK_REACH, type FlightControls, type HoldButton } from './controls'
import { liveGoals, clockText } from './text'
import { BoltMark, Heart, KindIcon, PauseIcon, PowerIcon } from './icons'

export interface HudHandle {
  draw(h: HudState, hits: number): void
}

interface HudProps {
  mission: MissionDef | null
  controls: FlightControls
  leftHanded: boolean
  caption: string | null
  /** Duel: who is flying. */
  pilot?: string | null
  hint: 'steer' | 'boost' | 'fire' | null
  pagesLeft?: number
  onPause(): void
}

const UNIT: Record<MissionDef['kind'], string> = {
  race: 'Ring', stroom: 'Vonken', lampen: 'Lampen', redding: 'Gered', foto: 'Foto’s', jacht: 'Vangen', zwerm: 'Bots', baas: 'Baas',
}

type Snap = Pick<HudState, 'phase' | 'countdown' | 'progress' | 'total' | 'combo' | 'hearts' | 'maxHearts' | 'shield' | 'superCharges' | 'lap' | 'laps' | 'wave' | 'waves' | 'boss'> & {
  goals: [boolean, boolean, boolean]
  photoOn: boolean
  photoTitle: string
  empty: boolean
}

export const Hud = forwardRef<HudHandle, HudProps>(function Hud({ mission, controls, leftHanded, caption, pilot, hint, pagesLeft, onPause }, ref) {
  const [snap, setSnap] = useState<Snap | null>(null)
  const last = useRef('')
  const time = useRef<HTMLSpanElement>(null)
  const speed = useRef<HTMLSpanElement>(null)
  const arrow = useRef<HTMLDivElement>(null)
  const arrowHead = useRef<HTMLDivElement>(null)
  const arrowText = useRef<HTMLSpanElement>(null)
  const lock = useRef<HTMLDivElement>(null)
  const photo = useRef<HTMLDivElement>(null)
  const photoBar = useRef<HTMLDivElement>(null)
  const ring = useRef<SVGCircleElement>(null)
  const meter = useRef<HTMLDivElement>(null)
  const bossTime = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)

  useImperativeHandle(ref, () => ({
    draw(h, hits) {
      const box = root.current
      if (!box) return
      const w = box.clientWidth
      const hgt = box.clientHeight
      if (time.current) time.current.textContent = clockText(h.time)
      if (speed.current) speed.current.textContent = String(Math.round(h.speed * 3.6))
      if (ring.current) ring.current.style.strokeDashoffset = String(289 * (1 - h.energy / 100))
      if (meter.current) meter.current.style.transform = `scaleX(${h.meter})`
      if (bossTime.current && h.boss) bossTime.current.style.transform = `scaleX(${h.boss.open ? h.boss.openLeft : 0})`
      const a = arrow.current
      if (a) {
        a.style.opacity = h.arrow.visible ? '1' : '0'
        a.style.transform = `translate3d(${h.arrow.x * w}px, ${h.arrow.y * hgt}px, 0)`
        if (arrowHead.current) arrowHead.current.style.transform = h.arrow.behind ? `rotate(${h.arrow.angle}rad)` : 'rotate(1.5708rad) translateX(-34px)'
        if (arrowText.current) arrowText.current.textContent = `${Math.round(h.arrow.distance / 5) * 5} m`
      }
      const l = lock.current
      if (l) {
        l.style.opacity = h.lock.visible ? '1' : '0'
        l.style.width = l.style.height = `${h.lock.size}px`
        l.style.transform = `translate3d(${h.lock.x * w - h.lock.size / 2}px, ${h.lock.y * hgt - h.lock.size / 2}px, 0)`
      }
      const f = photo.current
      if (f) {
        const s = h.photo.size
        f.style.opacity = h.photo.visible ? '1' : '0'
        f.style.width = `${s * 1.4}px`
        f.style.height = `${s}px`
        f.style.transform = `translate3d(${h.photo.x * w - s * 0.7}px, ${h.photo.y * hgt - s / 2}px, 0)`
        if (photoBar.current) photoBar.current.style.transform = `scaleX(${h.photo.progress})`
      }
      const goals = mission ? liveGoals(mission, h.time, h.progress, hits) : ([true, true, true] as [boolean, boolean, boolean])
      const next: Snap = {
        phase: h.phase, countdown: Math.ceil(h.countdown), progress: h.progress, total: h.total, combo: h.combo >= 5 ? h.combo : 0,
        hearts: h.hearts, maxHearts: h.maxHearts, shield: h.shield, superCharges: h.superCharges, lap: h.lap, laps: h.laps, wave: h.wave, waves: h.waves,
        boss: h.boss ? { ...h.boss, openLeft: 0 } : null, goals, photoOn: h.photo.visible, photoTitle: h.photo.title, empty: h.energy < 3,
      }
      const key = JSON.stringify(next)
      if (key !== last.current) {
        last.current = key
        setSnap(next)
      }
    },
  }), [mission])

  const fight = mission && ['zwerm', 'baas', 'jacht'].includes(mission.kind)
  const guns = mission && (mission.kind === 'zwerm' || mission.kind === 'baas')
  const flying = snap?.phase === 'fly' || snap?.phase === 'free'

  return (
    <div ref={root} className="pointer-events-none absolute inset-0 select-none overflow-hidden" style={{ touchAction: 'none' }}>
      <StickZone controls={controls} right={leftHanded} />

      {/* direction marker */}
      <div ref={arrow} className="absolute left-0 top-0 opacity-0 transition-opacity duration-150">
        <div className="absolute flex h-0 w-0 items-center justify-center">
          <div ref={arrowHead} className="absolute">
            <svg viewBox="0 0 40 40" className="-ml-5 -mt-5 h-10 w-10"><path d="M6 8 L34 20 L6 32 L13 20 Z" fill="#FFD60A" stroke="#141414" strokeWidth="4" strokeLinejoin="round" /></svg>
          </div>
          <span ref={arrowText} className="flight-ink-text absolute top-6 whitespace-nowrap font-comic text-base font-black" />
        </div>
      </div>

      {/* crosshair */}
      <div ref={lock} className="absolute left-0 top-0 opacity-0">
        <svg viewBox="0 0 100 100" className="h-full w-full motion-safe:animate-[spin_3s_linear_infinite]">
          {['#141414', '#FF5A4D'].map((c, i) => (
            <path key={c} d="M50 6 A44 44 0 0 1 94 50 M50 94 A44 44 0 0 1 6 50" fill="none" stroke={c} strokeWidth={i ? 7 : 14} strokeLinecap="round" />
          ))}
        </svg>
      </div>

      {/* viewfinder */}
      <div ref={photo} className="absolute left-0 top-0 opacity-0">
        <svg viewBox="0 0 140 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          {['#141414', '#FFFFFF'].map((c, i) => (
            <path key={c} d="M4 26 V4 H26 M114 4 H136 V26 M136 74 V96 H114 M26 96 H4 V74" fill="none" stroke={c} strokeWidth={i ? 3 : 7} />
          ))}
        </svg>
        <div className="absolute inset-x-4 -bottom-10 text-center">
          <span className="comic-heading inline-block border-2 border-ink bg-white px-2 py-0.5 text-lg text-ink">{snap?.photoTitle}</span>
          <div className="mt-1 h-3 overflow-hidden rounded-full border-2 border-ink bg-white"><div ref={photoBar} className="h-full origin-left bg-comic-green" /></div>
        </div>
      </div>

      {/* top bar */}
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 px-3 pt-[max(env(safe-area-inset-top),12px)] sm:px-5">
        <div className="flex items-start gap-2">
          <button type="button" onClick={onPause} aria-label="Pauze" className="pointer-events-auto flex h-14 w-14 shrink-0 items-center justify-center rounded-[12px] border-[3px] border-ink bg-white shadow-comic-sm active:translate-y-px">
            <PauseIcon className="h-7 w-7" />
          </button>
          {mission ? (
            <div className="flight-tag bg-comic-yellow px-3 py-1.5">
              <div className="flex items-center gap-2">
                <KindIcon kind={mission.kind} className="h-7 w-7" />
                <span className="comic-heading text-2xl text-ink sm:text-3xl">
                  {mission.kind === 'baas' ? `Ronde ${Math.min((snap?.boss?.phase ?? 1), snap?.boss?.phases ?? 3)}/${snap?.boss?.phases ?? 3}`
                    : mission.kind === 'jacht' ? 'Vang hem!'
                      : `${UNIT[mission.kind]} ${snap?.progress ?? 0}/${snap?.total ?? 0}`}
                </span>
              </div>
              {mission.kind === 'jacht' && <div className="mt-1 h-3.5 w-36 overflow-hidden rounded-full border-2 border-ink bg-white"><div ref={meter} className="h-full origin-left bg-comic-red" /></div>}
              <div className="mt-0.5 flex items-center gap-2">
                <span ref={time} className="parent-num min-w-[58px] text-xl tabular-nums text-ink">0.0</span>
                <span className="flex" aria-label={`${snap?.goals.filter(Boolean).length ?? 3} bliksems haalbaar`}>
                  {(snap?.goals ?? [true, true, true]).map((g, i) => <BoltMark key={i} on={g} className="h-5 w-5" />)}
                </span>
              </div>
            </div>
          ) : (
            <div className="flight-tag bg-white px-3 py-1.5">
              <div className="comic-heading text-xl text-ink">Vrij vliegen</div>
              {pagesLeft !== undefined && <div className="text-xs font-extrabold text-ink">{pagesLeft > 0 ? `Nog ${pagesLeft} stripplaatjes verstopt` : 'Alle plaatjes gevonden!'}</div>}
            </div>
          )}
        </div>
        <div className="flex flex-col items-end gap-1.5">
          {fight && snap && (
            <div className="flex items-center" role="img" aria-label={`${snap.hearts} van ${snap.maxHearts} harten`}>
              {Array.from({ length: snap.maxHearts }, (_, i) => <Heart key={i} full={i < snap.hearts} className="h-8 w-8 sm:h-9 sm:w-9" />)}
            </div>
          )}
          {snap && snap.shield > 0 && <PowerIcon id="shield" className="h-8 w-8" />}
          {pilot && <div className="flight-tag bg-comic-blue px-3 py-1 comic-heading text-xl text-ink">{pilot}</div>}
          {snap && snap.laps > 1 && <div className="flight-tag bg-white px-3 py-1 comic-heading text-xl text-ink">Ronde {snap.lap}/{snap.laps}</div>}
          {snap && snap.waves > 1 && <div className="flight-tag bg-white px-3 py-1 comic-heading text-xl text-ink">Golf {snap.wave}/{snap.waves}</div>}
        </div>
      </div>

      {/* boss bar */}
      {snap?.boss && flying && (
        <div className="absolute left-1/2 top-[max(env(safe-area-inset-top),12px)] mt-24 w-[min(330px,64vw)] -translate-x-1/2 text-center lg:mt-1">
          <div className="flex gap-1.5">
            {Array.from({ length: snap.boss.phases }, (_, i) => (
              <div key={i} className={`h-4 flex-1 -skew-x-12 border-[2.5px] border-ink ${i < snap.boss!.phases - snap.boss!.phase + 1 ? 'bg-comic-red' : 'bg-white/60'}`} />
            ))}
          </div>
          {snap.boss.open ? (
            <div className="mt-1.5">
              <div className="comic-heading flight-pop inline-block border-[3px] border-ink bg-comic-red px-3 py-1 text-2xl text-white">Boost op de knop!</div>
              <div className="mx-auto mt-1 h-3 w-40 overflow-hidden rounded-full border-2 border-ink bg-white"><div ref={bossTime} className="h-full origin-left bg-comic-yellow" /></div>
            </div>
          ) : snap.boss.cells > 0 ? (
            <div className="flight-ink-text mt-1 font-comic text-lg font-black">Nog {snap.boss.cells} {snap.boss.cells === 1 ? 'accu' : 'accu’s'}</div>
          ) : null}
        </div>
      )}

      {/* combo */}
      {snap && snap.combo > 0 && (
        <div key={snap.combo} className="flight-pop comic-heading absolute left-1/2 top-[24%] -translate-x-1/2 text-5xl text-comic-yellow [-webkit-text-stroke:2px_#141414] [paint-order:stroke_fill]">
          {snap.combo}×
        </div>
      )}

      {/* countdown */}
      {snap?.phase === 'countdown' && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div key={snap.countdown} className="flight-pop comic-heading text-[150px] text-comic-yellow drop-shadow-[8px_8px_0_#141414] [-webkit-text-stroke:5px_#141414] [paint-order:stroke_fill]">{snap.countdown}</div>
        </div>
      )}

      {/* radio */}
      {caption && (
        <div className={`absolute inset-x-3 top-[max(env(safe-area-inset-top),12px)] ${snap?.boss && flying ? 'mt-[186px] lg:mt-[104px]' : 'mt-[104px] lg:mt-[86px]'} flex justify-center`} role="status">
          <div className="flight-slide max-w-[440px] rounded-[14px] border-[3px] border-ink bg-white px-4 py-2 text-center font-display text-base font-black leading-snug text-ink shadow-comic-sm sm:text-lg">
            <span className="comic-heading mr-2 text-base text-red-text">Basis</span>{caption}
          </div>
        </div>
      )}

      {hint && flying && <Hint hint={hint} leftHanded={leftHanded} />}

      {/* buttons */}
      <div className={`absolute bottom-0 flex items-end gap-3 pb-[max(env(safe-area-inset-bottom),18px)] ${leftHanded ? 'left-0 flex-row-reverse pl-5' : 'right-0 pr-5'}`}>
        <div className="flex flex-col items-center gap-3">
          {snap && snap.superCharges > 0 && fight && (
            <RoundButton label="Superkracht" size={66} className="bg-comic-purple" onPress={() => controls.tap('super')}>
              <PowerIcon id="super" className="h-10 w-10" />
              <span className="absolute -right-1.5 -top-1.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-white font-display text-sm font-black text-ink">{snap.superCharges}</span>
            </RoundButton>
          )}
          <RoundButton label="Truc" size={70} className="bg-white" onPress={() => controls.tap('trick')}>
            <span className="comic-heading text-[21px] text-ink">Truc</span>
          </RoundButton>
        </div>
        <div className="flex flex-col items-center gap-3">
          {guns && <HoldKey button="fire" label="Zap" controls={controls} size={86} className="bg-comic-blue"><span className="comic-heading text-[30px] text-ink">Zap</span></HoldKey>}
          <div className="relative">
            <HoldKey button="boost" label="Boost" controls={controls} size={116} className={snap?.empty ? 'bg-stone-300' : 'bg-comic-red'}>
              <span className={`comic-heading text-[32px] ${snap?.empty ? 'text-ink' : 'text-white'}`}>Boost</span>
            </HoldKey>
            <svg viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[7px] -rotate-90">
              <circle cx="50" cy="50" r="46" fill="none" stroke="#141414" strokeWidth="7.5" />
              <circle ref={ring} cx="50" cy="50" r="46" fill="none" stroke="#FFD60A" strokeWidth="4" strokeDasharray="289" strokeLinecap="butt" />
            </svg>
          </div>
        </div>
      </div>
      <div className="absolute bottom-[max(env(safe-area-inset-bottom),14px)] left-1/2 hidden -translate-x-1/2 sm:block">
        <span ref={speed} className="flight-ink-text font-comic text-4xl font-black italic tabular-nums">0</span>
        <span className="flight-ink-text ml-1 font-comic text-lg font-black">km/u</span>
      </div>
    </div>
  )
})

function Hint({ hint, leftHanded }: { hint: 'steer' | 'boost' | 'fire'; leftHanded: boolean }) {
  const text = { steer: 'Sleep hier om te sturen', boost: 'Houd BOOST vast', fire: 'Houd ZAP vast' }[hint]
  const left = (hint === 'steer') !== leftHanded
  return (
    <div className={`absolute ${hint === 'steer' ? 'bottom-[230px]' : 'bottom-[250px]'} ${left ? 'left-6' : 'right-6'}`}>
      <div className="flight-bob rounded-[12px] border-[3px] border-ink bg-comic-yellow px-4 py-2 font-display text-lg font-black text-ink shadow-comic-sm">{text}</div>
      <svg viewBox="0 0 24 14" className={`h-4 w-7 ${left ? 'ml-8' : 'ml-auto mr-8'} -mt-[3px]`} aria-hidden="true"><path d="M2 0 L12 12 L22 0" fill="#FFD60A" stroke="#141414" strokeWidth="3" strokeLinejoin="round" /></svg>
    </div>
  )
}

/** The stick appears under the thumb, wherever that is. */
function StickZone({ controls, right }: { controls: FlightControls; right: boolean }) {
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null)
  const knob = useRef<HTMLDivElement>(null)
  const id = useRef<number | null>(null)
  const start = useRef({ x: 0, y: 0 })

  const move = (e: ReactPointerEvent): void => {
    if (e.pointerId !== id.current) return
    let dx = e.clientX - start.current.x
    let dy = e.clientY - start.current.y
    const d = Math.hypot(dx, dy)
    if (d > STICK_REACH) {
      dx *= STICK_REACH / d
      dy *= STICK_REACH / d
    }
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`
    const shape = (v: number): number => {
      const a = Math.abs(v) / STICK_REACH
      return a < 0.1 ? 0 : Math.sign(v) * Math.pow((a - 0.1) / 0.9, 1.25)
    }
    controls.setStick(shape(dx), -shape(dy))
  }
  const end = (e: ReactPointerEvent): void => {
    if (e.pointerId !== id.current) return
    id.current = null
    controls.setStick(0, 0)
    setOrigin(null)
  }
  return (
    <div
      data-testid="stick"
      className={`pointer-events-auto absolute bottom-0 top-[22%] w-[52%] ${right ? 'right-0' : 'left-0'}`}
      style={{ touchAction: 'none' }}
      onPointerDown={(e) => {
        if (id.current !== null) return
        id.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        start.current = { x: e.clientX, y: e.clientY }
        const box = e.currentTarget.getBoundingClientRect()
        setOrigin({ x: e.clientX - box.left, y: e.clientY - box.top })
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className={`absolute h-[132px] w-[132px] rounded-full border-[4px] border-ink/70 bg-white/25 ${origin ? '-translate-x-1/2 -translate-y-1/2' : `bottom-[max(env(safe-area-inset-bottom),34px)] opacity-75 ${right ? 'right-9' : 'left-9'}`}`}
        style={origin ? { left: origin.x, top: origin.y } : undefined}
      >
        <div ref={knob} key={origin ? 'live' : 'rest'} className="absolute left-1/2 top-1/2 -ml-8 -mt-8 h-16 w-16 rounded-full border-[4px] border-ink bg-white" />
      </div>
    </div>
  )
}

interface ButtonProps {
  label: string
  size: number
  className?: string
  children: React.ReactNode
}

function RoundButton({ label, size, className = '', children, onPress }: ButtonProps & { onPress(): void }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`pointer-events-auto relative flex items-center justify-center rounded-full border-[4px] border-ink shadow-[0_5px_0_#141414] active:translate-y-1 active:shadow-none ${className}`}
      style={{ width: size, height: size, touchAction: 'none' }}
      onPointerDown={(e) => { e.preventDefault(); onPress() }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  )
}

function HoldKey({ button, label, controls, size, className = '', children }: ButtonProps & { button: HoldButton; controls: FlightControls }) {
  const [down, setDown] = useState(false)
  const set = (on: boolean): void => {
    controls.hold(button, on)
    setDown(on)
  }
  return (
    <button
      type="button"
      aria-label={label}
      className={`pointer-events-auto relative flex items-center justify-center rounded-full border-[4px] border-ink transition-transform duration-75 ${down ? 'scale-95 brightness-110' : ''} ${className}`}
      style={{ width: size, height: size, touchAction: 'none' }}
      onPointerDown={(e) => {
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        set(true)
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onLostPointerCapture={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  )
}
