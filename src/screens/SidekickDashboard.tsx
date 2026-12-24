import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ComicArrowRight, ComicBook, ComicClock, ComicDocument, ComicPencil, ComicPlus, ComicSliders } from '@/components/ComicIcons'
import { DietitianReport } from '@/components/hq/DietitianReport'
import { hqButton } from '@/components/hq/hqButton'
import { HqButton } from '@/components/hq/kit'
import {
  AttentionPanel,
  DrinkPanel,
  SelfLoggedPanel,
  TodayPanel,
  TrendPanel,
  type TrendRange,
} from '@/components/hq/panels'
import { DayPlanPanel, ReviewPanel } from '@/components/hq/planPanels'
import { ParentSheet, type SheetView } from '@/components/hq/ParentSheet'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import { useNow } from '@/hooks/useNow'
import { formatDateNL, toISODate } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { nl1 } from '@/lib/format'
import { reviewLogs } from '@/lib/logCheck'
import { needsAttention } from '@/lib/parentInsights'

/** Parent HQ (`reference/ouders-hq.html`): today in figures, the trend and what still needs a hand. */
export function SidekickDashboard() {
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  const drinkPotion = useAppStore((s) => s.drinkPotion)
  const undoPotion = useAppStore((s) => s.undoPotion)
  const toggleApproval = useAppStore((s) => s.toggleParentDayApproval)

  const [range, setRange] = useState<TrendRange>(14)
  const [sheet, setSheet] = useState<SheetView | null>(null)
  const [reportOpen, setReportOpen] = useState(false)

  const now = useNow()
  const today = toISODate(now)
  const hero = heroProfileOf({ familyProfiles, myProfile })
  const heroName = hero?.display_name ?? 'je held'
  const gear = useMemo(() => parseGear(hero), [hero])
  const limit = Number(hero?.daily_protein_limit ?? 8)
  const attention = useMemo(() => needsAttention({ entries, gear, today, now }), [entries, gear, today, now])

  const checked = useMemo(() => new Set(parseGear(myProfile).checked ?? []), [myProfile])
  const review = useMemo(
    () => reviewLogs({ entries, heroId: hero?.role === 'hero' ? hero.id : null, limit, today, checked }),
    [entries, hero, limit, today, checked],
  )

  const nameOf = (id: string) => familyProfiles.find((p) => p.id === id)?.display_name ?? 'Onbekend'
  const openDay = (date: string) => setSheet({ kind: 'day', date })

  return (
    <div className="flex flex-col gap-4 p-4 pt-5 lg:px-7 lg:pt-6">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 lg:min-h-[60px]">
        <div className="min-w-0">
          <h1 className="comic-heading text-[30px] lg:text-[34px]">Ouders HQ</h1>
          <p className="mt-1.5 text-sm font-extrabold leading-[18px] text-muted">
            {heroName} · {formatDateNL(today)} · dagbudget {nl1(limit)} g eiwit
          </p>
        </div>
        <div className="flex w-full gap-2.5 min-[600px]:w-auto lg:gap-3">
          <HqButton onClick={() => setReportOpen(true)} className="flex-1 !px-3 min-[600px]:flex-none lg:!px-4">
            <ComicDocument className="h-5 w-5 shrink-0" />
            Diëtistenrapport
          </HqButton>
          <Link to="/hq/log" className={`${hqButton('yellow')} flex-1 !px-3 min-[600px]:flex-none lg:!px-[18px]`}>
            <ComicPlus className="h-5 w-5 shrink-0" />
            <span className="truncate">Log voor {heroName}</span>
          </Link>
        </div>
      </header>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)] lg:gap-5">
        <div className="flex min-w-0 flex-col gap-4">
          <TodayPanel
            entries={entries}
            limit={limit}
            today={today}
            approved={Boolean(gear.dailyLog[today]?.approved)}
            onApprove={() => void toggleApproval(today)}
            onEdit={(entry) => setSheet({ kind: 'edit', entry })}
            nameOf={nameOf}
          />
          <ReviewPanel
            items={review}
            limit={limit}
            today={today}
            nameOf={nameOf}
            onEdit={(entry) => setSheet({ kind: 'edit', entry })}
          />
          <DayPlanPanel entries={entries} limit={limit} today={today} now={now} heroName={heroName} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {gear.potionTarget > 0 && (
            <DrinkPanel
              taken={gear.daily.potionsTaken}
              target={gear.potionTarget}
              onAdd={() => void drinkPotion()}
              onUndo={() => void undoPotion()}
            />
          )}
          <TrendPanel entries={entries} limit={limit} today={today} range={range} onRange={setRange} onOpen={openDay} />
          <AttentionPanel items={attention} gear={gear} onDrink={() => void drinkPotion()} onOpen={openDay} />
          <SelfLoggedPanel entries={entries} hero={hero} today={today} nameOf={nameOf} />
        </div>
      </div>

      <nav aria-label="Meer voor ouders" className="grid gap-2.5 min-[600px]:grid-cols-2 lg:grid-cols-1">
        <MoreLink to="/schrift?ouders=1" icon={<ComicPencil className="h-[22px] w-[22px]" />} label="Eetschrift per dag" />
        <MoreLink to="/hq/history" icon={<ComicClock className="h-[22px] w-[22px]" />} label="Geschiedenis" phoneOnly />
        <MoreLink to="/library" icon={<ComicBook className="h-[22px] w-[22px]" />} label="Handboek" phoneOnly />
        <MoreLink to="/settings" icon={<ComicSliders className="h-[22px] w-[22px]" />} label="Instellingen" phoneOnly />
      </nav>

      <ParentSheet view={sheet} onView={setSheet} />
      <DietitianReport
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        heroName={hero?.display_name ?? 'held'}
        limit={limit}
        entries={entries}
        gear={gear}
        today={today}
        initialRange={range}
      />
    </div>
  )
}

/** The rail already has most of these on tablets. */
function MoreLink({ to, icon, label, phoneOnly }: { to: string; icon: React.ReactNode; label: string; phoneOnly?: boolean }) {
  return (
    <Link
      to={to}
      className={`flex min-h-[52px] items-center gap-3 rounded-[10px] border-2 border-ink bg-white px-4 text-[15px] font-black text-ink active:translate-y-px ${
        phoneOnly ? 'lg:hidden' : ''
      }`}
    >
      {icon}
      <span className="flex-1">{label}</span>
      <ComicArrowRight className="h-5 w-5" />
    </Link>
  )
}
