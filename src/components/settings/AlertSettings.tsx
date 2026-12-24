import { useState } from 'react'
import { ComicMinus, ComicPlus } from '@/components/ComicIcons'
import { HqButton } from '@/components/hq/kit'
import { alertPermission, askAlertPermission, getAlertPrefs, setAlertPrefs, showAlert, type AlertPermission } from '@/hooks/useAlerts'
import { MAX_PER_DAY, type AlertPrefs } from '@/lib/alerts'
import { nlShort } from '@/lib/format'
import { Section, SwitchRow } from './rows'

type Flag = 'mealReminder' | 'streakSaver' | 'nearLimit' | 'overLimit' | 'weekReview'

const PERMISSION: Record<AlertPermission, { label: string; tone: string; text: string }> = {
  granted: {
    label: 'Toegestaan',
    tone: 'bg-comic-green',
    text: 'Dit apparaat laat meldingen van Hero Fuel zien.',
  },
  default: {
    label: 'Nog niet gevraagd',
    tone: 'bg-white',
    text: 'Zet een regel aan of stuur een testmelding. Het apparaat vraagt dan om toestemming.',
  },
  denied: {
    label: 'Geblokkeerd',
    tone: 'bg-zone-warn',
    text: 'Meldingen staan uit voor Hero Fuel. Je ziet ze wel als balk in de app. Aanzetten kan bij de instellingen van het apparaat.',
  },
  unsupported: {
    label: 'Alleen in de app',
    tone: 'bg-zone-warn',
    text: 'Deze browser kent geen meldingen. Je ziet ze als balk in de app. Op een iPad helpt het om Hero Fuel op het beginscherm te zetten.',
  },
}

/** Rules, quiet hours and maximum for this device (`reference/meldingen.html`). */
export function AlertSettings({ parent, heroName, limit }: { parent: boolean; heroName: string; limit: number }) {
  const [prefs, setPrefs] = useState<AlertPrefs>(getAlertPrefs)
  const [permission, setPermission] = useState(alertPermission)
  const [tested, setTested] = useState<string | null>(null)

  function save(patch: Partial<AlertPrefs>) {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    setAlertPrefs(next)
  }

  function toggle(flag: Flag, on: boolean) {
    save({ [flag]: on })
    if (on) void askAlertPermission().then(setPermission)
  }

  async function test() {
    setPermission(await askAlertPermission())
    const how = await showAlert(
      'Hero Fuel',
      parent ? 'Testmelding: zo ziet een seintje eruit.' : 'Zo ziet een seintje van je held eruit!',
      'test',
    )
    setTested(how === 'system' ? 'Verstuurd. Zie je hem bovenaan je scherm?' : 'Getoond als balk onderin de app.')
  }

  const status = PERMISSION[permission]
  const time = 'mt-1 h-12 w-full rounded-[8px] border-2 border-ink bg-white px-2.5 font-comic text-2xl font-extrabold tabular-nums'

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-5">
      <div className="flex min-w-0 flex-col gap-4">
        <Section title="Regels" sub={parent ? 'Wat jij op dit apparaat wilt weten' : 'Seintjes voor de held op dit apparaat'}>
          <SwitchRow
            title="Herinnering per eetmoment"
            sub="Alleen als het moment nog open staat: 07:30, 12:45, 15:45 en 18:45"
            checked={prefs.mealReminder}
            onChange={(on) => toggle('mealReminder', on)}
          />
          {parent && (
            <>
              <SwitchRow
                title="Streak-redder"
                sub="20:15, als de dag nog niet compleet is"
                checked={prefs.streakSaver}
                onChange={(on) => toggle('streakSaver', on)}
              />
              <SwitchRow
                title={`Budget bijna vol (vanaf ${nlShort(limit * 0.75)} g)`}
                sub="Eén keer per dag"
                checked={prefs.nearLimit}
                onChange={(on) => toggle('nearLimit', on)}
              />
              <SwitchRow
                title="Budget vol of erboven"
                sub="Direct na het loggen"
                checked={prefs.overLimit}
                onChange={(on) => toggle('overLimit', on)}
              />
              <SwitchRow
                title="Weekoverzicht"
                sub="Zondag 19:00, met gemiddelde en groene dagen"
                checked={prefs.weekReview}
                onChange={(on) => toggle('weekReview', on)}
              />
            </>
          )}
        </Section>
        <p className="flex items-start gap-3 rounded-[8px] border-2 border-dashed border-muted px-4 py-3 text-[13px] font-bold leading-[18px]">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
            className="mt-0.5 h-5 w-5 shrink-0"
            aria-hidden="true"
          >
            <path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" />
          </svg>
          {parent
            ? `${heroName} ziet in een melding nooit grammen of het woord eiwit. Alleen brandstof, stempels en beloningen, en nooit een verwijt.`
            : 'Je krijgt alleen seintjes over je missies en stempels.'}
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <Section title="Stille uren" sub="Dan gaat er niets af">
          <div className="grid grid-cols-2 gap-3">
            <label className="log-label">
              Vanaf
              <input type="time" required value={prefs.quietFrom} className={time} onChange={(e) => e.target.value && save({ quietFrom: e.target.value })} />
            </label>
            <label className="log-label">
              Tot
              <input type="time" required value={prefs.quietTo} className={time} onChange={(e) => e.target.value && save({ quietTo: e.target.value })} />
            </label>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 border-t-[1.5px] border-line-soft pt-3">
            <div>
              <p className="text-sm font-black leading-[18px]">Maximum per dag</p>
              <p className="text-xs font-bold leading-4 text-muted">
                {parent ? 'Voor herinneringen. Budgetmeldingen komen altijd.' : 'Meer seintjes krijg je niet.'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <HqButton
                aria-label="Minder meldingen"
                className="w-12 !px-0"
                disabled={prefs.maxPerDay <= MAX_PER_DAY.min}
                onClick={() => save({ maxPerDay: prefs.maxPerDay - 1 })}
              >
                <ComicMinus className="h-5 w-5" />
              </HqButton>
              <span className="w-8 text-center font-comic text-[32px] font-extrabold leading-none" aria-live="polite">
                {prefs.maxPerDay}
              </span>
              <HqButton
                aria-label="Meer meldingen"
                className="w-12 !px-0"
                disabled={prefs.maxPerDay >= MAX_PER_DAY.max}
                onClick={() => save({ maxPerDay: prefs.maxPerDay + 1 })}
              >
                <ComicPlus className="h-5 w-5" />
              </HqButton>
            </div>
          </div>
        </Section>

        <Section title="Dit apparaat">
          <p>
            <span className={`inline-block rounded-[6px] border-2 border-ink px-2.5 py-0.5 text-[13px] font-black ${status.tone}`}>
              {status.label}
            </span>
          </p>
          <p className="mt-2 text-[13px] font-bold leading-[18px]">{status.text}</p>
          <p className="mt-2 text-[13px] font-bold leading-[18px]">
            Meldingen komen alleen als Hero Fuel open staat, ook op de achtergrond.
            {parent && ` De regels gelden voor dit apparaat. Stel ze op het apparaat van ${heroName} apart in.`}
          </p>
          <HqButton className="mt-3" onClick={() => void test()}>
            Stuur testmelding
          </HqButton>
          <p role="status" className="mt-2 text-[13px] font-extrabold leading-[18px] text-green-text empty:hidden">
            {tested}
          </p>
        </Section>
      </div>
    </div>
  )
}
