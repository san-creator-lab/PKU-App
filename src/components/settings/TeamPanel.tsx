import { useState } from 'react'
import { ComicBolt, ComicTeam } from '@/components/ComicIcons'
import { HqButton } from '@/components/hq/kit'
import { Section } from '@/components/settings/rows'
import { useAppStore } from '@/hooks/useAppStore'
import { useNow } from '@/hooks/useNow'
import { backend } from '@/lib/backend'
import { formatDateNL, formatTimeNL, toISODate } from '@/lib/dates'
import { diaryToMove } from '@/lib/deviceDiary'
import { t } from '@/lib/i18n'

/** Who is in the team, the code for a new device, and an old diary that is still here. */
export function TeamPanel({ parent }: { parent: boolean }) {
  const family = useAppStore((s) => s.family)
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const diaries = useAppStore((s) => s.deviceDiaries)
  const renewFamilyCode = useAppStore((s) => s.renewFamilyCode)
  const openDiary = useAppStore((s) => s.openDiary)
  const [problem, setProblem] = useState(false)
  const [busy, setBusy] = useState(false)
  const now = useNow()

  const until = family?.code_expires_at ?? null
  const open = family !== null && (until === null || Date.parse(until) > now.getTime())
  const diary = diaryToMove(diaries, familyProfiles)

  async function renew() {
    setBusy(true)
    setProblem(false)
    await renewFamilyCode().catch(() => setProblem(true))
    setBusy(false)
  }

  return (
    <Section title={t('settings.family')}>
      {family && open && (
        <div className="rounded-[8px] border-2 border-ink bg-paper-calm px-3 py-2.5 text-center">
          <p className="text-xs font-extrabold text-muted">Teamcode voor nieuwe apparaten:</p>
          <p className="mt-1 font-comic text-[38px] font-extrabold leading-none tracking-[0.22em]">{family.family_code}</p>
          {until && (
            <p className="mt-1.5 text-xs font-extrabold leading-4 text-muted">
              Werkt tot {formatDateNL(toISODate(new Date(until)))}, {formatTimeNL(until)}
            </p>
          )}
        </div>
      )}
      {family && !open && (
        <p className="rounded-[8px] border-2 border-ink bg-paper-calm px-3 py-2.5 text-sm font-extrabold leading-[18px]">
          Jullie team is op slot. {parent ? 'Maak een nieuwe code als er iemand bij komt.' : 'Een ouder kan een nieuwe code maken.'}
        </p>
      )}
      {parent && !open && (
        <HqButton className="mt-2.5 w-full" disabled={busy} onClick={() => void renew()}>
          Nieuwe teamcode maken
        </HqButton>
      )}
      {problem && (
        <p role="alert" className="mt-2 text-sm font-extrabold text-red-text">
          Dat lukte niet. Kijk of je internet hebt.
        </p>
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
      {backend.kind === 'supabase' && (
        <p className="mt-1 text-xs font-bold leading-4 text-muted">
          Zelf een ander toestel? Log daar in met je eigen e-mailadres. Een code is dan niet nodig.
        </p>
      )}
      {diary && (
        <div className="mt-3 border-t-[1.5px] border-line-soft pt-3">
          <p className="text-sm font-extrabold leading-[18px]">
            Op dit apparaat staat nog een ouder dagboek: {diary.entries.length} keer gelogd.
          </p>
          <HqButton tone="yellow" className="mt-2.5 w-full" onClick={openDiary}>
            Meenemen naar het team
          </HqButton>
        </div>
      )}
    </Section>
  )
}
