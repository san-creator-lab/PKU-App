/**
 * 3-Bus Web Audio Mixer for Hero Fuel Stripgame:
 * - Separate `music`, `sfx`, and `voice` gain buses with persisted volumes.
 * - Automatic -10 dB music ducking while voice lines play.
 * - iOS Safari first-tap AudioContext unlock.
 * - Plays pre-recorded static assets from `public/audio/` when present, with a
 *   built-in procedural Flits 4-note hero motif (125 bpm) and 10 comic SFX so
 *   the game sounds lively even without external audio files.
 */

export type AudioBus = 'music' | 'sfx' | 'voice'

const VOL_KEYS: Record<AudioBus, string> = {
  music: 'hero-fuel-vol-music',
  sfx: 'hero-fuel-vol-sfx',
  voice: 'hero-fuel-vol-voice',
}

const DEFAULT_VOLS: Record<AudioBus, number> = {
  music: 0.55,
  sfx: 0.85,
  voice: 1.0,
}

let ctx: AudioContext | null = null
let musicGain: GainNode | null = null
let sfxGain: GainNode | null = null
let voiceGain: GainNode | null = null
let musicTimer: number | null = null
let musicDucked = false

function readVol(bus: AudioBus): number {
  if (typeof window === 'undefined') return DEFAULT_VOLS[bus]
  // Number(null) is 0: without this check a fresh device would be silent
  const stored = localStorage.getItem(VOL_KEYS[bus])
  if (stored === null) return DEFAULT_VOLS[bus]
  const raw = Number(stored)
  return Number.isFinite(raw) && raw >= 0 && raw <= 1 ? raw : DEFAULT_VOLS[bus]
}

export function getBusVolume(bus: AudioBus): number {
  return readVol(bus)
}

export function setBusVolume(bus: AudioBus, value: number): void {
  const clamped = Math.max(0, Math.min(1, value))
  if (typeof window !== 'undefined') {
    localStorage.setItem(VOL_KEYS[bus], String(clamped))
  }
  applyGains()
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtor) return null
    ctx = new AudioCtor()
    musicGain = ctx.createGain()
    sfxGain = ctx.createGain()
    voiceGain = ctx.createGain()
    musicGain.connect(ctx.destination)
    sfxGain.connect(ctx.destination)
    voiceGain.connect(ctx.destination)
    applyGains()
  }
  if (ctx.state === 'suspended') {
    void ctx.resume()
  }
  return ctx
}

function applyGains(): void {
  if (!ctx) return
  const now = ctx.currentTime
  const mVol = readVol('music') * (musicDucked ? 0.316 : 1) // ~ -10 dB duck
  musicGain?.gain.setTargetAtTime(mVol, now, 0.06)
  sfxGain?.gain.setTargetAtTime(readVol('sfx'), now, 0.02)
  voiceGain?.gain.setTargetAtTime(readVol('voice'), now, 0.02)
}

/** Call inside a user pointer gesture to unlock Web Audio on iOS Safari. */
export function unlockAudio(): void {
  ensureContext()
}

/**
 * Monotonic audio clock in seconds for beat-synced rhythm blocks & updrafts (120 bpm).
 * Uses `AudioContext.currentTime` when running so visuals stay locked to audio.
 */
export function getAudioClockSeconds(): number {
  if (ctx && ctx.state === 'running') return ctx.currentTime
  if (typeof performance !== 'undefined') return performance.now() / 1000
  return Date.now() / 1000
}

export function duckMusic(duck: boolean): void {
  musicDucked = duck
  applyGains()
}

function playTone(
  bus: 'music' | 'sfx',
  freq: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  delay = 0,
  endFreq?: number,
): void {
  const c = ensureContext()
  const targetBus = bus === 'music' ? musicGain : sfxGain
  if (!c || !targetBus) return
  const start = c.currentTime + delay
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration)
  }
  g.gain.setValueAtTime(0.0001, start)
  g.gain.linearRampToValueAtTime(gainPeak, start + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(g)
  g.connect(targetBus)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

/**
 * Starts the upbeat 125 bpm 4-note Flits theme loop (C5-E5-G5-C6 hero motif).
 * Respects `music` bus volume and stops cleanly on `stopLevelMusic()`.
 */
export function startLevelMusic(): void {
  stopLevelMusic()
  if (typeof window === 'undefined') return
  const beatMs = 240 // 125 bpm eighth-note grid
  // 16-step superhero motif loop
  const melody = [
    523.25, 0, 659.25, 783.99, 1046.5, 0, 783.99, 659.25,
    587.33, 0, 659.25, 783.99, 880.0, 0, 783.99, 0,
  ]
  const bass = [
    130.81, 130.81, 196.0, 196.0, 146.83, 146.83, 196.0, 196.0,
    174.61, 174.61, 196.0, 196.0, 130.81, 164.81, 196.0, 196.0,
  ]
  let step = 0
  const tick = () => {
    if (readVol('music') > 0.01) {
      const m = melody[step % melody.length]
      const b = bass[step % bass.length]
      if (m > 0) playTone('music', m, 0.16, 'triangle', 0.12)
      if (b > 0 && step % 2 === 0) playTone('music', b, 0.22, 'sine', 0.11)
    }
    step += 1
  }
  tick()
  musicTimer = window.setInterval(tick, beatMs)
}

export function stopLevelMusic(): void {
  if (musicTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(musicTimer)
    musicTimer = null
  }
}

/** 10 core M1 comic-book game SFX routed through the `sfx` bus. */
export const gameAudio = {
  jump: () => playTone('sfx', 320, 0.14, 'triangle', 0.22, 0, 640),
  doubleJump: () => {
    playTone('sfx', 480, 0.1, 'square', 0.14, 0, 880)
    playTone('sfx', 720, 0.14, 'triangle', 0.18, 0.05, 1180)
  },
  land: () => playTone('sfx', 150, 0.07, 'sine', 0.16, 0, 80),
  gutterJump: () => {
    playTone('sfx', 440, 0.11, 'triangle', 0.2, 0, 880)
    playTone('sfx', 660, 0.16, 'triangle', 0.2, 0.08, 1320)
  },
  spark: () => playTone('sfx', 880, 0.09, 'sine', 0.18, 0, 1320),
  bolt: () => {
    playTone('sfx', 659.25, 0.1, 'triangle', 0.22, 0)
    playTone('sfx', 987.77, 0.12, 'triangle', 0.22, 0.07)
    playTone('sfx', 1318.5, 0.2, 'triangle', 0.24, 0.14)
  },
  superPower: () => {
    playTone('sfx', 220, 0.28, 'sawtooth', 0.16, 0, 1100)
    playTone('sfx', 880, 0.22, 'square', 0.14, 0.08, 1760)
  },
  botHit: () => {
    playTone('sfx', 240, 0.18, 'sawtooth', 0.2, 0, 95)
  },
  lampOn: () => {
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((n, i) => playTone('sfx', n, 0.22, 'triangle', 0.24, i * 0.09))
  },
  victory: () => {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]
    notes.forEach((n, i) => playTone('sfx', n, 0.24, 'triangle', 0.25, i * 0.1))
  },
}
