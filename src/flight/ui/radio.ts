import { duckMusic } from '@/lib/audio'
import { speak, stopSpeaking, voiceEnabled } from '@/lib/voice'
import type { FlightAudio } from '../audio/FlightAudio'
import type { FlightGame, GameEvent } from '../sim/game'
import { PAGES } from '../sim/missions'

export interface RadioLine {
  id: number
  text: string
}

/** Basis on the radio: one line at a time, spoken and written. */
export class Radio {
  private id = 0
  private until = 0
  private priority = 0
  private timer: number | null = null
  private said = new Map<string, number>()

  constructor(private audio: FlightAudio | null, private show: (line: RadioLine | null) => void) {}

  say(text: string, priority = 1): void {
    const now = performance.now()
    if (now < this.until && priority <= this.priority) return
    this.priority = priority
    const length = Math.max(2100, text.length * 74)
    this.until = now + length
    this.id += 1
    this.show({ id: this.id, text })
    if (voiceEnabled()) {
      this.audio?.duck(true)
      duckMusic(true)
      speak(text)
    }
    if (this.timer !== null) window.clearTimeout(this.timer)
    this.timer = window.setTimeout(() => {
      this.timer = null
      this.show(null)
      this.audio?.duck(false)
      duckMusic(false)
    }, length)
  }

  /** Say something at most once per `gap` seconds. */
  sayOnce(key: string, text: string, gap = 9999, priority = 1): void {
    const now = performance.now()
    if (now - (this.said.get(key) ?? -Infinity) < gap * 1000) return
    this.said.set(key, now)
    this.say(text, priority)
  }

  clear(): void {
    if (this.timer !== null) window.clearTimeout(this.timer)
    this.timer = null
    this.until = 0
    this.said.clear()
    this.show(null)
    this.audio?.duck(false)
    duckMusic(false)
    stopSpeaking()
  }
}

/** What Basis has to say about what just happened. */
export function commentOn(e: GameEvent, game: FlightGame, radio: Radio): void {
  const kind = game.mission?.kind
  switch (e.type) {
    case 'gate':
      if (e.index === e.total - 2) radio.say('Nog één ring! Geef gas!', 2)
      break
    case 'gateMiss':
      radio.sayOnce('miss', 'Ring gemist. Geeft niks, vlieg door!', 8)
      break
    case 'lap':
      radio.say('Laatste ronde! Zet hem op!', 2)
      break
    case 'lamp':
      if (e.done === e.total - 1) radio.say('Nog één lamp!', 2)
      break
    case 'pickup':
      radio.say(e.carried > 1 ? `Je hebt er al ${e.carried}. Goed zo!` : 'Hebbes! Breng ze naar het groene licht.', 2)
      break
    case 'deliver':
      if (e.safe < e.total) radio.say(`Veilig! Nog ${e.total - e.safe} te gaan.`, 2)
      break
    case 'photo':
      if (e.done < e.total) radio.say('Prachtige foto! Op naar de volgende.', 2)
      break
    case 'wave':
      if (e.wave > 1) radio.say(e.wave === e.waves ? 'De laatste groep!' : 'Er komen er nog meer aan!', 2)
      break
    case 'ouch':
      if (e.hearts === 1) radio.sayOnce('low', 'Pas op! Rol opzij met TRUC.', 14, 2)
      break
    case 'recharge':
      radio.say('Even opladen. Je kunt meteen weer verder!', 3)
      break
    case 'thiefReady':
      radio.say('Nu boosten! Pak hem!', 3)
      break
    case 'bossOpen':
      radio.say('De rode knop is open! Boost erop!', 3)
      break
    case 'bossClosed':
      radio.say('Net te laat. Schiet zijn accu’s weer kapot.', 3)
      break
    case 'bossHit':
      if (e.phase < e.phases) radio.say(e.phase === e.phases - 1 ? 'Nog één keer! Hij is bijna uit.' : 'Raak! Hij wankelt!', 3)
      break
    case 'bonk':
      radio.sayOnce('bonk', 'Oeps! Schud het van je af.', 25)
      break
    case 'empty':
      radio.sayOnce('empty', kind === 'race' ? 'Je boost is op. Hij laadt vanzelf weer op.' : 'Boost is op. Vlieg laag, dan laadt hij sneller.', 30)
      break
    case 'edge':
      radio.sayOnce('edge', 'Daar stopt de kaart. Draai maar om!', 10)
      break
    case 'page': {
      const page = PAGES.find((p) => p.id === e.id)
      radio.say(page ? 'Een stripplaatje! Die gaat in je album.' : 'Gevonden!', 3)
      break
    }
    default:
  }
}
