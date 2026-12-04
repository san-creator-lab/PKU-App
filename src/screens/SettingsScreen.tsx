import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ComicBolt } from '@/components/ComicIcons'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { getAlertPrefs, setAlertPrefs } from '@/hooks/useAlerts'
import { backend } from '@/lib/backend'
import { entriesToCsv, downloadCsv } from '@/lib/csv'
import { addDays, todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { gramsToPhe } from '@/lib/gamification'
import { t, type Lang } from '@/lib/i18n'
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

export function SettingsScreen() {
  const navigate = useNavigate()
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const family = useAppStore((s) => s.family)
  const entries = useAppStore((s) => s.entries)
  const updateProfile = useAppStore((s) => s.updateProfile)
  const setPotionTarget = useAppStore((s) => s.setPotionTarget)
  const setDailyPlayLimitMinutes = useAppStore((s) => s.setDailyPlayLimitMinutes)
  const switchDemoRole = useAppStore((s) => s.switchDemoRole)
  const setLanguage = useAppStore((s) => s.setLanguage)
  const lang = useAppStore((s) => s.lang)
  const largeText = useAppStore((s) => s.largeText)
  const setLargeText = useAppStore((s) => s.setLargeText)
  const signOut = useAppStore((s) => s.signOut)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)
  const isSidekick = myProfile?.role === 'sidekick'
  const limit = Number(hero?.daily_protein_limit ?? 8)

  const [name, setName] = useState(myProfile?.display_name ?? '')
  const [alerts, setAlerts] = useState(getAlertPrefs())
  const [sound, setSound] = useState(soundEnabled())
  const [voice, setVoice] = useState(voiceEnabled())
  const [volumes, setVolumes] = useState<Record<AudioBus, number>>({
    music: getBusVolume('music'),
    sfx: getBusVolume('sfx'),
    voice: getBusVolume('voice'),
  })
  const [voiceId, setVoiceIdState] = useState(getSelectedVoiceId())
  const [testingVoice, setTestingVoice] = useState(false)
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  async function adjustLimit(delta: number) {
    if (!hero || !isSidekick) return
    const next = Math.min(30, Math.max(1, Math.round((limit + delta) * 2) / 2))
    await updateProfile(hero.id, { daily_protein_limit: next })
  }

  function handleSelectVoice(nextId: string) {
    setVoiceIdState(nextId)
    setSelectedVoiceId(nextId)
    setVoiceStatus(null)
  }

  async function handleTestVoice() {
    setTestingVoice(true)
    setVoiceStatus(null)
    try {
      if (!voice) {
        setVoiceEnabled(true)
        setVoice(true)
      }
      const mode = await testHeroVoice(
        `Ka-boem! Hoi ${hero?.display_name ?? 'held'}! Samen zijn wij een topteam!`,
        voiceId,
      )
      setVoiceStatus(
        mode === 'edge'
          ? '✅ Heldenstem via server klinkt luid en duidelijk!'
          : '✅ Nederlandse browserstem afgespeeld (vooraf opgenomen clips en serverstem worden automatisch gebruikt zodra actief).',
      )
    } catch {
      setVoiceStatus('Afspelen mislukt — probeer nog eens of controleer je geluid.')
    } finally {
      setTestingVoice(false)
    }
  }

  async function exportCsv() {
    setExporting(true)
    try {
      const rows = await backend
        .listEntries(addDays(todayISO(), -365), todayISO())
        .catch(() => entries)
      downloadCsv(
        `hero-fuel-export-${todayISO()}.csv`,
        entriesToCsv(rows, familyProfiles),
      )
    } finally {
      setExporting(false)
    }
  }

  function toggleAlert(key: 'nearLimit' | 'noLogByEvening') {
    const next = { ...alerts, [key]: !alerts[key] }
    setAlerts(next)
    setAlertPrefs(next)
    if ((next.nearLimit || next.noLogByEvening) && 'Notification' in window) {
      void Notification.requestPermission()
    }
  }

  const edgeVoiceActive = isEdgeVoiceConfigured()

  return (
    <div className="flex flex-col gap-4 p-4 pt-5">
      <header className="flex items-center gap-3">
        <Link
          to={isSidekick ? '/hq' : '/'}
          className="flex h-10 w-10 items-center justify-center rounded-[6px] border-2 border-ink bg-white font-black text-ink shadow-comic-sm"
          aria-label={t('common.back')}
        >
          ←
        </Link>
        <h1 className="comic-heading text-3xl text-ink">{t('settings.title')}</h1>
      </header>

      {/* Local demo quick role switcher */}
      {backend.kind === 'local' && (
        <section className="comic-panel flex items-center justify-between gap-3 bg-paper p-4">
          <div>
            <h2 className="comic-heading text-base text-ink">🎮 Testmodus</h2>
            <p className="text-xs font-bold text-stone-700">
              Actief als <strong>{isSidekick ? 'Ouder (Sidekick)' : 'Held (kind)'}</strong>
            </p>
          </div>
          <button
            type="button"
            className="btn-hero min-h-[42px] px-3.5 py-1.5 text-xs"
            onClick={() => {
              void switchDemoRole().then(() => navigate(isSidekick ? '/' : '/hq'))
            }}
          >
            Wissel rol 🔄
          </button>
        </section>
      )}

      {/* Superhero Voice Studio (client-keyless: static clips -> Edge Function -> Web Speech) */}
      <section className="comic-panel flex flex-col gap-3 p-4" aria-label="Stripheld-stem">
        <div className="flex items-center justify-between gap-2">
          <h2 className="comic-heading text-lg text-ink">🎙️ Stripheld-stem</h2>
          <span
            className={`rounded border-2 border-ink px-2 py-0.5 font-display text-[11px] font-black ${
              edgeVoiceActive ? 'bg-comic-green text-ink' : 'bg-paper text-stone-700'
            }`}
          >
            {edgeVoiceActive ? '✓ Cloud-stem actief' : 'Lokale stem'}
          </span>
        </div>

        <p className="text-xs font-semibold text-stone-700">
          Vaste heldenteksten spelen direct af zonder sleutel. Live-stemmen lopen veilig via de server (Supabase Edge Function), met Nederlandse browserstem als terugval.
        </p>

        <div>
          <span className="mb-1.5 block text-xs font-bold text-ink">
            Kies de stem van de held:
          </span>
          <div className="grid grid-cols-2 gap-2">
            {HERO_VOICE_PRESETS.map((preset) => {
              const selected = voiceId === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectVoice(preset.id)}
                  className={`flex flex-col items-start gap-0.5 rounded-[8px] border-2 border-ink p-2.5 text-left shadow-comic-sm transition ${
                    selected ? 'bg-comic-yellow' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center gap-1 font-display text-sm font-black text-ink">
                    {preset.emoji === '⚡' ? (
                      <ComicBolt className="h-4 w-4 shrink-0" />
                    ) : (
                      <span aria-hidden="true">{preset.emoji}</span>
                    )}
                    <span>{preset.name}</span>
                  </div>
                  <div className="text-[11px] font-semibold leading-tight text-stone-700">
                    {preset.tagline}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={testingVoice}
          onClick={() => void handleTestVoice()}
          className="btn-hero min-h-[46px] text-base"
        >
          {testingVoice ? 'Stem testen… 🎙️' : '🔊 Test stripheld-stem!'}
        </button>

        {voiceStatus && (
          <p className="rounded-[6px] border-2 border-ink bg-paper px-3 py-2 text-xs font-bold text-ink">
            {voiceStatus}
          </p>
        )}
      </section>

      {/* profile */}
      <section className="comic-panel flex flex-col gap-3 p-4" aria-label="Profiel">
        <h2 className="comic-heading text-lg text-ink">Profiel</h2>
        <label className="text-xs font-bold text-stone-700" htmlFor="s-name">
          {t('auth.yourName')}
        </label>
        <div className="flex gap-2">
          <input
            id="s-name"
            className="input-hero flex-1"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
          />
          <button
            className="btn-ghost px-4"
            disabled={!name.trim() || name === myProfile?.display_name}
            onClick={() =>
              myProfile && void updateProfile(myProfile.id, { display_name: name.trim() })
            }
          >
            {t('common.save')}
          </button>
        </div>
      </section>

      {/* fuel budget */}
      <section className="comic-panel flex flex-col gap-2 p-4" aria-label="Brandstof-budget">
        <h2 className="comic-heading text-lg text-ink">{t('settings.limit')}</h2>
        <div className="flex items-center justify-center gap-4">
          <button
            className="btn-ghost h-14 w-14 p-0 text-2xl"
            onClick={() => void adjustLimit(-0.5)}
            disabled={!isSidekick}
            aria-label="Budget verlagen"
          >
            −
          </button>
          <div className="text-center">
            <output className="block font-display text-4xl font-black text-ink">
              {limit.toFixed(1).replace('.', ',')} g
            </output>
            {isSidekick && (
              <span className="text-xs font-bold text-stone-600">
                ≈ {gramsToPhe(limit)} mg Phe / dag
              </span>
            )}
          </div>
          <button
            className="btn-ghost h-14 w-14 p-0 text-2xl"
            onClick={() => void adjustLimit(0.5)}
            disabled={!isSidekick}
            aria-label="Budget verhogen"
          >
            +
          </button>
        </div>
        <p className="text-center text-xs font-semibold text-stone-600">
          {isSidekick
            ? 'Stel dit in samen met jullie diëtist.'
            : 'Alleen je ouders kunnen dit aanpassen.'}
        </p>
      </section>

      {/* amino acid mixture ("Superdrankje") */}
      <section className="comic-panel flex flex-col gap-2.5 p-4" aria-label="Superdrankjes">
        <h2 className="comic-heading text-lg text-ink">🧪 Superdrankjes per dag</h2>
        <p className="text-xs font-semibold text-stone-600">
          Hoe vaak per dag drinkt de held een aminozuurmengsel? Staat los van het brandstof-budget en levert extra XP en sterren op.
        </p>
        <div className="grid grid-cols-6 gap-1.5" role="radiogroup" aria-label="Aantal superdrankjes per dag">
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={gear.potionTarget === n}
              disabled={!isSidekick}
              onClick={() => void setPotionTarget(n)}
              className={`min-h-[44px] rounded-[6px] border-2 border-ink font-display text-sm font-black shadow-comic-sm transition ${
                gear.potionTarget === n
                  ? 'bg-comic-yellow text-ink'
                  : 'bg-white text-ink'
              } disabled:opacity-50`}
            >
              {n === 0 ? 'Uit' : `${n}×`}
            </button>
          ))}
        </div>
      </section>

      {/* Parent-configurable daily Stripgame playtime limit */}
      <section className="comic-panel flex flex-col gap-2 p-4" aria-label="Dagelijkse speeltijd">
        <div className="flex items-center justify-between">
          <h2 className="comic-heading text-lg text-ink">⏱️ Dagelijkse speeltijd</h2>
          <span className="rounded border-2 border-ink bg-comic-yellow px-2 py-0.5 font-display text-xs font-black text-ink">
            {gear.dailyPlayLimitMinutes} min / dag
          </span>
        </div>
        <p className="text-xs font-semibold text-stone-600">
          Gezond spelen: na deze tijd krijgt Flits een vriendelijke pauzemelding (standaard 15 minuten).
        </p>
        <div className="flex flex-wrap gap-2">
          {[10, 15, 20, 30].map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => void setDailyPlayLimitMinutes(mins)}
              className={`min-h-[44px] flex-1 rounded-[6px] border-2 border-ink font-display text-sm font-black shadow-comic-sm ${
                gear.dailyPlayLimitMinutes === mins
                  ? 'bg-comic-yellow text-ink'
                  : 'bg-white text-stone-700'
              }`}
            >
              {mins} min
            </button>
          ))}
        </div>
      </section>

      {/* family */}
      <section className="comic-panel flex flex-col gap-2 p-4" aria-label={t('settings.family')}>
        <h2 className="comic-heading text-lg text-ink">{t('settings.family')} 🛡️</h2>
        {family && (
          <div className="rounded-[8px] border-2 border-ink bg-paper p-3 text-center">
            <p className="text-xs font-bold text-stone-600">Teamcode voor nieuwe apparaten:</p>
            <p className="font-display text-3xl font-black tracking-[0.3em] text-ink">
              {family.family_code}
            </p>
          </div>
        )}
        <ul className="mt-1 flex flex-col gap-1">
          {familyProfiles.map((p) => (
            <li key={p.id} className="flex items-center gap-2 text-sm font-bold">
              <span aria-hidden="true">{p.role === 'hero' ? '🦸' : '🧢'}</span>
              <span className="flex-1 text-ink">{p.display_name}</span>
              <span className="text-xs text-stone-600">
                {p.role === 'hero' ? 'Held' : 'Ouder'}
                {p.id === myProfile?.id ? ' (jij)' : ''}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* preferences */}
      <section className="comic-panel flex flex-col gap-3 p-4" aria-label="Voorkeuren">
        <h2 className="comic-heading text-lg text-ink">Voorkeuren</h2>

        <div className="flex items-center justify-between gap-2">
          <label htmlFor="s-lang" className="text-sm font-bold">{t('settings.language')}</label>
          <select
            id="s-lang"
            className="input-hero w-40 py-2 text-base"
            value={lang}
            onChange={(e) => void setLanguage(e.target.value as Lang)}
          >
            <option value="nl">Nederlands</option>
            <option value="en">English</option>
          </select>
        </div>

        <ToggleRow
          id="s-large"
          label={t('settings.largeText')}
          checked={largeText}
          onChange={() => setLargeText(!largeText)}
        />

        <ToggleRow
          id="s-sound"
          label="Geluid en trillen (sterren, missies, arcade)"
          checked={sound}
          onChange={() => {
            const next = !sound
            setSoundEnabled(next)
            setSound(next)
            if (next) sfx.coin()
          }}
        />

        {/* 3-bus audio volume sliders (M1) */}
        <div className="flex flex-col gap-2 rounded-[8px] border-2 border-ink bg-paper p-3">
          <div className="font-display text-xs font-black uppercase text-ink">
            Stripgame geluidsmixer
          </div>
          {(
            [
              ['music', '🎵 Muziek'],
              ['sfx', '💥 Geluidseffecten'],
              ['voice', '🎙️ Stem'],
            ] as const
          ).map(([bus, label]) => (
            <label key={bus} className="flex items-center justify-between gap-3 text-xs font-bold text-ink">
              <span className="w-32 shrink-0">{label}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(volumes[bus] * 100)}
                onChange={(e) => {
                  const val = Number(e.target.value) / 100
                  setBusVolume(bus, val)
                  setVolumes((prev) => ({ ...prev, [bus]: val }))
                }}
                className="flex-1 accent-comic-red"
              />
              <span className="w-9 text-right font-display text-xs font-black tabular-nums">
                {Math.round(volumes[bus] * 100)}%
              </span>
            </label>
          ))}
        </div>

        {voiceSupported() && (
          <ToggleRow
            id="s-voice"
            label="Voorleesstem aan/uit (de held praat)"
            checked={voice}
            onChange={() => {
              const next = !voice
              setVoiceEnabled(next)
              setVoice(next)
              if (next) speak('Ka-boem! Ik ben je held!')
            }}
          />
        )}

        <h3 className="mt-1 text-sm font-black text-ink">
          {t('settings.notifications')}{' '}
          <span className="font-semibold text-stone-500">(als de app open is)</span>
        </h3>
        <ToggleRow
          id="s-alert-limit"
          label="Waarschuw bij bijna-vol budget"
          checked={alerts.nearLimit}
          onChange={() => toggleAlert('nearLimit')}
        />
        <ToggleRow
          id="s-alert-evening"
          label="Herinner als er om 18:00 nog niks gelogd is"
          checked={alerts.noLogByEvening}
          onChange={() => toggleAlert('noLogByEvening')}
        />
      </section>

      {/* export */}
      <section className="comic-panel flex flex-col gap-2 p-4" aria-label="Export">
        <h2 className="comic-heading text-lg text-ink">Voor de diëtist</h2>
        <button className="btn-hero" disabled={exporting} onClick={() => void exportCsv()}>
          {exporting ? t('common.loading') : `📄 ${t('settings.export')}`}
        </button>
        <p className="text-xs font-semibold text-stone-600">{t('settings.disclaimer')}</p>
      </section>

      <button className="btn-ghost text-comic-red" onClick={() => void signOut()}>
        {t('settings.logout')}
      </button>

      <p className="text-center text-xs font-bold text-stone-500">
        Hero Fuel v2.2 · modus: {backend.kind === 'local' ? 'lokaal (demo/offline)' : 'Supabase'}
      </p>
    </div>
  )
}

function ToggleRow({
  id,
  label,
  checked,
  onChange,
}: {
  id: string
  label: string
  checked: boolean
  onChange: () => void
}) {
  return (
    <div className="flex min-h-[44px] items-center justify-between gap-2">
      <label htmlFor={id} className="text-sm font-bold text-ink">{label}</label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        className={`relative h-8 w-14 shrink-0 rounded-full border-2 border-ink transition ${
          checked ? 'bg-comic-green' : 'bg-stone-200'
        }`}
        onClick={onChange}
      >
        <span
          className={`absolute top-0.5 h-6 w-6 rounded-full border-2 border-ink bg-white transition-all ${
            checked ? 'left-6' : 'left-0.5'
          }`}
        />
      </button>
    </div>
  )
}
