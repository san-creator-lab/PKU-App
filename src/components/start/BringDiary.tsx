import { useMemo, useState } from 'react'
import { BigButton, Heading, Problem, TextButton } from '@/components/start/fields'
import { StartFrame } from '@/components/start/StartFrame'
import { useAppStore } from '@/hooks/useAppStore'
import { diaryToMove } from '@/lib/deviceDiary'
import { levelForXp } from '@/lib/gamification'
import { isNetworkError } from '@/lib/outbox'

/**
 * This device kept its own diary before the family shared one. Offered once
 * after joining; "later" leaves it under Instellingen.
 */
export function BringDiary() {
  const diaries = useAppStore((s) => s.deviceDiaries)
  const profiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  const bringDiary = useAppStore((s) => s.bringDiary)
  const leaveDiary = useAppStore((s) => s.leaveDiary)
  // Keep it in hand: once it has moved it is no longer on the list.
  const [diary] = useState(() => diaryToMove(diaries, profiles))
  // Two devices may have logged the same dinner; a parent can tell, we cannot.
  const alsoHere = useMemo(() => {
    const own = new Set(diary?.entries.map((e) => e.id))
    const days = new Set(entries.filter((e) => !own.has(e.id)).map((e) => e.date))
    return new Set(diary?.entries.map((e) => e.date).filter((d) => days.has(d))).size
  }, [diary, entries])
  const [state, setState] = useState<'ask' | 'busy' | 'done'>('ask')
  const [problem, setProblem] = useState<string | null>(null)

  const facts = [
    { value: diary?.entries.length ?? 0, label: 'keer gelogd' },
    { value: levelForXp(diary?.hero.xp ?? 0), label: 'level' },
    { value: diary?.hero.coins ?? 0, label: 'sterren' },
  ]

  async function bring() {
    setState('busy')
    setProblem(null)
    try {
      await bringDiary()
      setState('done')
    } catch (err) {
      setState('ask')
      setProblem(
        isNetworkError(err)
          ? 'Geen verbinding. Er is niets kwijt. Probeer het zo nog eens.'
          : 'Dat lukte niet helemaal. Er is niets kwijt. Probeer het nog eens.',
      )
    }
  }

  return (
    <StartFrame step={3}>
      <div role="status">
        {state === 'done' ? (
          <Heading title="Alles is over!" text="Het hele team ziet nu jullie logs, kaarten en sterren." />
        ) : (
          <Heading title="Neem je alles mee?" text="Je oude dagboek staat nog op dit apparaat. Zet het over naar jullie team." />
        )}
      </div>
      <dl className="mt-6 grid grid-cols-3 gap-2.5 lg:gap-4">
        {facts.map((fact) => (
          <div
            key={fact.label}
            className="flex flex-col-reverse items-center rounded-[12px] border-[3px] border-ink bg-comic-yellow px-2 py-3.5 text-center text-ink shadow-[4px_4px_0_#141414] lg:py-5"
          >
            <dt className="mt-1.5 text-[13px] font-extrabold leading-4 lg:text-[15px]">{fact.label}</dt>
            <dd className="comic-heading text-[38px] leading-none lg:text-[52px]">{fact.value}</dd>
          </div>
        ))}
      </dl>
      {alsoHere > 0 && (
        <p className="mt-5 max-w-[560px] rounded-[10px] border-[2.5px] border-ink bg-white px-3.5 py-2.5 text-[15px] font-extrabold leading-5">
          {alsoHere === 1 ? 'Op 1 dag' : `Op ${alsoHere} dagen`} staan er ook al logs bij het team.{' '}
          {state === 'done' ? 'Kijk even of er iets dubbel staat.' : 'Kijk straks even of er iets dubbel staat.'}
        </p>
      )}
      <div className="mt-auto flex flex-col gap-3 pt-8">
        <Problem>{problem}</Problem>
        {state === 'done' ? (
          <BigButton bolt onClick={leaveDiary}>
            Naar jullie basis!
          </BigButton>
        ) : (
          <>
            <BigButton bolt disabled={state === 'busy'} onClick={() => void bring()}>
              {state === 'busy' ? 'Even geduld...' : 'Alles meenemen'}
            </BigButton>
            <div className="text-center">
              <TextButton disabled={state === 'busy'} onClick={leaveDiary}>
                Nu niet
              </TextButton>
            </div>
          </>
        )}
      </div>
    </StartFrame>
  )
}
