import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ComicArrowLeft, ComicArrowRight, ComicBell, ComicBolt, ComicDocument, ComicMinus, ComicPlus, ComicTeam } from '@/components/ComicIcons'
import { hqButton } from '@/components/hq/hqButton'
import { Figure, HqButton, Segments } from '@/components/hq/kit'
import { AlertSettings } from '@/components/settings/AlertSettings'
import { Section, SwitchRow } from '@/components/settings/rows'
import { VoicePanel } from '@/components/settings/VoicePanel'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { backend } from '@/lib/backend'
import { downloadCsv, entriesToCsv } from '@/lib/csv'
import { addDays, todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { nl1 } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import { t, type Lang } from '@/lib/i18n'

/** Settings, and with `?section=meldingen` the alerts of this device. */
export function SettingsScreen() {
  const [params] = useSearchParams()
  const alerts = params.get('section') === 'meldingen'
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const hero = heroProfileOf({ familyProfiles, myProfile })
  const parent = myProfile?.role === 'sidekick'
  const heroName = hero?.display_name ?? 'je held'

  return (
    <div className="flex flex-col gap-4 p-4 pt-5 lg:px-7 lg:pt-6">
      <header className="flex min-h-[52px] items-center gap-3 lg:min-h-[60px]">
        <Link
          to={alerts ? '/settings' : parent ? '/hq' : '/'}
          className={`${hqButton()} w-12 shrink-0 !px-0 ${parent ? 'lg:hidden' : ''}`}
          aria-label={t('common.back')}
        >
          <ComicArrowLeft className="h-6 w-6" />
        </Link>
        <div className="min-w-0">
          <h1 className="comic-heading text-[30px] lg:text-[34px]">{alerts ? t('settings.notifications') : t('settings.title')}</h1>
          <p className="mt-1.5 text-sm font-extrabold leading-[18px] text-muted">
            {alerts ? 'Wanneer krijg je een seintje, en wanneer niet' : `Voor ${heroName} en het team`}
          </p>
        </div>
      </header>
      {alerts ? (
        <AlertSettings parent={parent} heroName={heroName} limit={Number(hero?.daily_protein_limit ?? 8)} />
      ) : (
        <General parent={parent} />
      )}
    </div>
  )
}

function General({ parent }: { parent: boolean }) {
  const navigate = useNavigate()
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const family = useAppStore((s) => s.family)
  const entries = useAppStore((s) => s.entries)
  const updateProfile = useAppStore((s) => s.updateProfile)
  const setPotionTarget = useAppStore((s) => s.setPotionTarget)
  const setPlayLimit = useAppStore((s) => s.setDailyPlayLimitMinutes)
  const switchDemoRole = useAppStore((s) => s.switchDemoRole)
  const setLanguage = useAppStore((s) => s.setLanguage)
  const lang = useAppStore((s) => s.lang)
  const largeText = useAppStore((s) => s.largeText)
  const setLargeText = useAppStore((s) => s.setLargeText)
  const signOut = useAppStore((s) => s.signOut)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)
  const limit = Number(hero?.daily_protein_limit ?? 8)
  const [name, setName] = useState(myProfile?.display_name ?? '')
  const [exporting, setExporting] = useState(false)

  async function adjustLimit(delta: number) {
    if (!hero || !parent) return
    const next = Math.min(30, Math.max(1, Math.round((limit + delta) * 2) / 2))
    await updateProfile(hero.id, { daily_protein_limit: next })
  }

  async function exportCsv() {
    setExporting(true)
    try {
      const rows = await backend.listEntries(addDays(todayISO(), -365), todayISO()).catch(() => entries)
      downloadCsv(`hero-fuel-export-${todayISO()}.csv`, entriesToCsv(rows, familyProfiles))
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-5">
        <div className="flex min-w-0 flex-col gap-4">
          <Section title={t('settings.limit')} sub={parent ? 'Stel dit in samen met jullie diëtist' : 'Alleen je ouders kunnen dit aanpassen'}>
            <div className="flex items-center justify-between gap-3">
              <HqButton aria-label="Budget verlagen" className="h-14 w-14 !px-0" disabled={!parent} onClick={() => void adjustLimit(-0.5)}>
                <ComicMinus className="h-6 w-6" />
              </HqButton>
              <div className="text-center">
                <output>
                  <Figure value={nl1(limit)} unit="g" className="text-[52px]" />
                </output>
                {parent && <p className="text-xs font-extrabold leading-4 text-muted">≈ {gramsToPhe(limit)} mg Phe per dag</p>}
              </div>
              <HqButton aria-label="Budget verhogen" className="h-14 w-14 !px-0" disabled={!parent} onClick={() => void adjustLimit(0.5)}>
                <ComicPlus className="h-6 w-6" />
              </HqButton>
            </div>
          </Section>

          <Section title="Superdrankjes per dag" sub="Aminozuurmengsel. Telt niet mee voor het budget, wel voor de logstreak">
            <Segments
              label="Aantal superdrankjes per dag"
              options={[0, 1, 2, 3, 4, 5].map((n) => ({ value: n, label: n === 0 ? 'Uit' : `${n}×` }))}
              value={gear.potionTarget}
              disabled={!parent}
              onChange={(n) => void setPotionTarget(n)}
            />
          </Section>

          <Section title="Speeltijd per dag" sub={`Na ${gear.dailyPlayLimitMinutes} minuten stelt de held een pauze voor`}>
            <Segments
              label="Speeltijd per dag"
              options={[10, 15, 20, 30].map((n) => ({ value: n, label: `${n} min` }))}
              value={gear.dailyPlayLimitMinutes}
              onChange={(n) => void setPlayLimit(n)}
            />
          </Section>

          <Section title={t('settings.family')}>
            {family && (
              <div className="rounded-[8px] border-2 border-ink bg-paper-calm px-3 py-2.5 text-center">
                <p className="text-xs font-extrabold text-muted">Teamcode voor nieuwe apparaten:</p>
                <p className="mt-1 font-comic text-[38px] font-extrabold leading-none tracking-[0.22em]">{family.family_code}</p>
              </div>
            )}
            <ul className="mt-2 flex flex-col">
              {familyProfiles.map((p) => (
                <li key={p.id} className="flex min-h-[44px] items-center gap-3 border-b-[1.5px] border-line-soft text-sm font-black last:border-0">
                  {p.role === 'hero' ? <ComicBolt className="h-5 w-5 shrink-0" /> : <ComicTeam className="h-5 w-5 shrink-0" />}
                  <span className="min-w-0 flex-1 truncate">{p.display_name}</span>
                  <span className="shrink-0 text-xs font-extrabold text-muted">
                    {p.role === 'hero' ? 'Held' : 'Ouder'}
                    {p.id === myProfile?.id && ' (jij)'}
                  </span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Voor de diëtist" sub={t('settings.disclaimer')}>
            <HqButton disabled={exporting} onClick={() => void exportCsv()}>
              <ComicDocument className="h-5 w-5" />
              {exporting ? t('common.loading') : t('settings.export')}
            </HqButton>
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Link
            to="/settings?section=meldingen"
            className="flex min-h-[64px] items-center gap-3 rounded-[12px] border-2 border-ink bg-white px-4 text-ink shadow-[3px_3px_0_#141414] active:translate-y-px"
          >
            <ComicBell className="h-6 w-6 shrink-0" />
            <span className="flex-1">
              <span className="block text-base font-black leading-[22px]">Meldingen</span>
              <span className="block text-xs font-bold leading-4 text-muted">Herinneringen, stille uren en maximum</span>
            </span>
            <ComicArrowRight className="h-5 w-5 shrink-0" />
          </Link>

          <VoicePanel heroName={hero?.display_name ?? 'held'} />

          <Section title="Profiel en weergave">
            <label className="log-label" htmlFor="s-name">
              {t('auth.yourName')}
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="s-name"
                className="h-12 min-w-0 flex-1 rounded-[8px] border-2 border-ink bg-white px-3.5 text-base font-extrabold"
                value={name}
                maxLength={40}
                onChange={(e) => setName(e.target.value)}
              />
              <HqButton
                disabled={!name.trim() || name === myProfile?.display_name}
                onClick={() => myProfile && void updateProfile(myProfile.id, { display_name: name.trim() })}
              >
                {t('common.save')}
              </HqButton>
            </div>
            <div className="mt-3 flex min-h-[57px] items-center justify-between gap-4 border-b-[1.5px] border-line-soft py-1.5">
              <label htmlFor="s-lang" className="text-sm font-black">
                {t('settings.language')}
              </label>
              <select
                id="s-lang"
                className="h-12 rounded-[8px] border-2 border-ink bg-white px-3 text-base font-extrabold"
                value={lang}
                onChange={(e) => void setLanguage(e.target.value as Lang)}
              >
                <option value="nl">Nederlands</option>
                <option value="en">English</option>
              </select>
            </div>
            <SwitchRow title={t('settings.largeText')} checked={largeText} onChange={setLargeText} />
          </Section>

          {backend.kind === 'local' && (
            <Section title="Testmodus" sub={`Je kijkt nu mee als ${parent ? 'ouder' : 'held'}`}>
              <HqButton tone="yellow" onClick={() => void switchDemoRole().then(() => navigate(parent ? '/' : '/hq'))}>
                Wissel rol
              </HqButton>
            </Section>
          )}

          <HqButton onClick={() => void signOut()} className="!text-red-text">
            {t('settings.logout')}
          </HqButton>
        </div>
      </div>
      <p className="text-center text-xs font-bold text-muted">
        Hero Fuel v3.0 · {backend.kind === 'local' ? 'alles blijft op dit apparaat' : 'gedeeld met je team'}
      </p>
    </>
  )
}
