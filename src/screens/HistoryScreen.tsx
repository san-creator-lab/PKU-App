import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ComicArrowLeft, ComicDocument, ComicPencil, ComicSearch } from '@/components/ComicIcons'
import { EntryTable } from '@/components/hq/EntryTable'
import { ExportSheet } from '@/components/hq/ExportSheet'
import { hqButton } from '@/components/hq/hqButton'
import { HqButton, Segments } from '@/components/hq/kit'
import { ParentSheet, type SheetView } from '@/components/hq/ParentSheet'
import { Panel } from '@/components/ui'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import type { FoodEntry } from '@/lib/backend'
import { formatDateNL, lastDays, todayISO } from '@/lib/dates'
import { nl1 } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import { t } from '@/lib/i18n'
import { byTime } from '@/lib/plate'

const PRESETS = [
  { value: 14, label: '14 dagen' },
  { value: 30, label: '30 dagen' },
  { value: 90, label: '90 dagen' },
] as const

/** Full history of logs, day by day, with a period and a search box. */
export function HistoryScreen() {
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const myProfile = useAppStore((s) => s.myProfile)
  const storeEntries = useAppStore((s) => s.entries)
  const loadEntries = useAppStore((s) => s.loadEntries)
  const limit = Number(heroProfileOf({ familyProfiles, myProfile })?.daily_protein_limit ?? 8)

  const today = todayISO()
  const [from, setFrom] = useState(lastDays(14, today).from)
  const [to, setTo] = useState(today)
  const [search, setSearch] = useState('')
  const [fetched, setFetched] = useState<FoodEntry[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [version, setVersion] = useState(0)
  const [sheet, setSheet] = useState<SheetView | null>(null)
  const [exporting, setExporting] = useState(false)

  // Straight from the backend, so parents can go beyond the 60 days in memory.
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void loadEntries(from, to).then((r) => {
      if (cancelled) return
      setFetched(r.entries)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [loadEntries, from, to, storeEntries.length, version])

  const entries = fetched ?? storeEntries.filter((e) => e.date >= from && e.date <= to)

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase()
    const byDate = new Map<string, FoodEntry[]>()
    for (const e of entries) {
      if (q && !e.food_name.toLowerCase().includes(q)) continue
      byDate.set(e.date, [...(byDate.get(e.date) ?? []), e])
    }
    return [...byDate.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, rows]) => ({
        date,
        rows: rows.sort(byTime),
        total: rows.reduce((sum, e) => sum + Number(e.protein_grams), 0),
      }))
  }, [entries, search])

  const nameOf = (id: string | null) => familyProfiles.find((p) => p.id === id)?.display_name ?? 'Onbekend'
  const preset = to === today ? (PRESETS.find((p) => from === lastDays(p.value, today).from)?.value ?? 0) : 0
  const field = 'mt-1.5 h-12 w-full rounded-[8px] border-2 border-ink bg-white px-3 text-base font-extrabold text-ink'

  return (
    <div className="flex flex-col gap-4 p-4 pt-5 lg:px-7 lg:pt-6">
      <header className="flex min-h-[52px] items-center gap-3 lg:min-h-[60px]">
        <Link to="/hq" className={`${hqButton()} w-12 shrink-0 !px-0 lg:hidden`} aria-label={t('common.back')}>
          <ComicArrowLeft className="h-6 w-6" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="comic-heading text-[30px] lg:text-[34px]">Geschiedenis</h1>
          <p className="mt-1.5 text-sm font-extrabold leading-[18px] text-muted">
            {grouped.length} {grouped.length === 1 ? 'dag' : 'dagen'} met logs
          </p>
        </div>
        <HqButton onClick={() => setExporting(true)} aria-label="Dagboek exporteren" className="shrink-0 !px-3 lg:!px-4">
          <ComicDocument className="h-5 w-5 shrink-0" />
          <span className="min-[430px]:hidden">Export</span>
          <span className="hidden min-[430px]:inline">Exporteren</span>
        </HqButton>
      </header>

      <Panel mode="parent" className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.6fr)] lg:items-end">
        <Segments
          label="Periode"
          options={PRESETS}
          value={preset as 14 | 30 | 90}
          onChange={(n) => {
            setFrom(lastDays(n).from)
            setTo(todayISO())
          }}
          className="col-span-2 lg:col-span-1"
        />
        <div>
          <label className="log-label block" htmlFor="h-from">
            Vanaf
          </label>
          <input id="h-from" type="date" className={field} value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        </div>
        <div>
          <label className="log-label block" htmlFor="h-to">
            Tot en met
          </label>
          <input id="h-to" type="date" className={field} value={to} min={from} max={today} onChange={(e) => e.target.value && setTo(e.target.value)} />
        </div>
        <div className="relative col-span-2 lg:col-span-1">
          <ComicSearch className="pointer-events-none absolute bottom-[14px] left-3.5 h-5 w-5" />
          <input
            className={`${field} !mt-0 !pl-11`}
            type="search"
            placeholder="Zoek op eten"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Zoek in de geschiedenis"
          />
        </div>
      </Panel>

      {loading && !fetched && <p className="py-6 text-center text-sm font-extrabold text-muted">{t('common.loading')}</p>}

      <div className="grid items-start gap-4 min-[1180px]:grid-cols-2">
        {grouped.map(({ date, rows, total }) => (
          <Panel key={date} mode="parent" aria-label={formatDateNL(date)} className="px-4 pb-1.5 pt-3">
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-black leading-[22px] first-letter:uppercase">{formatDateNL(date)}</h2>
                <p className="text-xs font-bold leading-4 text-muted">
                  {nl1(total)} g · ≈ {gramsToPhe(total)} mg Phe
                  {!search && total > limit && ' · boven budget'}
                </p>
              </div>
              <Link to={`/schrift/${date}?ouders=1`} className={`${hqButton()} shrink-0 !px-3 !text-[13px]`}>
                <ComicPencil className="h-[18px] w-[18px]" />
                Schrift
              </Link>
            </div>
            <EntryTable
                narrow
              entries={rows}
              caption={`Logs van ${formatDateNL(date)}`}
              nameOf={nameOf}
              onEdit={(entry) => setSheet({ kind: 'edit', entry })}
              totalLabel={search ? 'Totaal gevonden' : 'Totaal'}
            />
          </Panel>
        ))}
      </div>

      {!loading && grouped.length === 0 && (
        <p className="rounded-[12px] border-2 border-dashed border-locked bg-white px-4 py-10 text-center text-sm font-extrabold text-muted">
          {search ? `Niets gevonden voor “${search.trim()}”.` : 'Geen logs in deze periode.'}
        </p>
      )}

      <ExportSheet open={exporting} onClose={() => setExporting(false)} initial={{ from, to }} />
      <ParentSheet view={sheet} onView={setSheet} onChanged={() => setVersion((v) => v + 1)} />
    </div>
  )
}
