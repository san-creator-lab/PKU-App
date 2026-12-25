import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { artUrl } from '@/assets/manifest'
import { useHeroSprite } from '@/components/arcade/useHeroSprite'
import { ComicArrowLeft, ComicBolt, ComicCheck, ComicSpeaker, ComicStar } from '@/components/ComicIcons'
import { HeroFigure } from '@/components/HeroFigure'
import type {
  StripGameHandle,
  StripHudSnapshot,
  StripLevelCompleteResult,
} from '@/game/bridge'
import season1Raw from '@/game/content/season-1.json'
import type { ChapterDef, LevelDef, SeasonDef } from '@/game/content/types'
import {
  computeStripRewards,
  powerCardsForLoadout,
  powerLoadoutForDay,
} from '@/game/loadout'
import { mountStripGame } from '@/game/PhaserStripGame'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import {
  duckMusic,
  startLevelMusic,
  stopLevelMusic,
  unlockAudio,
} from '@/lib/audio'
import { todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { buzz, HAPTIC } from '@/lib/haptics'
import { speakLines, stopSpeaking } from '@/lib/voice'

const season1 = season1Raw as SeasonDef

function resolveLevel(levelId?: string): { chapter: ChapterDef; level: LevelDef; nextLevel: LevelDef | null } {
  for (const ch of season1.chapters) {
    const idx = ch.levels.findIndex((l) => l.id === levelId)
    if (idx !== -1) {
      return {
        chapter: ch,
        level: ch.levels[idx],
        nextLevel: ch.levels[idx + 1] ?? null,
      }
    }
  }
  const fallbackCh = season1.chapters[0]
  return {
    chapter: fallbackCh,
    level: fallbackCh.levels[0],
    nextLevel: fallbackCh.levels[1] ?? null,
  }
}

type Phase = 'briefing' | 'playing' | 'paused' | 'victory'

export function StripGameScreen() {
  const { levelId } = useParams<{ levelId?: string }>()
  const { chapter, level, nextLevel } = useMemo(() => resolveLevel(levelId), [levelId])
  const navigate = useNavigate()
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  const storyProgress = useAppStore((s) => s.storyProgress)
  const saveStoryProgress = useAppStore((s) => s.saveStoryProgress)
  const rewardStripLevel = useAppStore((s) => s.rewardStripLevel)
  const recordStripPlaySeconds = useAppStore((s) => s.recordStripPlaySeconds)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)
  const figure = {
    level: hero?.avatar_level ?? 1,
    suit: gear.equipped.suit,
    cape: gear.equipped.cape,
    helmet: gear.equipped.helmet,
  }
  // 84 px high in the game (`PanelRunScene`)
  const { image: heroImage, holder: heroHolder } = useHeroSprite(figure.level, gear.equipped, 168)
  const today = todayISO()

  const loadout = useMemo(
    () => powerLoadoutForDay(entries, gear.daily.potionsTaken, today, gear.dailyLog),
    [entries, gear.daily.potionsTaken, today, gear.dailyLog],
  )
  const powerCards = useMemo(() => powerCardsForLoadout(loadout), [loadout])

  const existingProgress = storyProgress.find((p) => p.level_id === level.id)
  const playLimitSeconds = gear.dailyPlayLimitMinutes * 60
  const remainingMinutes = Math.max(
    0,
    Math.ceil((playLimitSeconds - gear.daily.playSecondsToday) / 60),
  )
  const dailyLimitReached = gear.daily.playSecondsToday >= playLimitSeconds

  const [phase, setPhase] = useState<Phase>('briefing')
  const [activeLevelId, setActiveLevelId] = useState(level.id)
  const [hud, setHud] = useState<StripHudSnapshot>({
    panelIndex: 0,
    totalPanels: level.panels.length,
    hearts: loadout.maxHearts,
    maxHearts: loadout.maxHearts,
    shieldActive: loadout.shield,
    superCharges: loadout.superCharges,
    sparks: 0,
    boltsFound: [],
  })
  const [result, setResult] = useState<StripLevelCompleteResult | null>(null)

  if (activeLevelId !== level.id) {
    setActiveLevelId(level.id)
    setPhase('briefing')
    setResult(null)
  }

  const containerRef = useRef<HTMLDivElement | null>(null)
  const handleRef = useRef<StripGameHandle | null>(null)
  const runStartMsRef = useRef<number | null>(null)

  // Cleanup Phaser + audio whenever the URL :levelId changes
  useEffect(() => {
    stopLevelMusic()
    stopSpeaking()
    handleRef.current?.destroy()
    handleRef.current = null
  }, [level.id])

  // Cleanup Phaser + music + play-time recording on unmount
  useEffect(() => {
    return () => {
      stopLevelMusic()
      stopSpeaking()
      handleRef.current?.destroy()
      handleRef.current = null
      if (runStartMsRef.current !== null) {
        const secs = Math.round((Date.now() - runStartMsRef.current) / 1000)
        runStartMsRef.current = null
        if (secs > 0) void recordStripPlaySeconds(secs)
      }
    }
  }, [recordStripPlaySeconds])

  // Mount Phaser when entering 'playing'
  useEffect(() => {
    if (phase !== 'playing' || !containerRef.current || handleRef.current) return

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    runStartMsRef.current = Date.now()
    startLevelMusic()

    const bossAssetByChapter: Record<string, Parameters<typeof artUrl>[0]> = {
      stroomhuis: 'boss-mega-vonk',
      havenbrug: 'boss-anker-bot',
      parkweide: 'boss-storm-sproeier',
      kometenplein: 'boss-komeet-krak',
      wolkenpiek: 'boss-donder-reus',
      toren_duister: 'boss-dr-duister',
    }
    const bossAsset = bossAssetByChapter[chapter.id] ?? 'boss-mega-vonk'

    handleRef.current = mountStripGame(containerRef.current, {
      level,
      loadout,
      panelBg: chapter.panelBg,
      equippedAura: gear.equipped.aura,
      reducedMotion,
      heroImage: heroImage.current,
      heroSpriteUrl: artUrl('loek-held'),
      botSpriteUrl: artUrl('vonk-kruiper'),
      cloudSpriteUrl: artUrl('knetter-wolk'),
      bossSpriteUrl: artUrl(bossAsset),
      enemySpriteUrls: {
        vonk_kruiper: artUrl('vonk-kruiper'),
        knetter_wolk: artUrl('knetter-wolk'),
        meeuw_drone: artUrl('meeuw-drone'),
        sproei_bot: artUrl('sproei-bot'),
        kometen_bot: artUrl('kometen-bot'),
        donder_wolk: artUrl('donder-wolk'),
        schaduw_bot: artUrl('schaduw-bot'),
      },
      onHudChange: (nextHud) => setHud(nextHud),
      onPanelCheckpoint: () => buzz(HAPTIC.tap),
      onLevelComplete: (done) => {
        stopLevelMusic()
        buzz(HAPTIC.big)
        handleRef.current?.destroy()
        handleRef.current = null

        if (runStartMsRef.current !== null) {
          const secs = Math.round((Date.now() - runStartMsRef.current) / 1000)
          runStartMsRef.current = null
          if (secs > 0) void recordStripPlaySeconds(secs)
        }

        const rewards = computeStripRewards(existingProgress, {
          sparks: done.sparks,
          boltsFound: done.boltsFound,
        })
        setResult({ ...done, starsEarned: rewards.starsToAward })
        setPhase('victory')

        void saveStoryProgress({
          season_id: done.seasonId,
          chapter_id: done.chapterId,
          level_id: done.levelId,
          completed_at: new Date().toISOString(),
          stars_earned: rewards.starsToAward,
          bolts_found: done.boltsFound,
          attempts: done.attempts,
          best_time_ms: done.elapsedMs,
        })
        const chapterBadgeId = level.isBossLevel
          ? chapter.id === 'toren_duister'
            ? 'season1_hero'
            : `district_${chapter.id}`
          : undefined
        if (rewards.starsToAward > 0 || rewards.xpToAward > 0 || chapterBadgeId) {
          void rewardStripLevel(rewards.starsToAward, rewards.xpToAward, chapterBadgeId)
        }

        // Read the unlocked comic story card aloud with multi-character Dutch MP3s
        duckMusic(true)
        void speakLines(level.storyCard.lines.map((l) => l.text)).finally(() => {
          duckMusic(false)
        })
      },
    })
  }, [
    phase,
    level,
    chapter.id,
    chapter.panelBg,
    loadout,
    gear.equipped.aura,
    heroImage,
    existingProgress,
    saveStoryProgress,
    rewardStripLevel,
    recordStripPlaySeconds,
  ])

  function handleStart() {
    unlockAudio()
    buzz(HAPTIC.success)
    setResult(null)
    setPhase('playing')
  }

  function handleTogglePause() {
    if (phase === 'playing') {
      handleRef.current?.pause()
      stopLevelMusic()
      setPhase('paused')
    } else if (phase === 'paused') {
      handleRef.current?.resume()
      startLevelMusic()
      setPhase('playing')
    }
  }

  function handleReplay() {
    stopSpeaking()
    setResult(null)
    setPhase('playing')
  }

  function handleReadStoryAgain() {
    unlockAudio()
    void speakLines(level.storyCard.lines.map((l) => l.text))
  }

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-lg flex-col bg-paper p-4 pb-6">
      {heroHolder}
      {/* Top bar */}
      <header className="mb-3 flex items-center justify-between gap-2">
        <Link
          to="/strip"
          className="flex h-12 w-12 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white font-display text-xl font-black text-ink shadow-comic-sm"
          aria-label="Terug naar stadskaart"
        >
          <ComicArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1 text-center">
          <div className="font-display text-[11px] font-black uppercase tracking-wider text-comic-red">
            {chapter.title}
          </div>
          <h1 className="comic-heading truncate text-xl text-ink">
            Level {level.number}: {level.title}
          </h1>
        </div>
        {phase === 'playing' || phase === 'paused' ? (
          <button
            type="button"
            onClick={handleTogglePause}
            className="flex h-12 w-12 items-center justify-center rounded-[8px] border-[3px] border-ink bg-comic-yellow font-display text-lg font-black text-ink shadow-comic-sm"
            aria-label={phase === 'paused' ? 'Verder spelen' : 'Pauzeer'}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="#141414" aria-hidden="true">
              {phase === 'paused' ? (
                <polygon points="7,4 20,12 7,20" />
              ) : (
                <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
              )}
            </svg>
          </button>
        ) : (
          <div className="rounded-[8px] border-2 border-ink bg-white px-2.5 py-1.5 font-display text-xs font-black text-ink shadow-comic-sm">
            {remainingMinutes}m
          </div>
        )}
      </header>

      {/* BRIEFING SCREEN: Krachtkaarten van vandaag */}
      {phase === 'briefing' && (
        <div className="flex flex-1 flex-col gap-3">
          <section className="comic-panel flex items-center gap-3 bg-white p-3.5">
            <HeroFigure {...figure} className="h-28 w-[72px] shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="inline-block rounded border-2 border-ink bg-comic-yellow px-2 py-0.5 font-display text-[11px] font-black uppercase text-ink">
                Seizoen 1 · Bliksemstad
              </div>
              <p className="mt-1.5 font-display text-sm font-black leading-snug text-ink">
                {level.subtitle}
              </p>
              <p className="mt-1 text-xs font-bold text-stone-600">
                {level.panels.length} stripvakjes · 3 Bliksemmunten · 1 verhaalvakje
              </p>
              {existingProgress?.completed_at && (
                <div className="mt-1.5 inline-flex items-center gap-1 rounded border-2 border-ink bg-comic-green px-2 py-0.5 font-display text-[11px] font-black text-ink">
                  <ComicCheck className="h-3.5 w-3.5" />
                  <span>Wijklamp aan!</span>
                  <span>({existingProgress.bolts_found.length}/3 munten)</span>
                </div>
              )}
            </div>
          </section>

          {/* Today's Power Cards derived from the diary */}
          <section className="comic-panel bg-white p-3.5" aria-label="Krachtkaarten van vandaag">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="comic-heading text-base text-ink">
                Jouw Krachtkaarten vandaag
              </h2>
              <span className="font-display text-xs font-black text-stone-600">
                {powerCards.filter((c) => c.active).length}/5 aan
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {powerCards.map((card) => (
                <div
                  key={card.id}
                  className={`flex flex-col justify-between rounded-[8px] border-2 border-ink p-2.5 ${
                    card.active
                      ? 'bg-comic-green/30 shadow-comic-sm'
                      : 'bg-paper/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="min-w-0 truncate font-display text-xs font-black text-ink">
                      {card.name}
                    </span>
                    <span
                      className={`shrink-0 rounded border border-ink px-1.5 py-0.5 font-display text-[11px] font-black ${
                        card.active
                          ? 'bg-ink text-comic-yellow'
                          : 'bg-white text-stone-600'
                      }`}
                    >
                      {card.active ? 'AAN' : card.sourceLabel}
                    </span>
                  </div>
                  <span className="mt-1 text-[11px] font-bold text-stone-700">
                    {card.effect}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] font-bold text-stone-600">
              Je kunt altijd spelen! Extra logs en drankjes geven Flits meer krachten.
            </p>
          </section>

          {dailyLimitReached ? (
            <div className="comic-panel bg-comic-yellow p-4 text-center">
              <h2 className="comic-heading text-xl text-ink">
                Tijd voor een pauze!
              </h2>
              <p className="mt-1 text-sm font-bold text-ink">
                Je hebt vandaag {gear.dailyPlayLimitMinutes} minuten gespeeld. Morgen staat Bliksemstad weer voor je klaar!
              </p>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="btn-ghost mt-3 w-full"
              >
                Terug naar je dagboek
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleStart}
              className="btn-hero mt-auto min-h-[56px] w-full text-xl"
            >
              <ComicBolt className="h-6 w-6 shrink-0" />
              <span>START LEVEL {level.number}!</span>
            </button>
          )}
        </div>
      )}

      {/* ACTIVE GAMEPLAY (Phaser 3 canvas + one-thumb HUD) */}
      {(phase === 'playing' || phase === 'paused') && (
        <div className="flex flex-1 flex-col gap-2.5">
          {/* Compact HUD strip */}
          <div className="flex items-center justify-between gap-1.5 rounded-[8px] border-[3px] border-ink bg-white px-3 py-2 shadow-comic-sm">
            <div className="flex items-center gap-1" aria-label={`Hartjes: ${hud.hearts} van ${hud.maxHearts}`}>
              {Array.from({ length: hud.maxHearts }).map((_, idx) => (
                <svg key={idx} viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                  <path
                    d="M12 21 C4 15 2 11 2 7.5 C2 4 5 2.5 7.5 2.5 C9.6 2.5 11.2 3.8 12 5.6 C12.8 3.8 14.4 2.5 16.5 2.5 C19 2.5 22 4 22 7.5 C22 11 20 15 12 21 Z"
                    fill={idx < hud.hearts ? '#E62E2D' : '#FFFFFF'}
                    stroke="#141414"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                </svg>
              ))}
              {hud.shieldActive && (
                <span className="ml-0.5 rounded border border-ink bg-comic-blue px-1.5 py-0.5 font-display text-[11px] font-black text-white">
                  SCHILD
                </span>
              )}
            </div>

            <div className="rounded border-2 border-ink bg-comic-yellow px-2 py-0.5 font-display text-xs font-black text-ink">
              VAK {hud.panelIndex + 1}/{hud.totalPanels}
            </div>

            <div className="flex items-center gap-2 font-display text-xs font-black text-ink">
              <span className="inline-flex items-center gap-0.5">
                <ComicStar className="h-3.5 w-3.5" />
                {hud.sparks}
              </span>
              <span className="rounded border border-ink bg-comic-red px-1.5 py-0.5 text-white">
                {hud.boltsFound.length}/3
              </span>
            </div>
          </div>

          {hud.bossName && hud.bossHp !== undefined && hud.bossMaxHp !== undefined && (
            <div
              className={`flex items-center justify-between gap-2 rounded-[8px] border-[3px] border-ink px-3 py-1.5 text-white shadow-comic-sm ${
                hud.bossShield ? 'bg-comic-blue' : 'bg-comic-red'
              }`}
            >
              <span className="font-display text-xs font-black uppercase">
                {hud.bossShield
                  ? 'SCHILD! GEBRUIK SUPERKRACHT!'
                  : `EINDBAAS: ${hud.bossName} (FASE ${hud.bossPhase ?? 1})`}
              </span>
              <div className="flex items-center gap-1">
                {Array.from({ length: hud.bossMaxHp }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-3 w-5 rounded-[2px] border border-ink ${
                      i < (hud.bossHp ?? 0) ? 'bg-comic-yellow' : 'bg-ink/40'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Phaser 3 Canvas Container */}
          <div className="relative overflow-hidden rounded-[10px] border-[4px] border-ink bg-white shadow-comic">
            <div
              ref={containerRef}
              className="aspect-[390/480] w-full touch-none select-none"
            />
            {phase === 'paused' && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-ink/75 p-6 text-center">
                <div className="comic-panel w-full max-w-xs bg-white p-5">
                  <h2 className="comic-heading text-2xl text-ink">Even pauze</h2>
                  <div className="mt-4 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleTogglePause}
                      className="btn-hero w-full"
                    >
                      Verder spelen
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/')}
                      className="btn-ghost w-full"
                    >
                      Stoppen
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* One-thumb bottom control bar */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 rounded-[8px] border-2 border-ink bg-white px-3 py-2 text-xs font-bold text-ink">
              Tik = spring{loadout.boots ? ' (2× = turbo!)' : ''} · Houd vast = zweef
            </div>
            <button
              type="button"
              disabled={hud.superCharges <= 0}
              onClick={() => handleRef.current?.triggerSuperPower()}
              className={`flex min-h-[52px] shrink-0 items-center gap-1.5 rounded-[8px] border-[3px] border-ink px-3.5 font-display text-xs font-black uppercase shadow-comic-sm transition active:translate-y-0.5 ${
                hud.superCharges > 0
                  ? 'bg-comic-red text-white'
                  : 'bg-paper text-stone-500 opacity-60'
              }`}
            >
              <ComicBolt className="h-4 w-4 shrink-0" />
              <span>SUPER ({hud.superCharges})</span>
            </button>
          </div>
        </div>
      )}

      {/* VICTORY + UNLOCKED COMIC STORY CARD */}
      {phase === 'victory' && result && (
        <div className="flex flex-1 flex-col gap-3">
          <section className="comic-panel bg-comic-yellow p-4 text-center">
            <div className="inline-block rounded border-2 border-ink bg-ink px-3 py-0.5 font-display text-xs font-black uppercase text-comic-yellow">
              HOOFDSTUK {chapter.number} · LEVEL {level.number} GEHAALD!
            </div>
            <h2 className="comic-heading mt-2 text-3xl text-ink">
              WIJKLAMP AAN!
            </h2>
            <div className="mt-3 flex items-center justify-center gap-2">
              <div className="flex-1 rounded-[8px] border-2 border-ink bg-white p-2 shadow-comic-sm">
                <div className="inline-flex items-center gap-1 font-display text-lg font-black text-ink">
                  <ComicStar className="h-5 w-5" />+{result.starsEarned}
                </div>
                <div className="text-[11px] font-black uppercase text-stone-600">
                  Sterren
                </div>
              </div>
              <div className="flex-1 rounded-[8px] border-2 border-ink bg-white p-2 shadow-comic-sm">
                <div className="font-display text-lg font-black text-comic-red">
                  {result.boltsFound.length}/3
                </div>
                <div className="text-[11px] font-black uppercase text-stone-600">
                  Bliksemmunten
                </div>
              </div>
              <div className="flex-1 rounded-[8px] border-2 border-ink bg-white p-2 shadow-comic-sm">
                <div className="font-display text-lg font-black text-ink">
                  +25 XP
                </div>
                <div className="text-[11px] font-black uppercase text-stone-600">
                  Held-kracht
                </div>
              </div>
            </div>
          </section>

          {/* Unlocked Story Panel */}
          <section className="comic-panel bg-white p-4" aria-label="Ontgrendeld verhaalvakje">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="comic-heading text-lg text-comic-red">
                {level.storyCard.title}
              </h3>
              <button
                type="button"
                onClick={handleReadStoryAgain}
                className="flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-[6px] border-2 border-ink bg-comic-yellow px-3 font-display text-[13px] font-black text-ink shadow-comic-sm"
              >
                <ComicSpeaker className="h-5 w-5" />
                Lees voor
              </button>
            </div>
            <div className="flex items-start gap-3">
              <HeroFigure {...figure} className="h-24 w-[62px] shrink-0" />
              <div className="flex flex-1 flex-col gap-1.5">
                {level.storyCard.lines.map((line, i) => (
                  <p
                    key={i}
                    className={`rounded-[6px] border-2 border-ink px-2.5 py-1.5 font-display text-xs font-black leading-snug ${
                      line.speaker === 'dr_duister'
                        ? 'bg-comic-purple/20 text-ink'
                        : line.speaker === 'flits'
                          ? 'bg-comic-yellow/40 text-ink'
                          : 'bg-paper text-stone-800'
                    }`}
                  >
                    {line.text}
                  </p>
                ))}
              </div>
            </div>
          </section>

          <div className="mt-auto flex gap-2">
            <button
              type="button"
              onClick={handleReplay}
              className="btn-ghost flex-1"
            >
              Nog eens
            </button>
            {nextLevel ? (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking()
                  setResult(null)
                  setPhase('briefing')
                  navigate(`/strip/${nextLevel.id}`)
                }}
                className="btn-hero flex-[2]"
              >
                Volgende level
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/strip')}
                className="btn-hero flex-[2]"
              >
                Naar Bliksemstad
              </button>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
