import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { getAlertPrefs, setAlertPrefs } from '@/hooks/useAlerts'
import { backend } from '@/lib/backend'
import { entriesToCsv, downloadCsv } from '@/lib/csv'
import { addDays, todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { gramsToPhe } from '@/lib/gamification'
import { t, type Lang } from '@/lib/i18n'
import { setSoundEnabled, sfx, soundEnabled } from '@/lib/sfx'
import {
  fetchElevenLabsVoices,
  getElevenLabsKey,
  getSelectedVoiceId,
  HERO_VOICE_PRESETS,
  isElevenLabsConfigured,
  setElevenLabsKey,
  setSelectedVoiceId,
  setVoiceEnabled,
  speak,
  testElevenLabsVoice,
  voiceEnabled,
  voiceSupported,
  type AccountVoice,
} from '@/lib/voice'

export function SettingsScreen() {
  const navigate = useNavigate()
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const family = useAppStore((s) => s.family)
  const entries = useAppStore((s) => s.entries)
  const updateProfile = useAppStore((s) => s.updateProfile)
  const setPotionTarget = useAppStore((s) => s.setPotionTarget)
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
  const [elevenKey, setElevenKeyState] = useState(getElevenLabsKey())
  const [voiceId, setVoiceIdState] = useState(getSelectedVoiceId())
  const [accountVoices, setAccountVoices] = useState<AccountVoice[]>([])
  const [loadingVoices, setLoadingVoices] = useState(false)
  const [testingVoice, setTestingVoice] = useState(false)
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  async function adjustLimit(delta: number) {
    if (!hero || !isSidekick) return
    const next = Math.min(30, Math.max(1, Math.round((limit + delta) * 2) / 2))
    await updateProfile(hero.id, { daily_protein_limit: next })
  }

  function handleSaveKey(nextKey: string) {
    setElevenKeyState(nextKey)
    setElevenLabsKey(nextKey)
    setVoiceStatus(null)
  }

  function handleSelectVoice(nextId: string) {
    setVoiceIdState(nextId)
    setSelectedVoiceId(nextId)
    setVoiceStatus(null)
  }

  async function handleLoadMyVoices() {
    setLoadingVoices(true)
    setVoiceStatus(null)
    try {
      const list = await fetchElevenLabsVoices(elevenKey)
      setAccountVoices(list)
      setVoiceStatus(`${list.length} stemmen geladen uit jouw ElevenLabs-account!`)
    } catch {
      setVoiceStatus(
        'Kon stemmen niet ophalen. Controleer je API-key (zet evt. Voices-read aan, of kies direct Charlie hierboven).',
      )
    } finally {
      setLoadingVoices(false)
    }
  }

  async function handleTestVoice() {
    setTestingVoice(true)
    setVoiceStatus(null)
    try {
      if (!voice) {
        setVoiceEnabled(true)
        setVoice(true)
      }
      if (isElevenLabsConfigured()) {
        const ok = await testElevenLabsVoice(
          `Ka-boem! Hoi ${hero?.display_name ?? 'held'}! Samen zijn wij een topteam!`,
          voiceId,
        )
        setVoiceStatus(
          ok
            ? '✅ ElevenLabs-heldenstem klinkt luid en duidelijk!'
            : '⚠️ ElevenLabs gaf geen audio terug — check of je API-key Text-to-Speech rechten heeft.',
        )
      } else {
        speak(`Ka-boem! Hoi ${hero?.display_name ?? 'held'}! Vul een ElevenLabs key in voor de echte stripheld-stem!`)
        setVoiceStatus('Standaard browserstem afgespeeld (vul je ElevenLabs API-key in voor Charlie!).')
      }
    } catch {
      setVoiceStatus('Afspelen mislukt — controleer je internetverbinding en API-key.')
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

  const elevenActive = isElevenLabsConfigured()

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

      {/* ElevenLabs Superhero Voice Studio */}
      <section className="comic-panel flex flex-col gap-3 p-4" aria-label="Stripheld-stem ElevenLabs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="comic-heading text-lg text-ink">🎙️ Stripheld-stem (ElevenLabs)</h2>
          <span
            className={`rounded border-2 border-ink px-2 py-0.5 font-display text-[11px] font-black ${
              elevenActive ? 'bg-comic-green text-ink' : 'bg-paper text-stone-700'
            }`}
          >
            {elevenActive ? '✓ ElevenLabs actief' : 'Browserstem'}
          </span>
        </div>

        <p className="text-xs font-semibold text-stone-700">
          Plak hier je ElevenLabs API-sleutel voor een echte Nederlandse tekenfilm/stripheld-stem! Je sleutel blijft <strong>alleen lokaal op dit toestel</strong> bewaard en zinnen worden automatisch gecachet.
        </p>

        <div>
          <label className="mb-1 block text-xs font-bold text-ink" htmlFor="el-key">
            ElevenLabs API Key
          </label>
          <input
            id="el-key"
            type="password"
            autoComplete="off"
            className="input-hero font-mono text-sm"
            placeholder="sk_..."
            value={elevenKey}
            onChange={(e) => handleSaveKey(e.target.value)}
          />
        </div>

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
                  <div className="font-display text-sm font-black text-ink">
                    {preset.emoji} {preset.name}
                  </div>
                  <div className="text-[11px] font-semibold leading-tight text-stone-700">
                    {preset.tagline}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Optional: load custom voices from the user's ElevenLabs account */}
        {elevenKey.trim().length > 10 && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={loadingVoices}
              onClick={() => void handleLoadMyVoices()}
              className="btn-ghost min-h-[40px] py-1.5 text-xs"
            >
              {loadingVoices
                ? 'Stemmen laden…'
                : '🔄 Laad ook eigen stemmen uit mijn ElevenLabs-account'}
            </button>

            {accountVoices.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-bold text-ink" htmlFor="el-account-voice">
                  Of kies uit jouw ElevenLabs Voice Library:
                </label>
                <select
                  id="el-account-voice"
                  className="input-hero py-2 text-sm"
                  value={voiceId}
                  onChange={(e) => handleSelectVoice(e.target.value)}
                >
                  {HERO_VOICE_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.emoji} {p.name} (Aanbevolen preset)
                    </option>
                  ))}
                  {accountVoices
                    .filter((av) => !HERO_VOICE_PRESETS.some((p) => p.id === av.voice_id))
                    .map((av) => (
                      <option key={av.voice_id} value={av.voice_id}>
                        🎤 {av.name} {av.category ? `(${av.category})` : ''}
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          disabled={testingVoice}
          onClick={() => void handleTestVoice()}
          className="btn-hero min-h-[46px] text-base"
        >
          {testingVoice ? 'Stem genereren… 🎙️' : '🔊 Test stripheld-stem!'}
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
