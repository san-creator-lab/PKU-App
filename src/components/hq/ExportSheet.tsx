import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { ComicArrowLeft, ComicArrowRight, ComicPrinter, ComicSave, ComicShare } from '@/components/ComicIcons'
import { Sheet } from '@/components/Sheet'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import type { FoodEntry } from '@/lib/backend'
import { lastDays, todayISO, type Period } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { buildDiary, dayCount, fileBase, hasLogs, periodText, type Diary } from '@/lib/export/diary'
import { pdfFile } from '@/lib/export/pdf'
import { reportPages, reportTitle } from '@/lib/export/report'
import { canShare, makeFile, saveFile, shareFile, type FileKind } from '@/lib/export/share'
import { diaryCsv, diarySheets } from '@/lib/export/sheets'
import { xlsxFile } from '@/lib/export/xlsx'
import { nl1 } from '@/lib/format'
import { HqButton, Segments } from './kit'
import { PagePreview } from './PagePreview'

const PERIODS = [7, 14, 30, 90] as const

const KINDS: Array<{ value: FileKind; label: string; about: string }> = [
  { value: 'pdf', label: 'PDF', about: 'Verslag met overzicht en grafiek, om te lezen, te mailen of te printen.' },
  { value: 'xlsx', label: 'Excel', about: 'Drie tabbladen met echte getallen en datums: overzicht, per dag en alles.' },
  { value: 'csv', label: 'CSV', about: 'Kale lijst van alle producten, voor andere programma’s.' },
]

const field = 'mt-1.5 h-12 w-full rounded-[8px] border-2 border-ink bg-white px-3 text-base font-extrabold text-ink'

/** Takes the diary out of the app: a report, a workbook or a plain list. */
export function ExportSheet({ open, onClose, initial }: { open: boolean; onClose: () => void; initial: Period }) {
  return (
    <Sheet open={open} onClose={onClose} title="Dagboek exporteren" wide>
      <ExportForm initial={initial} />
    </Sheet>
  )
}

function ExportForm({ initial }: { initial: Period }) {
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const myProfile = useAppStore((s) => s.myProfile)
  const entries = useAppStore((s) => s.entries)
  const foods = useAppStore((s) => s.foods)
  const customFoods = useAppStore((s) => s.customFoods)
  const loadEntries = useAppStore((s) => s.loadEntries)
  const hero = heroProfileOf({ familyProfiles, myProfile })

  const today = todayISO()
  const [period, setPeriod] = useState(initial)
  const preset = period.to === today ? PERIODS.find((n) => lastDays(n, today).from === period.from) : undefined
  const [own, setOwn] = useState(!preset)
  const [kind, setKind] = useState<FileKind>('pdf')
  const [detail, setDetail] = useState<'all' | 'totals'>('all')
  const [note, setNote] = useState('')
  const [page, setPage] = useState(0)
  const [zoom, setZoom] = useState(false)
  const [said, setSaid] = useState('')
  const [loaded, setLoaded] = useState<(Period & { entries: FoodEntry[]; live: boolean }) | null>(null)
  const [attempt, setAttempt] = useState(0)

  const { from, to } = period
  useEffect(() => {
    let gone = false
    void loadEntries(from, to).then((r) => {
      if (!gone) setLoaded({ from, to, ...r })
    })
    return () => {
      gone = true
    }
  }, [loadEntries, from, to, attempt, entries])
  const ready = loaded?.from === from && loaded.to === to

  const servings = useMemo(
    () => new Map([...foods, ...customFoods].map((f) => [f.name.toLowerCase(), f.serving_description] as const)),
    [foods, customFoods],
  )
  const gear = useMemo(() => parseGear(hero), [hero])

  const diary = useMemo<Diary | null>(() => {
    if (!loaded) return null
    return buildDiary({
      hero: hero?.display_name ?? 'held',
      from: loaded.from,
      to: loaded.to,
      today,
      limit: Number(hero?.daily_protein_limit ?? 8),
      drinkTarget: gear.potionTarget,
      dailyLog: gear.dailyLog,
      entries: loaded.entries,
      firstDay: entries.reduce<string | null>((min, e) => (!min || e.date < min ? e.date : min), null),
      profiles: familyProfiles,
      servingOf: (name) => servings.get(name.toLowerCase()) ?? undefined,
    })
  }, [loaded, hero, today, gear, entries, familyProfiles, servings])

  const calmNote = useDeferredValue(note)
  const pages = useMemo(
    () => (diary && kind === 'pdf' ? reportPages(diary, { detail, note: calmNote, today }) : []),
    [diary, kind, detail, calmNote, today],
  )
  const shown = Math.min(page, Math.max(0, pages.length - 1))
  const filled = Boolean(diary && hasLogs(diary))
  const usable = ready && filled
  const shareable = useMemo(() => canShare(kind), [kind])
  const about = KINDS.find((k) => k.value === kind)!.about

  /** Everything in one tap: a share sheet only opens straight from the finger. */
  const make = (d: Diary): File => {
    const base = fileBase(d)
    const made = new Date()
    if (kind === 'csv') return makeFile(base, kind, `\uFEFF${diaryCsv(d)}`) // BOM: Excel then reads é and ë right
    if (kind === 'xlsx') return makeFile(base, kind, xlsxFile(diarySheets(d, note, today), made))
    return makeFile(base, kind, pdfFile(reportPages(d, { detail, note, today }), { title: reportTitle(d), made }))
  }
  const save = (): void => {
    if (!diary) return
    const file = make(diary)
    saveFile(file)
    setSaid(`Bewaard als ${file.name}`)
  }
  const share = async (): Promise<void> => {
    if (!diary) return
    const file = make(diary)
    const result = await shareFile(file, reportTitle(diary))
    if (result === 'shared') setSaid('Gedeeld.')
    if (result === 'failed') {
      saveFile(file)
      setSaid(`Delen lukte niet. Bewaard als ${file.name}`)
    }
  }

  return (
    <div className="flex flex-col gap-4 pb-3 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:gap-6 lg:pb-0">
      <div className="flex min-w-0 flex-col gap-4">
        <section className="flex flex-col gap-2">
          <h3 className="log-label">Periode</h3>
          <Segments
            label="Periode van de export"
            options={[...PERIODS.map((n) => ({ value: n as number, label: `${n}d` })), { value: 0, label: 'Zelf' }]}
            value={own ? 0 : (preset ?? 0)}
            onChange={(n) => {
              setOwn(n === 0)
              if (n) setPeriod(lastDays(n))
              setPage(0)
            }}
          />
          {own && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="log-label block" htmlFor="x-from">
                  Vanaf
                </label>
                <input
                  id="x-from"
                  type="date"
                  className={field}
                  value={from}
                  max={to}
                  onChange={(e) => e.target.value && setPeriod({ from: e.target.value, to })}
                />
              </div>
              <div>
                <label className="log-label block" htmlFor="x-to">
                  Tot en met
                </label>
                <input
                  id="x-to"
                  type="date"
                  className={field}
                  value={to}
                  min={from}
                  max={today}
                  onChange={(e) => e.target.value && setPeriod({ from, to: e.target.value })}
                />
              </div>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="log-label">Bestand</h3>
          <Segments label="Soort bestand" options={KINDS} value={kind} onChange={setKind} />
          <p className="text-xs font-bold leading-4 text-muted">{about}</p>
        </section>

        {kind === 'pdf' && (
          <section className="flex flex-col gap-2">
            <h3 className="log-label">Wat komt erin</h3>
            <Segments
              label="Inhoud van het verslag"
              options={[
                { value: 'all', label: 'Elk product' },
                { value: 'totals', label: 'Alleen dagtotalen' },
              ]}
              value={detail}
              onChange={(v) => {
                setDetail(v)
                setPage(0)
              }}
            />
          </section>
        )}

        {kind !== 'csv' && (
          <div>
            <label className="log-label block" htmlFor="x-note">
              Opmerking (mag leeg blijven)
            </label>
            <textarea
              id="x-note"
              className="mt-1.5 min-h-[76px] w-full resize-none rounded-[8px] border-2 border-ink bg-white px-3 py-2.5 text-base font-bold leading-[22px] text-ink"
              rows={2}
              maxLength={600}
              placeholder="Bijvoorbeeld: deze week verkouden"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        )}

        {ready && loaded && !loaded.live && (
          <div className="flex items-center gap-3 rounded-[8px] border-2 border-ink bg-[#FFF3B0] px-3.5 py-2.5">
            <p className="min-w-0 flex-1 text-[13px] font-extrabold leading-[18px]">
              Geen verbinding: dit is wat op dit apparaat staat, tot 60 dagen terug.
            </p>
            <HqButton onClick={() => setAttempt((n) => n + 1)}>Opnieuw</HqButton>
          </div>
        )}

        <div className="hidden lg:mt-auto lg:block">
          {actions()}
        </div>
      </div>

      <section
        aria-label="Voorbeeld"
        aria-busy={!ready}
        className={`flex min-w-0 flex-col gap-2 transition-opacity ${ready ? '' : 'opacity-50'}`}
      >
        {!diary ? (
          <Empty>Dagboek ophalen…</Empty>
        ) : !filled ? (
          <Empty>Nog niets gelogd in deze periode.</Empty>
        ) : kind === 'pdf' ? (
          <>
            <div
              className={`mx-auto aspect-[595/842] w-full rounded-[4px] border-2 border-ink bg-white lg:max-h-[calc(100dvh-230px)] lg:w-auto ${
                zoom ? 'overflow-auto' : 'overflow-hidden'
              }`}
            >
              <button
                type="button"
                aria-label={`Bladzijde ${shown + 1} ${zoom ? 'verkleinen' : 'vergroten'}`}
                onClick={() => setZoom(!zoom)}
                className={`block ${zoom ? 'w-[230%] cursor-zoom-out lg:w-[170%]' : 'h-full w-full cursor-zoom-in'}`}
              >
                <PagePreview page={pages[shown]} className="h-full w-full" />
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <HqButton className="w-12 !px-0" aria-label="Vorige bladzijde" disabled={shown === 0} onClick={() => setPage(shown - 1)}>
                <ComicArrowLeft className="h-5 w-5" />
              </HqButton>
              <p className="text-[13px] font-black tabular-nums" aria-live="polite">
                Bladzijde {shown + 1} van {pages.length}
              </p>
              <HqButton className="w-12 !px-0" aria-label="Volgende bladzijde" disabled={shown >= pages.length - 1} onClick={() => setPage(shown + 1)}>
                <ComicArrowRight className="h-5 w-5" />
              </HqButton>
            </div>
          </>
        ) : (
          <Contents diary={diary} kind={kind} />
        )}
      </section>

      <div className="sticky bottom-0 -mx-5 border-t-2 border-ink bg-white px-5 pb-1 pt-3 after:absolute after:inset-x-0 after:top-full after:h-10 after:bg-white lg:hidden">
        {actions()}
      </div>

      {kind === 'pdf' &&
        createPortal(
          <div className="print-paper" aria-hidden="true">
            {pages.map((p, i) => (
              <PagePreview key={i} page={p} className="print-page" />
            ))}
          </div>,
          document.body,
        )}
    </div>
  )

  function actions() {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex gap-2.5">
          {shareable && (
            <HqButton tone="yellow" className="flex-1" disabled={!usable} onClick={() => void share()}>
              <ComicShare className="h-5 w-5" />
              Delen
            </HqButton>
          )}
          <HqButton tone={shareable ? 'white' : 'yellow'} className="flex-1" disabled={!usable} onClick={save}>
            <ComicSave className="h-5 w-5" />
            Bewaren
          </HqButton>
          {kind === 'pdf' && (
            <HqButton className={shareable ? 'w-12 !px-0' : 'flex-1'} aria-label="Printen" disabled={!usable} onClick={() => window.print()}>
              <ComicPrinter className="h-5 w-5 shrink-0" />
              {!shareable && 'Printen'}
            </HqButton>
          )}
        </div>
        <p role="status" className="min-h-4 break-words text-xs font-bold leading-4 text-muted">
          {said || 'Het bestand blijft op dit apparaat tot jij het deelt.'}
        </p>
      </div>
    )
  }
}

const Empty = ({ children }: { children: string }) => (
  <p className="flex min-h-[180px] flex-1 items-center justify-center rounded-[8px] border-2 border-dashed border-locked bg-paper-calm px-6 text-center text-sm font-extrabold text-muted">
    {children}
  </p>
)

/** What is in a file that has no pages to look at. */
function Contents({ diary: d, kind }: { diary: Diary; kind: FileKind }) {
  const products = d.days.reduce((n, day) => n + day.rows.length, 0)
  const days = d.days.filter((day) => day.state !== 'before').length
  const rows: Array<[string, string]> =
    kind === 'csv'
      ? [['Eén lijst', `${products} regels: datum, tijd, eetmoment, product, hoeveelheid, eiwit, Phe en wie het logde`]]
      : [
          ['Overzicht', `Gemiddeld ${d.average === null ? 'nog niet bekend' : `${nl1(d.average)} g per dag`}, ${d.within} van ${dayCount(d.counted)} binnen budget`],
          ['Per dag', `${dayCount(days)} met eiwit, Phe, verschil met het budget en elk eetmoment`],
          ['Alles', `${products} producten met tijd, hoeveelheid, eiwit, Phe en wie het logde`],
        ]
  return (
    <div className="rounded-[8px] border-2 border-ink bg-paper-calm px-4 py-3">
      <p className="text-sm font-black leading-5">{periodText(d.from, d.to)}</p>
      <dl className="mt-1">
        {rows.map(([name, text]) => (
          <div key={name} className="border-t-[1.5px] border-line-soft py-2.5 first:border-0">
            <dt className="text-[13px] font-black leading-[18px]">{name}</dt>
            <dd className="text-[13px] font-bold leading-[18px] text-muted">{text}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
