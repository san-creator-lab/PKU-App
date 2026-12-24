import { useState } from 'react'
import { ComicCheck, ComicSpeaker } from '@/components/ComicIcons'
import { HqButton } from '@/components/hq/kit'
import { getBusVolume, setBusVolume, type AudioBus } from '@/lib/audio'
import { setSoundEnabled, sfx, soundEnabled } from '@/lib/sfx'
import {
  getSelectedVoiceId,
  HERO_VOICE_PRESETS,
  isEdgeVoiceConfigured,
  setSelectedVoiceId,
  setVoiceEnabled,
  speak,
  testHeroVoice,
  voiceEnabled,
  voiceSupported,
} from '@/lib/voice'
import { Section, SwitchRow } from './rows'

const BUSES: ReadonlyArray<[AudioBus, string]> = [
  ['music', 'Muziek'],
  ['sfx', 'Effecten'],
  ['voice', 'Stem'],
]

/** Sound switches, the mixer and the voice of the hero. */
export function VoicePanel({ heroName }: { heroName: string }) {
  const [sound, setSound] = useState(soundEnabled)
  const [voice, setVoice] = useState(voiceEnabled)
  const [volumes, setVolumes] = useState<Record<AudioBus, number>>(() => ({
    music: getBusVolume('music'),
    sfx: getBusVolume('sfx'),
    voice: getBusVolume('voice'),
  }))
  const [voiceId, setVoiceId] = useState(getSelectedVoiceId)
  const [testing, setTesting] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  async function test() {
    setTesting(true)
    setStatus(null)
    try {
      if (!voice) {
        setVoiceEnabled(true)
        setVoice(true)
      }
      const mode = await testHeroVoice(`Ka-boem! Hoi ${heroName}! Samen zijn wij een topteam!`, voiceId)
      setStatus(mode === 'edge' ? 'De heldenstem doet het.' : 'Je hoorde de stem van dit apparaat.')
    } catch {
      setStatus('Afspelen lukte niet. Staat je geluid aan?')
    } finally {
      setTesting(false)
    }
  }

  return (
    <Section title="Geluid en stem" sub={isEdgeVoiceConfigured() ? 'Heldenstem via de server actief' : 'Vaste zinnen en de stem van dit apparaat'}>
      <SwitchRow
        title="Geluid en trillen"
        checked={sound}
        onChange={(on) => {
          setSoundEnabled(on)
          setSound(on)
          if (on) sfx.coin()
        }}
      />
      {voiceSupported() && (
        <SwitchRow
          title="De held praat"
          sub="Leest korte teksten voor"
          checked={voice}
          onChange={(on) => {
            setVoiceEnabled(on)
            setVoice(on)
            if (on) speak('Ka-boem! Ik ben je held!')
          }}
        />
      )}
      <div className="mt-1.5 flex flex-col">
        {BUSES.map(([bus, label]) => (
          <label key={bus} className="flex min-h-[48px] items-center gap-3 text-sm font-black">
            <span className="w-[72px] shrink-0">{label}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(volumes[bus] * 100)}
              onChange={(e) => {
                const value = Number(e.target.value) / 100
                setBusVolume(bus, value)
                setVolumes((all) => ({ ...all, [bus]: value }))
              }}
              className="h-12 min-w-0 flex-1 accent-ink"
            />
            <span className="w-11 text-right text-[13px] tabular-nums text-muted">{Math.round(volumes[bus] * 100)}%</span>
          </label>
        ))}
      </div>
      <p className="log-label mb-1.5 mt-3">Stem van de held</p>
      <div role="radiogroup" aria-label="Stem van de held" className="grid grid-cols-2 gap-2">
        {HERO_VOICE_PRESETS.map((preset) => {
          const active = voiceId === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                setVoiceId(preset.id)
                setSelectedVoiceId(preset.id)
                setStatus(null)
              }}
              className={`flex min-h-[76px] flex-col justify-start gap-0.5 rounded-[8px] border-2 border-ink px-3 py-2 text-left text-ink ${
                active ? 'bg-comic-yellow' : 'bg-white'
              }`}
            >
              <span className="flex w-full items-center justify-between text-sm font-black">
                {preset.name.replace(' (Aanbevolen)', '')}
                {active && <ComicCheck className="h-4 w-4" />}
              </span>
              <span className="text-xs font-bold leading-4">{preset.tagline}</span>
            </button>
          )
        })}
      </div>
      <HqButton className="mt-2.5" disabled={testing} onClick={() => void test()}>
        <ComicSpeaker className="h-5 w-5" />
        {testing ? 'Even luisteren…' : 'Test de stem'}
      </HqButton>
      <p role="status" className="mt-2 text-[13px] font-extrabold leading-[18px] text-muted empty:hidden">
        {status}
      </p>
    </Section>
  )
}
