import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ComicArrowLeft, ComicBook } from '@/components/ComicIcons'
import { powerLoadoutForDay } from '@/game/loadout'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { todayISO } from '@/lib/dates'
import { computeStampStatus } from './status'
import { parseGear } from '@/lib/economy'
import { buzz, HAPTIC } from '@/lib/haptics'
import { FlightAudio } from './audio/FlightAudio'
import {
  careerFrom, DAILY_FLIGHT_CLAIM, dailyFlight, districtIndex, FLIGHT_PAY, flightBadges, flightPowers, flightRewards, isDistrictOpen, missionAfter, nextMission, pagesRow, progressRow,
  type FlightRewards,
} from './career'
import { FlightEngine, guessTier, webglSupported } from './engine'
import { autopilot, type GameEvent, type MissionResult } from './sim/game'
import type { HeroAbilities } from './sim/hero'
import { DISTRICTS } from './sim/layout'
import { missionById, MISSIONS, PAGES, type MissionDef } from './sim/missions'
import { loadGhost, loadLocal, loadSettings, patchLocal, saveGhost, saveSettings, type FlightSettings, type GhostTrack } from './store'
import { Album } from './ui/Album'
import { FlightControls } from './ui/controls'
import { Hud, type HudHandle } from './ui/Hud'
import { CameraIcon, GearIcon } from './ui/icons'
import { BriefPanel, DuelPick, DuelTurn, HomePanel, MapPanel, PausePanel, ResultPanel, SettingsPanel } from './ui/panels'
import { CornerButton, Logo } from './ui/parts'
import { PhotoMode } from './ui/PhotoMode'
import { commentOn, Radio, type RadioLine } from './ui/radio'
import { TIERS, type Tier } from './view/Stage'
import './flight.css'

type View = 'loading' | 'home' | 'map' | 'album' | 'settings' | 'duel' | 'turn' | 'brief' | 'play' | 'result' | 'photo' | 'replay' | 'lost' | 'unsupported'

interface Finished {
  mission: MissionDef
  result: MissionResult
  rewards: FlightRewards & { daily: boolean; dailyCoins: number }
  unlocked: string | null
}

interface Duel {
  mission: MissionDef
  names: [string, string]
  times: number[]
  ghost: GhostTrack | null
}

const TIPS = [
  'Vlieg laag over het water. Dan laadt je boost sneller.',
  'Scheer vlak langs een muur voor stijlpunten.',
  'Laat de stick los en je vliegt vanzelf recht.',
  'Met TRUC rol je opzij. Handig als er iets op je af komt!',
  'Hoe meer je logt, hoe meer krachten je hebt.',
]

export default function FlightScreen() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const myProfile = useAppStore((s) => s.myProfile)
  const entries = useAppStore((s) => s.entries)
  const storyProgress = useAppStore((s) => s.storyProgress)
  const finishFlight = useAppStore((s) => s.finishFlight)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const heroId = hero?.id ?? 'held'
  const heroName = hero?.display_name?.split(' ')[0] || 'Held'
  const gear = parseGear(hero)
  const today = todayISO()
  const myRows = useMemo(() => storyProgress.filter((r) => r.profile_id === heroId), [storyProgress, heroId])
  const career = useMemo(() => careerFrom(myRows), [myRows])
  const abilities: HeroAbilities = useMemo(() => {
    const l = powerLoadoutForDay(entries, gear.daily.potionsTaken, today, gear.dailyLog)
    return { boots: l.boots, shield: l.shield, magnet: l.magnet, extraHeart: l.extraHeart, superCharges: Math.min(3, l.superCharges) }
  }, [entries, gear.daily.potionsTaken, gear.dailyLog, today])
  const powers = useMemo(() => flightPowers(abilities), [abilities])
  const status = useMemo(() => computeStampStatus(entries, gear, today), [entries, gear, today])
  const next = useMemo(() => nextMission(career), [career])
  const daily = useMemo(() => dailyFlight(career, today, heroId), [career, today, heroId])
  const dailyDone = gear.daily.claimed.includes(DAILY_FLIGHT_CLAIM)

  const canvas = useRef<HTMLCanvasElement>(null)
  const box = useRef<HTMLElement>(null)
  const hud = useRef<HudHandle>(null)
  const engine = useRef<FlightEngine | null>(null)
  const radio = useRef<Radio | null>(null)
  const controls = useRef<FlightControls | null>(null)
  const played = useRef(0)
  const pagesFound = useRef<number[]>([])
  const [view, setView] = useState<View>('loading')
  const [progress, setProgress] = useState(0)
  const [caption, setCaption] = useState<RadioLine | null>(null)
  const [district, setDistrict] = useState(0)
  const [mission, setMission] = useState<MissionDef | null>(null)
  const [isDaily, setIsDaily] = useState(false)
  const [hasGhost, setHasGhost] = useState(false)
  const [paused, setPaused] = useState(false)
  const [finished, setFinished] = useState<Finished | null>(null)
  const [duel, setDuel] = useState<Duel | null>(null)
  const [settings, setSettings] = useState<FlightSettings>(loadSettings)
  const [backTo, setBackTo] = useState<View>('home')
  const [hint, setHint] = useState<'steer' | 'boost' | 'fire' | null>(null)
  const [generation, setGeneration] = useState(0)
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)])

  const secondsLeft = Math.max(0, gear.dailyPlayLimitMinutes * 60 - gear.daily.playSecondsToday)
  const limitReached = secondsLeft <= 0

  // -- latest values for callbacks that live as long as the engine
  const live = useRef({ career, mission, view, isDaily, dailyDone, abilities, duel, secondsLeft, settings, paused })
  useEffect(() => {
    live.current = { career, mission, view, isDaily, dailyDone, abilities, duel, secondsLeft, settings, paused }
  })

  const cityStatus = useMemo(() => ({ heroName, streak: hero?.streak_current ?? 0, stamps: status.stamps, dayComplete: status.complete, completeDays: status.completeDays, districtStars: career.districts }), [heroName, hero?.streak_current, status, career.districts])
  const look = useMemo(() => ({ suit: gear.equipped.suit, helmet: gear.equipped.helmet, cape: gear.equipped.cape, pet: gear.equipped.pet, aura: gear.equipped.aura }), [gear.equipped.suit, gear.equipped.helmet, gear.equipped.cape, gear.equipped.pet, gear.equipped.aura])

  /** Books flown time (and found pages) once, also when leaving half-way. */
  const book = useCallback((extra: Partial<Parameters<typeof finishFlight>[0]> = {}): void => {
    const seconds = played.current
    played.current = 0
    const found = pagesFound.current.filter((id) => !live.current.career.pages.includes(id))
    pagesFound.current = []
    const rows = [...(extra.rows ?? [])]
    const badges = [...(extra.badges ?? [])]
    if (found.length) {
      const row = pagesRow(live.current.career, found, new Date().toISOString())
      rows.push(row)
      if (row.bolts_found.length >= PAGES.length) badges.push('flight_pages')
    }
    if (seconds < 1 && !rows.length) return
    void finishFlight({
      rows,
      coins: (extra.coins ?? 0) + found.length * FLIGHT_PAY.page,
      xp: (extra.xp ?? 0) + found.length * FLIGHT_PAY.pageXp,
      badges,
      playSeconds: seconds,
      claim: extra.claim,
    })
  }, [finishFlight])

  const onFinish = useCallback((result: MissionResult): void => {
    const { career: c, mission: m, isDaily: d, dailyDone: done, duel: match } = live.current
    if (!m) return
    buzz(HAPTIC.big)
    if (match) {
      const ghost = engine.current?.exportGhost('duel', match.names[match.times.length]) ?? null
      window.setTimeout(() => {
        setDuel({ ...match, times: [...match.times, result.time], ghost: match.ghost ?? ghost })
        setView('turn')
      }, 2600)
      book()
      return
    }
    const ms = Math.round(result.time * 1000)
    const now = new Date().toISOString()
    const rewards = flightRewards(c, m.id, result.stars, ms)
    const bonus = d && !done
    const source = missionById(m.id) ?? m
    const after = careerFrom([
      ...myRowsRef.current.filter((r) => r.level_id !== m.id),
      { ...(progressRow(c, source, result.stars, ms, now, null)), profile_id: heroId, id: 'x', family_id: '', created_at: now, updated_at: now } as (typeof myRowsRef.current)[number],
    ])
    const opened = DISTRICTS.findIndex((_, i) => !isDistrictOpen(c, i) && isDistrictOpen(after, i))
    const old = myRowsRef.current.find((r) => r.level_id === m.id)
    book({
      rows: [progressRow(c, source, result.stars, ms, now, old?.completed_at ?? null)],
      coins: rewards.coins + (bonus ? FLIGHT_PAY.daily : 0),
      xp: rewards.xp + (bonus ? FLIGHT_PAY.dailyXp : 0),
      badges: flightBadges(c, m, result.stars, result.tricks),
      claim: bonus ? DAILY_FLIGHT_CLAIM : undefined,
    })
    const ghost = engine.current?.exportGhost(`${heroId}:${m.id}`, heroName)
    if (ghost && !d) void saveGhost(ghost)
    setFinished({ mission: m, result, rewards: { ...rewards, daily: bonus, dailyCoins: FLIGHT_PAY.daily }, unlocked: opened > 0 ? DISTRICTS[opened].name : null })
    window.setTimeout(() => {
      if (live.current.view === 'play') setView('result')
    }, 2400)
  }, [book, heroId, heroName])

  const myRowsRef = useRef(myRows)
  useEffect(() => { myRowsRef.current = myRows })

  const onEvent = useCallback((e: GameEvent): void => {
    const game = engine.current?.game
    if (!game) return
    if (radio.current) commentOn(e, game, radio.current)
    if (e.type === 'gate' || e.type === 'lamp' || e.type === 'pickup') buzz(HAPTIC.tap)
    else if (e.type === 'bonk' || e.type === 'ouch' || e.type === 'bossHit') buzz(HAPTIC.success)
    if (e.type === 'page') pagesFound.current.push(e.id)
    if (e.type === 'finish') onFinish(e.result)
  }, [onFinish])

  // -- engine life cycle ------------------------------------------------------
  const initial = useRef({ look, cityStatus })
  useEffect(() => {
    const target = canvas.current
    const frame = box.current
    if (!target || !frame) return
    if (!webglSupported()) {
      setView('unsupported')
      return
    }
    const stored = loadSettings()
    const tier: Tier = stored.quality === 'auto' ? (loadLocal().tier ?? guessTier()) : stored.quality
    const audio = FlightAudio.create()
    let e: FlightEngine
    try {
      e = new FlightEngine(target, tier, audio, initial.current.look)
    } catch {
      audio?.dispose()
      setView('unsupported')
      return
    }
    engine.current = e
    e.autoTier = stored.quality === 'auto'
    e.calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    e.setStatus(initial.current.cityStatus)
    const pad = new FlightControls()
    pad.invert = stored.invert
    pad.enabled = false
    controls.current = pad
    const voice = new Radio(audio, setCaption)
    radio.current = voice
    e.onLost = () => setView('lost')
    e.onReplayEnd = () => setView('result')
    let clock = performance.now()
    let hintAt = 0
    e.onFrame = (h) => {
      const now = performance.now()
      const dt = Math.min(0.1, (now - clock) / 1000)
      clock = now
      const game = e.game
      if (!game || h.phase === 'menu' || h.phase === 'photo' || h.phase === 'replay') return
      hud.current?.draw(h, game.hits)
      const flying = (game.phase === 'fly' || game.phase === 'free') && !e.isPaused
      if (flying) {
        played.current += dt
        if (e.demo) return
        pad.autoFire = live.current.settings.assist === 'veel'
        e.input = pad.sample(e.input, Boolean(game.lock))
        // first flights: show the next thing to try, never more than one
        if (now - hintAt > 350) {
          hintAt = now
          const guns = game.mission?.kind === 'zwerm' || game.mission?.kind === 'baas'
          setHint(live.current.career.done.size > 2 ? null : pad.used.steer < 40 && game.time > 0.6 ? 'steer' : pad.used.boost < 50 && (game.time > 5 || game.phase === 'free') ? 'boost' : guns && pad.used.fire < 30 ? 'fire' : null)
        }
      }
    }
    const fit = (): void => e.resize(frame.clientWidth, frame.clientHeight)
    const watcher = new ResizeObserver(fit)
    watcher.observe(frame)
    // same hook as the store: lets the browser checks fly a mission on autopilot
    const w = window as unknown as { __appStore?: unknown; __flight?: unknown }
    if (w.__appStore) w.__flight = { engine: e, autopilot }
    let alive = true
    void e.load((f) => { if (alive) setProgress(f) }).then(() => {
      if (!alive) return
      fit()
      e.start()
      audio?.start()
      setView('home')
    }).catch(() => { if (alive) setView('unsupported') })
    // sound may only start after a touch
    const wake = (): void => audio?.resume()
    window.addEventListener('pointerdown', wake)
    window.addEventListener('keydown', wake)
    return () => {
      alive = false
      watcher.disconnect()
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', wake)
      if (e.autoTier) patchLocal({ tier: e.stage.tier })
      voice.clear()
      pad.dispose()
      e.dispose()
      audio?.dispose()
      engine.current = null
    }
  }, [generation])

  useEffect(() => { if (engine.current) engine.current.onEvent = onEvent }, [onEvent, generation, view])
  useEffect(() => { engine.current?.setStatus(cityStatus) }, [cityStatus])
  useEffect(() => { engine.current?.setLook(look) }, [look])
  useEffect(() => () => book(), [book])

  // free flight ends quietly when today's time is up; missions may finish
  useEffect(() => {
    if (view !== 'play' || mission || paused) return
    const timer = window.setInterval(() => {
      const left = live.current.secondsLeft - played.current
      if (left < 45 && left > 0) radio.current?.sayOnce('time', 'Nog even, dan is het tijd voor een pauze.', 9999, 3)
      if (left <= 0) {
        radio.current?.say('Tijd voor een pauze! Tot morgen, held.', 4)
        book()
        engine.current?.toMenu()
        setView('home')
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [view, mission, paused, book])

  // -- navigation -------------------------------------------------------------
  const tap = (): void => {
    engine.current?.audio?.resume()
    engine.current?.audio?.tap()
  }

  const goHome = useCallback((): void => {
    book()
    radio.current?.clear()
    setPaused(false)
    setMission(null)
    setIsDaily(false)
    setDuel(null)
    setFinished(null)
    if (controls.current) controls.current.enabled = false
    engine.current?.toMenu('home')
    setView('home')
  }, [book])

  const openMap = (i = district): void => {
    book()
    radio.current?.clear()
    setPaused(false)
    setMission(null)
    setIsDaily(false)
    setDuel(null)
    setFinished(null)
    setDistrict(i)
    if (engine.current?.game) engine.current.toMenu('map', i)
    else engine.current?.setMenuView('map', i)
    setView('map')
  }

  const prepare = async (m: MissionDef, asDaily = false): Promise<void> => {
    const e = engine.current
    if (!e) return
    radio.current?.clear()
    const ghost = asDaily ? null : await loadGhost(`${heroId}:${m.id}`)
    const racing = ['race', 'jacht', 'lampen', 'redding', 'foto'].includes(m.kind)
    e.startMission(m, abilities, settings.assist, racing ? ghost : null)
    setHasGhost(Boolean(racing && ghost))
    setMission(m)
    setIsDaily(asDaily)
    setFinished(null)
    setPaused(false)
    setView('brief')
    radio.current?.say(m.brief.join(' '), 5)
  }

  const takeOff = (): void => {
    const e = engine.current
    if (!e?.game) return
    e.audio?.resume()
    radio.current?.clear()
    if (controls.current) {
      controls.current.enabled = true
      controls.current.release()
      controls.current.onPause = () => pause(!live.current.paused)
    }
    played.current = 0
    e.game.begin()
    e.audio?.count(false)
    setView('play')
  }

  const pause = (on: boolean): void => {
    if (live.current.view !== 'play' || engine.current?.game?.phase === 'done') return
    engine.current?.setPaused(on)
    controls.current?.release()
    if (on) radio.current?.clear()
    setPaused(on)
  }

  const freeFlight = (): void => {
    const e = engine.current
    if (!e) return
    radio.current?.clear()
    setMission(null)
    setPaused(false)
    e.startFree(abilities, settings.assist, career.pages)
    if (controls.current) {
      controls.current.enabled = true
      controls.current.release()
      controls.current.onPause = () => pause(!live.current.paused)
    }
    played.current = 0
    setView('play')
    radio.current?.say(career.pages.length < PAGES.length ? 'De stad is van jou! Er zijn stripplaatjes verstopt.' : 'De stad is van jou. Geniet ervan!', 2)
  }

  const duelTurn = (d: Duel): void => {
    engine.current?.startMission(d.mission, { boots: true, shield: false, magnet: false, extraHeart: false, superCharges: 1 }, settings.assist, d.ghost)
    setMission(d.mission)
    setDuel(d)
    setView('turn')
  }

  const change = (s: FlightSettings): void => {
    setSettings(s)
    saveSettings(s)
    const e = engine.current
    if (!e) return
    if (controls.current) controls.current.invert = s.invert
    if (e.game) e.game.hero.assist = s.assist
    e.autoTier = s.quality === 'auto'
    if (s.quality !== 'auto' && s.quality !== e.stage.tier) e.stage.setTier(s.quality)
  }

  useEffect(() => {
    const away = (): void => { if (document.hidden) pause(true) }
    document.addEventListener('visibilitychange', away)
    return () => document.removeEventListener('visibilitychange', away)
  })

  const wantsAlbum = params.get('open') === 'album'
  const opened = useRef(false)
  useEffect(() => {
    if (view === 'home' && wantsAlbum && !opened.current) {
      opened.current = true
      setView('album')
    }
  }, [view, wantsAlbum])

  const onStar = useCallback((i: number): void => {
    engine.current?.audio?.star(i)
    buzz(HAPTIC.tap)
  }, [])

  const duelMissions = useMemo(() => {
    const races = MISSIONS.filter((m) => m.kind === 'race')
    const mine = races.filter((m) => career.done.has(m.id))
    return mine.length ? mine : races.slice(0, 1)
  }, [career.done])
  const rival = familyProfiles.find((p) => p.id !== heroId)?.display_name?.split(' ')[0] || 'Sidekick'
  const inMenu = view === 'home' || view === 'map' || view === 'album' || view === 'settings' || view === 'duel'
  const showCaption = settings.captions ? (caption?.text ?? null) : null

  return (
    <main ref={box} className="fixed inset-0 overflow-hidden bg-comic-blue" data-flight={view} data-paused={paused || undefined}>
      <canvas ref={canvas} key={generation} className="absolute inset-0 h-full w-full" />

      {view === 'loading' && (
        <div className="flight-burst absolute inset-0 flex flex-col items-center justify-center gap-8 bg-comic-yellow p-6 text-center">
          <Logo className="text-[clamp(64px,17vw,150px)]" />
          <div className="w-full max-w-[420px]">
            <div className="h-7 -skew-x-12 overflow-hidden border-[4px] border-ink bg-white" role="progressbar" aria-label="Laden" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <div className="h-full border-r-[4px] border-ink bg-comic-red transition-[width] duration-300" style={{ width: `${progress * 100}%` }} />
            </div>
            <p className="mt-4 font-display text-lg font-black text-ink">{tip}</p>
          </div>
        </div>
      )}

      {(view === 'unsupported' || view === 'lost') && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-paper p-6 text-center">
          <h1 className="comic-heading text-4xl text-ink">{view === 'lost' ? 'Even opnieuw opstijgen' : 'Vliegen lukt hier niet'}</h1>
          <p className="max-w-sm font-display text-lg font-bold text-ink">{view === 'lost' ? 'Het beeld is weggevallen. Je bliksems zijn bewaard.' : 'Dit apparaat kan de stad niet tekenen. Het stripavontuur werkt wel!'}</p>
          <div className="flex flex-wrap justify-center gap-3">
            {view === 'lost' && <button type="button" className="btn-gold" onClick={() => { setProgress(0); setView('loading'); setGeneration((g) => g + 1) }}>Opnieuw</button>}
            <Link to="/strip" className="btn-hero">Naar het stripavontuur</Link>
            <Link to="/" className="btn-ghost">Naar de Basis</Link>
          </div>
        </div>
      )}

      {(inMenu || view === 'brief' || view === 'turn') && (
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3 pt-[max(env(safe-area-inset-top),12px)] sm:p-5 lg:right-[470px] landscape:max-lg:right-[calc(52%+4px)]">
          <button
            type="button"
            onClick={() => { tap(); if (view === 'home') navigate('/'); else if (view === 'brief') openMap(mission ? districtIndex(mission.district) : 0); else if (view === 'settings' && backTo === 'play') setView('play'); else goHome() }}
            className="flex min-h-[56px] items-center gap-2 rounded-[12px] border-[3px] border-ink bg-white px-4 font-display text-lg font-black text-ink shadow-comic-sm active:translate-y-px"
          >
            <ComicArrowLeft className="h-6 w-6" />{view === 'home' ? 'Basis' : 'Terug'}
          </button>
          {view === 'home' && (
            <div className="flex gap-2 landscape:max-lg:flex-col">
              <CornerButton label="Album" onClick={() => { tap(); setView('album') }}><ComicBook className="h-8 w-8" /></CornerButton>
              <CornerButton label="Foto maken" onClick={() => { tap(); setBackTo('home'); engine.current?.enterPhoto(); setView('photo') }}><CameraIcon className="h-8 w-8" /></CornerButton>
              <CornerButton label="Instellingen" onClick={() => { tap(); setBackTo('home'); setView('settings') }}><GearIcon className="h-8 w-8" /></CornerButton>
            </div>
          )}
        </div>
      )}

      {view === 'home' && (
          <HomePanel
            career={career} next={next} daily={daily} dailyDone={dailyDone} dailyCoins={FLIGHT_PAY.daily} powers={powers} restMinutes={Math.ceil(secondsLeft / 60)}
            onMission={(m) => { tap(); void prepare(m) }}
            onDaily={() => { tap(); void prepare(daily.mission, true) }}
            onMap={() => { tap(); openMap(districtIndex(next.district)) }}
            onFree={() => { tap(); freeFlight() }}
            onDuel={() => { tap(); setView('duel') }}
          />
      )}
      {view === 'map' && <MapPanel career={career} district={district} onDistrict={(i) => { tap(); setDistrict(i); engine.current?.setMenuView('map', i) }} onMission={(m) => { tap(); if (limitReached) goHome(); else void prepare(m) }} />}
      {view === 'album' && <Album profileId={heroId} pages={career.pages} onCamera={() => { setBackTo('album'); engine.current?.enterPhoto(); setView('photo') }} />}
      {view === 'duel' && <DuelPick missions={duelMissions} names={[heroName, rival]} onStart={(m, names) => { tap(); duelTurn({ mission: m, names, times: [], ghost: null }) }} />}
      {view === 'turn' && duel && <DuelTurn names={duel.names} times={duel.times} mission={duel.mission} onFly={() => { if (duel.times.length === 1) duelTurn(duel); takeOff() }} onRematch={() => duelTurn({ ...duel, times: [], ghost: null })} onHome={goHome} />}
      {view === 'settings' && <SettingsPanel settings={settings} tierName={TIERS[engine.current?.stage.tier ?? 1].name} onChange={change} onSound={() => engine.current?.audio?.applyVolumes()} onBack={() => { tap(); setView(backTo) }} />}
      {view === 'brief' && mission && <BriefPanel mission={mission} career={career} powers={powers} ghost={hasGhost} note={isDaily ? `Dagvlucht · ${daily.label}` : null} onFly={takeOff} />}

      {view === 'play' && controls.current && (
        <div className={paused ? 'pointer-events-none opacity-0' : ''}>
          <Hud ref={hud} mission={mission} controls={controls.current} leftHanded={settings.leftHanded} caption={showCaption} pilot={duel ? duel.names[duel.times.length] : null} hint={hint} pagesLeft={mission ? undefined : PAGES.length - career.pages.length - pagesFound.current.length} onPause={() => pause(true)} />
        </div>
      )}
      {view === 'play' && paused && (
        <PausePanel
          mission={mission}
          onResume={() => pause(false)}
          onAgain={() => { if (duel) duelTurn(duel); else if (mission) void prepare(mission, isDaily) }}
          onPhoto={() => { setBackTo('play'); engine.current?.enterPhoto(); setView('photo') }}
          onSettings={() => { setBackTo('play'); setView('settings') }}
          onQuit={() => { tap(); if (mission && !duel) openMap(districtIndex(mission.district)); else goHome() }}
        />
      )}
      {view === 'result' && finished && (
        <ResultPanel
          {...finished} career={career} next={missionAfter(career, missionById(finished.mission.id) ?? finished.mission)} limit={limitReached}
          onStar={onStar}
          onNext={() => { tap(); const n = missionAfter(career, missionById(finished.mission.id) ?? finished.mission); if (n) void prepare(n) }}
          onAgain={() => { tap(); void prepare(finished.mission, isDaily) }}
          onReplay={() => { engine.current?.startReplay(); setView('replay') }}
          onPhoto={() => { setBackTo('result'); engine.current?.enterPhoto(); setView('photo') }}
          onMap={() => { tap(); openMap(districtIndex(finished.mission.district)) }}
        />
      )}
      {view === 'replay' && (
        <>
          <div className="flight-bar-top" /><div className="flight-bar-bottom" />
          <p className="comic-heading absolute left-5 top-[max(env(safe-area-inset-top),14px)] text-2xl text-white">Herhaling</p>
          <button type="button" className="btn-hero absolute right-4 top-[max(env(safe-area-inset-top),10px)]" onClick={() => { engine.current?.stopReplay(); setView('result') }}>Klaar</button>
        </>
      )}
      {view === 'photo' && engine.current && (
        <PhotoMode
          engine={engine.current} profileId={heroId} heroName={heroName} issue={career.total + 1} title={mission?.title ?? (engine.current.game ? 'Boven de stad' : `Held van ${DISTRICTS[districtIndex(next.district)].name.replace(/^(De|Het) /, '')}`)}
          onSaved={() => buzz(HAPTIC.success)}
          onClose={() => { engine.current?.leavePhoto(); if (backTo === 'play') { engine.current?.setPaused(true); setPaused(true) } setView(backTo) }}
        />
      )}
    </main>
  )
}
