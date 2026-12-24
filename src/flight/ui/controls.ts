import type { FlightInput } from '../sim/hero'

export type HoldButton = 'boost' | 'brake' | 'fire'
export type TapButton = 'trick' | 'super'

const KEYS: Record<string, 'left' | 'right' | 'up' | 'down' | HoldButton | TapButton> = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'boost',
  ShiftLeft: 'brake', ShiftRight: 'brake',
  KeyX: 'fire', Enter: 'fire',
  KeyC: 'trick', KeyV: 'super',
}

export const STICK_REACH = 58

/** Turns fingers, keys and game controllers into one input for the simulation. */
export class FlightControls {
  private keys = new Set<string>()
  private held = new Set<HoldButton>()
  private taps = new Set<TapButton>()
  private stick = { x: 0, y: 0 }
  private pad = { x: 0, y: 0, boost: false, brake: false, fire: false, trick: false, super: false }
  invert = false
  /** Fire by itself as soon as something is in the crosshair. */
  autoFire = false
  enabled = true
  onPause: (() => void) | null = null
  /** Lets the tutorial notice what the player has tried. */
  used = { steer: 0, boost: 0, fire: 0 }

  constructor() {
    window.addEventListener('keydown', this.down)
    window.addEventListener('keyup', this.up)
    window.addEventListener('blur', this.release)
  }

  private down = (e: KeyboardEvent): void => {
    if (!this.enabled) return
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault()
      this.onPause?.()
      return
    }
    const action = KEYS[e.code]
    if (!action) return
    e.preventDefault()
    if ((action === 'trick' || action === 'super') && !e.repeat) this.taps.add(action)
    this.keys.add(action)
  }

  private up = (e: KeyboardEvent): void => {
    const action = KEYS[e.code]
    if (action) this.keys.delete(action)
  }

  release = (): void => {
    this.keys.clear()
    this.held.clear()
    this.taps.clear()
    this.stick = { x: 0, y: 0 }
  }

  setStick(x: number, y: number): void {
    this.stick = { x, y }
  }

  hold(button: HoldButton, on: boolean): void {
    if (on) this.held.add(button)
    else this.held.delete(button)
  }

  tap(button: TapButton): void {
    this.taps.add(button)
  }

  private readPad(): void {
    const pad = navigator.getGamepads?.().find((p) => p?.connected)
    const p = this.pad
    if (!pad) {
      p.x = p.y = 0
      p.boost = p.brake = p.fire = false
      return
    }
    const dead = (v = 0): number => (Math.abs(v) < 0.16 ? 0 : v)
    const on = (i: number): boolean => Boolean(pad.buttons[i]?.pressed)
    p.x = dead(pad.axes[0])
    p.y = -dead(pad.axes[1])
    p.boost = on(0) || on(7)
    p.fire = on(2) || on(5)
    p.brake = on(6)
    if (on(1) && !p.trick) this.taps.add('trick')
    if (on(3) && !p.super) this.taps.add('super')
    p.trick = on(1)
    p.super = on(3)
  }

  /** `last` keeps a tap alive until the simulation has really used it. */
  sample(last: FlightInput, locked: boolean): FlightInput {
    this.readPad()
    const k = this.keys
    const x = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0) + this.stick.x + this.pad.x
    const y = (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0) + this.stick.y + this.pad.y
    const input: FlightInput = {
      steer: Math.max(-1, Math.min(1, x)),
      climb: Math.max(-1, Math.min(1, y)) * (this.invert ? -1 : 1),
      boost: k.has('boost') || this.held.has('boost') || this.pad.boost,
      brake: k.has('brake') || this.held.has('brake') || this.pad.brake,
      fire: k.has('fire') || this.held.has('fire') || this.pad.fire || (this.autoFire && locked),
      trick: last.trick || this.taps.has('trick'),
      super: last.super || this.taps.has('super'),
    }
    this.taps.clear()
    if (Math.abs(input.steer) + Math.abs(input.climb) > 0.3) this.used.steer += 1
    if (input.boost) this.used.boost += 1
    if (input.fire) this.used.fire += 1
    return input
  }

  dispose(): void {
    window.removeEventListener('keydown', this.down)
    window.removeEventListener('keyup', this.up)
    window.removeEventListener('blur', this.release)
  }
}
