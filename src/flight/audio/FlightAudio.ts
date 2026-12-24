import { getBusVolume } from '@/lib/audio'
import { soundEnabled } from '@/lib/sfx'
import { clamp01 } from '../sim/math'

export type Mood = 'menu' | 'fly' | 'boss' | 'win' | 'stil'

const BPM = 138
const STEP = 60 / BPM / 4
const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12)

interface Song {
  chords: Array<{ root: number; notes: number[] }>
  /** One entry per 16th note over two bars; 0 = rest. */
  lead: number[][]
}

// Heroic theme in D major: I V vi IV, answered by vi IV I V.
const D = { root: 38, notes: [62, 66, 69] }
const A = { root: 33, notes: [61, 64, 69] }
const Bm = { root: 35, notes: [62, 66, 71] }
const G = { root: 31, notes: [62, 67, 71] }
const Em = { root: 28, notes: [64, 67, 71] }
const Fs = { root: 30, notes: [61, 66, 70] }

const HERO: Song = {
  chords: [D, A, Bm, G, D, A, G, A, Bm, G, D, A, Bm, G, A, A],
  lead: [
    [74, 0, 0, 74, 0, 0, 78, 0, 81, 0, 0, 0, 0, 0, 78, 0, 76, 0, 0, 76, 0, 0, 73, 0, 69, 0, 0, 0, 0, 0, 0, 0],
    [74, 0, 0, 74, 0, 0, 78, 0, 83, 0, 0, 0, 81, 0, 78, 0, 79, 0, 0, 0, 78, 0, 76, 0, 74, 0, 0, 0, 0, 0, 0, 0],
    [74, 0, 0, 74, 0, 0, 78, 0, 81, 0, 0, 0, 86, 0, 0, 0, 85, 0, 0, 81, 0, 0, 78, 0, 76, 0, 0, 0, 0, 0, 0, 0],
    [83, 0, 0, 81, 0, 0, 79, 0, 78, 0, 76, 0, 74, 0, 76, 0, 78, 0, 0, 0, 76, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [], [], [], [],
  ],
}
const DUEL: Song = {
  chords: [Bm, Bm, G, Fs, Bm, Bm, Em, Fs, G, A, Bm, Bm, Em, G, Fs, Fs],
  lead: [
    [83, 0, 83, 0, 0, 86, 0, 0, 85, 0, 83, 0, 0, 0, 78, 0, 79, 0, 0, 78, 0, 0, 74, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [79, 0, 79, 0, 0, 83, 0, 0, 82, 0, 0, 0, 78, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [], [], [], [], [], [],
  ],
}
const SCALE = [0, 2, 4, 7, 9]

/**
 * Everything you hear while flying is synthesised: no files, works offline.
 * The class accepts any audio context, so tests can render it silently.
 */
export class FlightAudio {
  private master: GainNode
  private music: GainNode
  private sfx: GainNode
  private wind: { gain: GainNode; filter: BiquadFilterNode; whistle: GainNode; tone: OscillatorNode } | null = null
  private noise: AudioBuffer
  private step = 0
  private nextAt = 0
  private mood: Mood = 'stil'
  private energy = 0.4
  private timer: number | null = null
  private ducked = false
  private muted = false

  constructor(readonly ctx: BaseAudioContext) {
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -16
    comp.ratio.value = 5
    comp.attack.value = 0.004
    comp.release.value = 0.18
    comp.connect(ctx.destination)
    this.master = ctx.createGain()
    this.master.connect(comp)
    this.music = ctx.createGain()
    this.sfx = ctx.createGain()
    this.music.connect(this.master)
    this.sfx.connect(this.master)
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    let seed = 1234567
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647
      data[i] = (seed / 2147483647) * 2 - 1
    }
    this.applyVolumes()
  }

  static create(): FlightAudio | null {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    try {
      return new FlightAudio(new Ctor())
    } catch {
      return null
    }
  }

  /** Must run inside a tap: phones start their audio engine suspended. */
  resume(): void {
    const c = this.ctx as AudioContext
    if (c.state === 'suspended' && typeof c.resume === 'function') void c.resume().catch(() => undefined)
  }

  applyVolumes(): void {
    const on = typeof window === 'undefined' || (soundEnabled() && !this.muted)
    const t = this.ctx.currentTime
    const music = typeof window === 'undefined' ? 0.5 : getBusVolume('music')
    const sfx = typeof window === 'undefined' ? 0.8 : getBusVolume('sfx')
    this.master.gain.setTargetAtTime(on ? 0.9 : 0, t, 0.04)
    this.music.gain.setTargetAtTime(music * 0.62 * (this.ducked ? 0.38 : 1), t, 0.12)
    this.sfx.gain.setTargetAtTime(sfx * 0.9, t, 0.03)
  }

  setMuted(v: boolean): void {
    this.muted = v
    this.applyVolumes()
  }

  /** Soften the music while Basis talks. */
  duck(on: boolean): void {
    if (this.ducked === on) return
    this.ducked = on
    this.applyVolumes()
  }

  // -------------------------------------------------------------------- music
  start(): void {
    if (this.timer !== null || typeof window === 'undefined') return
    this.nextAt = this.ctx.currentTime + 0.1
    this.timer = window.setInterval(() => this.schedule(this.ctx.currentTime + 0.28), 70)
  }

  stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer)
    this.timer = null
  }

  setMood(mood: Mood, energy = 0.5): void {
    if (mood !== this.mood) {
      this.mood = mood
      if (mood !== 'stil') this.step = Math.ceil(this.step / 16) * 16
      if (mood === 'win' || mood === 'boss') this.step = 0
    }
    this.energy = energy
  }

  /** Queue notes up to `until` (audio time). */
  schedule(until: number): void {
    if (this.nextAt < this.ctx.currentTime - 0.5) this.nextAt = this.ctx.currentTime + 0.05
    while (this.nextAt < until) {
      if (this.mood !== 'stil') this.playStep(this.step, this.nextAt)
      this.step += 1
      this.nextAt += STEP
    }
  }

  private playStep(step: number, t: number): void {
    const boss = this.mood === 'boss'
    const calm = this.mood === 'menu' || this.mood === 'win'
    const song = boss ? DUEL : HERO
    const s = step % 16
    const bar = Math.floor(step / 16)
    const chord = song.chords[bar % song.chords.length]
    const e = this.energy

    if (s === 0) this.pad(chord.notes, t, STEP * 16, calm ? 0.05 : 0.034)
    // bass
    if (calm ? s === 0 || s === 10 : boss ? s % 2 === 0 : [0, 3, 6, 8, 11, 14].includes(s)) {
      const octave = !calm && (s === 6 || s === 14) ? 12 : 0
      this.pluck(hz(chord.root + 12 + octave), t, calm ? 0.42 : 0.2, 'sawtooth', calm ? 0.09 : 0.13, boss ? 520 : 420)
    }
    // drums
    if (!calm) {
      if (boss ? s % 4 === 0 : s === 0 || s === 8 || (s === 10 && e > 0.4)) this.kick(t, 0.5)
      if (s === 4 || s === 12) this.snare(t, 0.24)
      if (boss && s === 15) this.snare(t, 0.12)
      if (s % 2 === 0) this.hat(t, s % 4 === 2 ? 0.07 : 0.035)
      if (e > 0.7 && s % 2 === 1) this.hat(t, 0.022)
      if (bar % 8 === 7 && s >= 12) this.tom(t, 190 - (s - 12) * 26)
    } else if (this.mood === 'win') {
      if (s === 0 || s === 8) this.kick(t, 0.34)
      if (s === 4 || s === 12) this.hat(t, 0.06)
    }
    // sparkle arpeggio
    if (calm ? s % 4 === 2 : e > 0.35 && s % 2 === 0) {
      const n = chord.notes[(s / 2 + bar) % 3 | 0] + 12 + (s % 8 >= 4 ? 12 : 0)
      this.pluck(hz(n), t, 0.16, 'triangle', calm ? 0.05 : 0.036 + e * 0.02, 3800)
    }
    // theme
    const phrase = song.lead[Math.floor(bar / 2) % song.lead.length]
    const note = phrase?.[(bar % 2) * 16 + s]
    if (note && (calm || boss || e > 0.25)) this.brass(hz(note - (calm ? 12 : 0)), t, calm ? 0.34 : 0.26, calm ? 0.055 : 0.085)
  }

  private env(t: number, attack: number, hold: number, release: number, peak: number, out: AudioNode): GainNode {
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(peak, t + attack)
    g.gain.setValueAtTime(peak, t + attack + hold)
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release)
    g.connect(out)
    return g
  }

  private osc(type: OscillatorType, freq: number, t: number, end: number, out: AudioNode, detune = 0): OscillatorNode {
    const o = this.ctx.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    o.detune.value = detune
    o.connect(out)
    o.start(t)
    o.stop(end)
    return o
  }

  private low(freq: number, out: AudioNode, q = 0.7, type: BiquadFilterType = 'lowpass'): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    f.connect(out)
    return f
  }

  private pad(notes: number[], t: number, len: number, peak: number): void {
    const g = this.env(t, 0.25, len * 0.6, len * 0.5, peak, this.music)
    const f = this.low(1200, g)
    for (const n of notes) {
      this.osc('sawtooth', hz(n), t, t + len * 1.4, f, -7)
      this.osc('sawtooth', hz(n), t, t + len * 1.4, f, 7)
    }
  }

  private pluck(freq: number, t: number, len: number, type: OscillatorType, peak: number, cutoff: number): void {
    const g = this.env(t, 0.006, 0.02, len, peak, this.music)
    const f = this.low(cutoff, g, 3)
    f.frequency.setValueAtTime(cutoff * 2.4, t)
    f.frequency.exponentialRampToValueAtTime(cutoff, t + len * 0.6)
    this.osc(type, freq, t, t + len + 0.1, f)
  }

  private brass(freq: number, t: number, len: number, peak: number): void {
    const g = this.env(t, 0.02, len * 0.6, len * 0.8, peak, this.music)
    const f = this.low(900, g, 1.2)
    f.frequency.setValueAtTime(700, t)
    f.frequency.linearRampToValueAtTime(3000, t + 0.05)
    f.frequency.exponentialRampToValueAtTime(1300, t + len)
    this.osc('sawtooth', freq, t, t + len * 1.6, f, -6)
    this.osc('sawtooth', freq, t, t + len * 1.6, f, 6)
    this.osc('square', freq / 2, t, t + len * 1.6, f)
  }

  private kick(t: number, peak: number): void {
    const g = this.env(t, 0.003, 0.03, 0.2, peak, this.music)
    this.osc('sine', 150, t, t + 0.3, g).frequency.exponentialRampToValueAtTime(42, t + 0.14)
  }

  private tom(t: number, freq: number): void {
    const g = this.env(t, 0.003, 0.03, 0.18, 0.26, this.music)
    this.osc('sine', freq, t, t + 0.3, g).frequency.exponentialRampToValueAtTime(freq * 0.5, t + 0.16)
  }

  private hiss(t: number, len: number, peak: number, freq: number, type: BiquadFilterType, out: AudioNode, q = 0.8): BiquadFilterNode {
    const g = this.env(t, 0.002, 0.004, len, peak, out)
    const f = this.low(freq, g, q, type)
    const src = this.ctx.createBufferSource()
    src.buffer = this.noise
    src.connect(f)
    src.start(t, (t * 0.37) % 1.2, len + 0.3)
    return f
  }

  private snare(t: number, peak: number): void {
    this.hiss(t, 0.14, peak, 1900, 'highpass', this.music)
    const g = this.env(t, 0.002, 0.01, 0.09, peak * 0.8, this.music)
    this.osc('triangle', 210, t, t + 0.14, g)
  }

  private hat(t: number, peak: number): void {
    this.hiss(t, 0.035, peak, 8200, 'highpass', this.music)
  }

  // ------------------------------------------------------------------ effects
  /** Continuous wind; call every frame while flying. */
  updateWind(speed: number, boosting: boolean, nearWall: number, active: boolean): void {
    if (!this.wind) {
      const gain = this.ctx.createGain()
      gain.gain.value = 0
      gain.connect(this.sfx)
      const filter = this.low(500, gain, 0.6, 'bandpass')
      const src = this.ctx.createBufferSource()
      src.buffer = this.noise
      src.loop = true
      src.connect(filter)
      src.start()
      const whistle = this.ctx.createGain()
      whistle.gain.value = 0
      whistle.connect(this.sfx)
      const tone = this.ctx.createOscillator()
      tone.type = 'sine'
      tone.frequency.value = 500
      tone.connect(whistle)
      tone.start()
      this.wind = { gain, filter, whistle, tone }
    }
    const t = this.ctx.currentTime
    const f = clamp01(speed / 100)
    const close = clamp01(1 - nearWall / 14)
    this.wind.gain.gain.setTargetAtTime(active ? 0.02 + f * f * 0.2 + close * f * 0.16 + (boosting ? 0.06 : 0) : 0, t, 0.09)
    this.wind.filter.frequency.setTargetAtTime(260 + f * 1500 + close * 900, t, 0.09)
    this.wind.whistle.gain.setTargetAtTime(active && boosting ? 0.011 : 0, t, 0.14)
    this.wind.tone.frequency.setTargetAtTime(620 + f * 700, t, 0.2)
  }

  private tone(freq: number, len: number, type: OscillatorType, peak: number, delay = 0, to?: number): void {
    const t = this.ctx.currentTime + delay
    const g = this.env(t, 0.006, len * 0.2, len * 0.8, peak, this.sfx)
    const o = this.osc(type, freq, t, t + len + 0.05, g)
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len)
  }

  /** Each spark is the next note of the scale in the current chord. */
  spark(combo: number, golden: boolean): void {
    const n = Math.min(combo - 1, 19)
    const midi = 74 + 12 * Math.floor(n / 5) * (n > 14 ? 0.0 : 1) + SCALE[n % 5] + (n > 14 ? 24 : 0)
    this.tone(hz(midi), golden ? 0.4 : 0.17, 'triangle', golden ? 0.2 : 0.12)
    this.tone(hz(midi + 12), golden ? 0.5 : 0.12, 'sine', golden ? 0.12 : 0.05, 0.01)
    if (golden) this.tone(hz(midi + 7), 0.45, 'triangle', 0.11, 0.06)
  }

  gate(index: number, clean: boolean): void {
    const base = 69 + SCALE[index % 5] + (index % 10 >= 5 ? 12 : 0)
    this.tone(hz(base), 0.3, 'triangle', 0.24)
    this.tone(hz(base + 7), 0.34, 'triangle', 0.18, 0.05)
    if (clean) this.tone(hz(base + 12), 0.42, 'sine', 0.2, 0.1)
    this.hiss(this.ctx.currentTime, 0.22, 0.12, 2600, 'bandpass', this.sfx)
  }

  boost(): void {
    const t = this.ctx.currentTime
    const f = this.hiss(t, 0.5, 0.34, 500, 'bandpass', this.sfx, 0.9)
    f.frequency.exponentialRampToValueAtTime(3800, t + 0.3)
    this.tone(90, 0.35, 'sawtooth', 0.14, 0, 240)
  }

  whoosh(): void {
    const t = this.ctx.currentTime
    const f = this.hiss(t, 0.3, 0.32, 3200, 'bandpass', this.sfx, 1.4)
    f.frequency.exponentialRampToValueAtTime(420, t + 0.28)
  }

  near(chain: number): void {
    this.whoosh()
    this.tone(hz(76 + Math.min(4, chain) * 2), 0.18, 'square', 0.06, 0.04)
    this.tone(hz(83 + Math.min(4, chain) * 2), 0.22, 'square', 0.06, 0.1)
  }

  trick(): void {
    this.whoosh()
    this.tone(420, 0.34, 'triangle', 0.12, 0, 1260)
  }

  bonk(shielded: boolean): void {
    if (shielded) {
      this.tone(880, 0.34, 'triangle', 0.22, 0, 1500)
      this.tone(1320, 0.4, 'sine', 0.14, 0.04)
      return
    }
    this.tone(170, 0.24, 'square', 0.22, 0, 62)
    this.tone(520, 0.12, 'triangle', 0.2, 0, 240)
    this.hiss(this.ctx.currentTime, 0.12, 0.34, 700, 'lowpass', this.sfx)
  }

  zap(): void {
    this.tone(1500, 0.11, 'sawtooth', 0.09, 0, 300)
    this.hiss(this.ctx.currentTime, 0.06, 0.1, 4200, 'highpass', this.sfx)
  }

  hit(kill: boolean): void {
    if (kill) {
      const t = this.ctx.currentTime
      this.hiss(t, 0.34, 0.5, 900, 'lowpass', this.sfx).frequency.exponentialRampToValueAtTime(160, t + 0.3)
      this.tone(220, 0.26, 'square', 0.13, 0, 55)
      this.tone(880, 0.12, 'triangle', 0.14, 0.05, 1760)
    } else this.tone(640, 0.08, 'square', 0.1, 0, 420)
  }

  ouch(): void {
    this.tone(330, 0.3, 'sawtooth', 0.17, 0, 110)
    this.hiss(this.ctx.currentTime, 0.2, 0.24, 1800, 'bandpass', this.sfx, 4)
  }

  strike(): void {
    const t = this.ctx.currentTime
    this.hiss(t, 0.7, 0.6, 2400, 'lowpass', this.sfx).frequency.exponentialRampToValueAtTime(110, t + 0.6)
  }

  boom(): void {
    const t = this.ctx.currentTime
    this.hiss(t, 1.2, 0.8, 1500, 'lowpass', this.sfx).frequency.exponentialRampToValueAtTime(70, t + 1)
    this.tone(120, 0.8, 'sine', 0.5, 0, 34)
  }

  super(): void {
    this.tone(180, 0.7, 'sawtooth', 0.18, 0, 1400)
    this.tone(360, 0.6, 'square', 0.1, 0.05, 2400)
    this.boom()
  }

  pickup(n: number): void {
    ;[0, 4, 7].forEach((d, i) => this.tone(hz(74 + d + n), 0.16, 'triangle', 0.18, i * 0.06))
  }

  chime(up: number): void {
    ;[0, 4, 7, 12].forEach((d, i) => this.tone(hz(69 + up + d), 0.32, 'triangle', 0.17, i * 0.07))
  }

  shutter(): void {
    const t = this.ctx.currentTime
    this.hiss(t, 0.03, 0.5, 3000, 'highpass', this.sfx)
    this.hiss(t + 0.09, 0.05, 0.4, 2200, 'highpass', this.sfx)
  }

  alarm(): void {
    ;[0, 0.16, 0.32].forEach((d) => this.tone(988, 0.12, 'square', 0.1, d))
  }

  count(go: boolean): void {
    this.tone(go ? 1175 : 587, go ? 0.55 : 0.18, 'square', 0.13)
    this.tone(go ? 1568 : 784, go ? 0.55 : 0.18, 'triangle', 0.16)
  }

  star(n: number): void {
    ;[0, 7, 12].forEach((d, i) => this.tone(hz(74 + n * 4 + d), 0.5, 'triangle', 0.2, i * 0.05))
    this.hiss(this.ctx.currentTime, 0.4, 0.1, 6000, 'highpass', this.sfx)
  }

  tap(): void {
    this.tone(660, 0.06, 'triangle', 0.14, 0, 880)
  }

  page(): void {
    ;[0, 4, 7, 11, 14].forEach((d, i) => this.tone(hz(74 + d), 0.5, 'sine', 0.16, i * 0.08))
  }

  dispose(): void {
    this.stop()
    const c = this.ctx as AudioContext
    if (typeof c.close === 'function') void c.close().catch(() => undefined)
  }
}
