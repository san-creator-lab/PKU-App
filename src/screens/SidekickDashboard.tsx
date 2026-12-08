import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Sheet } from '@/components/Sheet'
import { WeekChart } from '@/components/WeekChart'
import { heroProfileOf, useAppStore } from '@/hooks/useAppStore'
import type { FoodEntry, MealType } from '@/lib/backend'
import { addDays, formatDateNL, formatTimeNL, todayISO } from '@/lib/dates'
import { parseGear } from '@/lib/economy'
import { dayTotal, gramsToPhe, ZONE_COLORS, zoneFor } from '@/lib/gamification'
import { MEAL_EMOJI, MEAL_LABELS, t } from '@/lib/i18n'

/** Sidekick HQ: parent overview, Phe values, amino acid status, meal editing, and dietitian report. */
export function SidekickDashboard() {
  const navigate = useNavigate()
  const myProfile = useAppStore((s) => s.myProfile)
  const familyProfiles = useAppStore((s) => s.familyProfiles)
  const entries = useAppStore((s) => s.entries)
  const updateEntry = useAppStore((s) => s.updateEntry)
  const deleteEntry = useAppStore((s) => s.deleteEntry)
  const drinkPotion = useAppStore((s) => s.drinkPotion)
  const undoPotion = useAppStore((s) => s.undoPotion)
  const toggleParentDayApproval = useAppStore((s) => s.toggleParentDayApproval)

  const [range, setRange] = useState<7 | 14 | 30>(14)
  const [editing, setEditing] = useState<FoodEntry | null>(null)
  const [reportOpen, setReportOpen] = useState(false)

  const hero = heroProfileOf({ familyProfiles, myProfile })
  const gear = parseGear(hero)
  const limit = Number(hero?.daily_protein_limit ?? 8)
  const today = todayISO()

  const todayEntries = useMemo(
    () =>
      entries
        .filter((e) => e.date === today)
        .sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [entries, today],
  )
  const total = dayTotal(entries, today)
  const remaining = Math.max(0, limit - total)
  const zone = zoneFor(total, limit)
  const todayApproved = Boolean(gear.dailyLog[today]?.approved)

  const stats = useMemo(() => {
    let under = 0
    let over = 0
    let sum = 0
    let daysWithData = 0
    for (let i = 0; i < range; i++) {
      const d = addDays(today, -i)
      const daySum = dayTotal(entries, d)
      const has = entries.some((e) => e.date === d)
      if (!has) continue
      daysWithData++
      sum += daySum
      if (daySum <= limit) under++
      else over++
    }
    return {
      avg: daysWithData ? Math.round((sum / daysWithData) * 10) / 10 : 0,
      under,
      over,
      daysWithData,
    }
  }, [entries, range, today, limit])

  return (
    <div className="flex flex-col gap-4 p-4 pt-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="comic-heading text-3xl text-ink">Ouders HQ 🛰️</h1>
          <p className="text-sm font-bold text-stone-600">
            Overzicht van {hero?.display_name ?? 'jullie held'}
          </p>
        </div>
        <Link
          to="/settings"
          className="flex h-11 w-11 items-center justify-center rounded-[6px] border-2 border-ink bg-white text-xl shadow-comic-sm"
          aria-label="Instellingen"
        >
          ⚙️
        </Link>
      </header>

      {/* today overview with protein + Phe */}
      <div className="glass-card p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-lg">Vandaag</h2>
          <div className="text-right">
            <span
              className="inline-block rounded-full px-3 py-1 font-display text-sm font-bold"
              style={{ background: `${ZONE_COLORS[zone]}22`, color: ZONE_COLORS[zone] }}
            >
              {total.toFixed(1).replace('.', ',')} / {limit.toFixed(1).replace('.', ',')} g eiwit
            </span>
            <div className="mt-0.5 text-[11px] text-slate-400">
              ≈ {gramsToPhe(total)} / {gramsToPhe(limit)} mg Phe
            </div>
          </div>
        </div>
        <p className="mt-1 text-sm text-slate-300">
          Nog{' '}
          <strong className="text-electric-400">
            {remaining.toFixed(1).replace('.', ',')} g
          </strong>{' '}
          eiwit-budget over vandaag{' '}
          <span className="text-xs text-slate-400">(≈ {gramsToPhe(remaining)} mg Phe)</span>.
        </p>

        {/* meal timeline with edit + delete */}
        <ol className="mt-3 flex flex-col gap-1.5" aria-label="Tijdlijn van vandaag">
          {todayEntries.length === 0 && (
            <li className="text-sm text-slate-400">Nog niets gelogd vandaag.</li>
          )}
          {todayEntries.map((e) => {
            const g = Number(e.protein_grams)
            return (
              <li key={e.id} className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-2 py-1 text-sm">
                <span className="w-11 shrink-0 tabular-nums text-xs text-slate-400">
                  {formatTimeNL(e.created_at)}
                </span>
                <span aria-hidden="true">{MEAL_EMOJI[e.meal_type]}</span>
                <span className="min-w-0 flex-1 truncate">{e.food_name || '—'}</span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold text-electric-400">
                    {g.toFixed(1).replace('.', ',')} g
                  </span>
                  <span className="block text-[10px] text-slate-500">
                    {gramsToPhe(g)} mg
                  </span>
                </span>
                <button
                  type="button"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:text-electric-300"
                  onClick={() => setEditing(e)}
                  aria-label={`Bewerk ${e.food_name || 'invoer'}`}
                >
                  ✏️
                </button>
                <button
                  type="button"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:text-hero-400"
                  onClick={() => void deleteEntry(e.id)}
                  aria-label={`Verwijder ${e.food_name || 'invoer'}`}
                >
                  🗑️
                </button>
              </li>
            )
          })}
        </ol>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <button className="btn-hero flex-1" onClick={() => navigate('/add')}>
            Log voor {hero?.display_name ?? 'de held'}
          </button>
          <button
            type="button"
            className={`min-h-[48px] rounded-[6px] border-2 border-ink px-3 py-2 font-display text-xs font-black uppercase tracking-wide shadow-comic-sm transition active:translate-y-0.5 ${
              todayApproved
                ? 'bg-comic-green text-ink'
                : 'bg-white text-ink hover:bg-paper'
            }`}
            onClick={() => void toggleParentDayApproval(today)}
            aria-pressed={todayApproved}
          >
            {todayApproved ? '✓ Dag afgetekend' : '✓ Dag aftekenen'}
          </button>
        </div>
        <p className="mt-1.5 text-[11px] font-semibold text-stone-500">
          Logstreak telt bij ≥3 logs + alle drankjes, óf met 1 tik afgetekend (bijv. vakantie/logeren).
        </p>
      </div>

      {/* amino acid mixture status */}
      {gear.potionTarget > 0 && (
        <div className="glass-card flex items-center justify-between gap-3 p-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base">
              🧪 Aminozuurmengsel (&ldquo;Superdrankje&rdquo;)
            </h2>
            <p className="text-xs text-slate-400">
              Vandaag{' '}
              <strong className="text-electric-300">
                {Math.min(gear.potionTarget, gear.daily.potionsTaken)} van {gear.potionTarget}
              </strong>{' '}
              genomen (telt 0 g mee voor eiwitbudget).
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              className="btn-ghost h-11 w-11 p-0 text-lg"
              disabled={gear.daily.potionsTaken <= 0}
              onClick={() => void undoPotion()}
              aria-label="Corrigeer superdrankje min 1"
            >
              −
            </button>
            <button
              type="button"
              className="btn-gold min-h-[44px] px-3 py-1.5 text-xs"
              disabled={gear.daily.potionsTaken >= gear.potionTarget}
              onClick={() => void drinkPotion()}
            >
              +1 genomen
            </button>
          </div>
        </div>
      )}

      {/* trends */}
      <div className="comic-panel p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="comic-heading text-lg text-ink">Trend</h2>
          <div className="flex gap-1 rounded-[6px] border-2 border-ink bg-paper p-1" role="tablist">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                role="tab"
                aria-selected={range === d}
                className={`min-h-[34px] rounded-[4px] px-3 font-display text-xs font-black ${
                  range === d ? 'border border-ink bg-comic-yellow text-ink' : 'text-stone-600'
                }`}
                onClick={() => setRange(d)}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>
        <WeekChart entries={entries} limit={limit} days={range} />
        <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-[6px] border-2 border-ink bg-paper p-2">
            <dt className="text-[11px] font-bold text-stone-600">gem./dag</dt>
            <dd className="font-display text-lg font-black text-ink">
              {String(stats.avg).replace('.', ',')} g
            </dd>
            <dd className="text-[10px] font-bold text-stone-500">≈ {gramsToPhe(stats.avg)} mg Phe</dd>
          </div>
          <div className="rounded-[6px] border-2 border-ink bg-comic-green/25 p-2">
            <dt className="text-[11px] font-bold text-stone-700">groene dagen</dt>
            <dd className="font-display text-lg font-black text-ink">
              {stats.under} dgn
            </dd>
          </div>
          <div className="rounded-[6px] border-2 border-ink bg-comic-red/15 p-2">
            <dt className="text-[11px] font-bold text-stone-700">erboven</dt>
            <dd className="font-display text-lg font-black text-comic-red">
              {stats.over} dgn
            </dd>
          </div>
        </dl>
      </div>

      {/* management links */}
      <nav className="grid grid-cols-2 gap-3" aria-label="Beheer">
        <Link
          to="/schrift?ouders=1"
          className="glass-card col-span-2 flex min-h-[60px] items-center justify-between gap-3 bg-[#FFFDF4] p-4"
        >
          <span className="flex items-center gap-3">
            <span className="text-2xl" aria-hidden="true">📓</span>
            <span className="font-display font-black text-ink">
              Handgeschreven Eetschrift (per dag)
            </span>
          </span>
          <span className="font-display text-sm font-black text-ink">→</span>
        </Link>
        <Link to="/hq/history" className="glass-card flex min-h-[64px] items-center gap-3 p-4">
          <span className="text-2xl" aria-hidden="true">📜</span>
          <span className="font-display font-semibold">Geschiedenis</span>
        </Link>
        <Link to="/library" className="glass-card flex min-h-[64px] items-center gap-3 p-4">
          <span className="text-2xl" aria-hidden="true">📖</span>
          <span className="font-display font-semibold">Handboek</span>
        </Link>
      </nav>

      <button
        type="button"
        className="btn-gold w-full"
        onClick={() => setReportOpen(true)}
      >
        🖨️ Diëtistenrapport bekijken / printen (PDF)
      </button>

      <EditEntrySheet
        entry={editing}
        onClose={() => setEditing(null)}
        onSave={async (id, patch) => {
          await updateEntry(id, patch)
          setEditing(null)
        }}
      />

      <DietitianReportSheet
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        heroName={hero?.display_name ?? 'Held'}
        limit={limit}
        entries={entries}
        days={range}
      />
    </div>
  )
}

function EditEntrySheet({
  entry,
  onClose,
  onSave,
}: {
  entry: FoodEntry | null
  onClose: () => void
  onSave: (id: string, patch: Partial<FoodEntry>) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [grams, setGrams] = useState('')
  const [mealType, setMealType] = useState<MealType>('snack')
  const [busy, setBusy] = useState(false)

  // Sync local form state when a new entry is opened
  useEffect(() => {
    if (entry) {
      setName(entry.food_name)
      setGrams(String(entry.protein_grams).replace('.', ','))
      setMealType(entry.meal_type)
    }
  }, [entry])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!entry) return
    const parsed = Number(grams.replace(',', '.'))
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 99) return
    setBusy(true)
    try {
      await onSave(entry.id, {
        food_name: name.trim(),
        protein_grams: Math.round(parsed * 10) / 10,
        meal_type: mealType,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={entry !== null} onClose={onClose} title="Invoer bewerken ✏️">
      {entry && (
        <form className="flex flex-col gap-3" onSubmit={submit}>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300" htmlFor="ed-name">
              Omschrijving
            </label>
            <input
              id="ed-name"
              className="input-hero"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300" htmlFor="ed-grams">
              Eiwit (gram)
            </label>
            <input
              id="ed-grams"
              className="input-hero text-center font-display text-2xl text-electric-400"
              inputMode="decimal"
              value={grams}
              onChange={(e) => setGrams(e.target.value.replace(/[^0-9.,]/g, ''))}
            />
          </div>
          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t('add.mealType')}>
            {(Object.keys(MEAL_LABELS) as MealType[]).map((mt) => (
              <button
                key={mt}
                type="button"
                role="radio"
                aria-checked={mealType === mt}
                className={`flex min-h-[56px] flex-col items-center justify-center rounded-hero border-2 p-1 transition ${
                  mealType === mt ? 'border-gold-500 bg-gold-500/15' : 'border-white/15 bg-white/5'
                }`}
                onClick={() => setMealType(mt)}
              >
                <span aria-hidden="true">{MEAL_EMOJI[mt]}</span>
                <span className="text-[9px] font-semibold text-slate-300">
                  {t(MEAL_LABELS[mt])}
                </span>
              </button>
            ))}
          </div>
          <button className="btn-hero" disabled={busy}>
            {busy ? t('common.loading') : t('common.save')}
          </button>
        </form>
      )}
    </Sheet>
  )
}

function DietitianReportSheet({
  open,
  onClose,
  heroName,
  limit,
  entries,
  days,
}: {
  open: boolean
  onClose: () => void
  heroName: string
  limit: number
  entries: FoodEntry[]
  days: number
}) {
  const today = todayISO()
  const rows = useMemo(() => {
    const out: Array<{ date: string; total: number; count: number; items: string }> = []
    for (let i = 0; i < days; i++) {
      const d = addDays(today, -i)
      const dayEntries = entries.filter((e) => e.date === d)
      if (dayEntries.length === 0) continue
      out.push({
        date: d,
        total: Math.round(dayTotal(entries, d) * 10) / 10,
        count: dayEntries.length,
        items: dayEntries.map((e) => `${e.food_name || 'Invoer'} (${String(e.protein_grams).replace('.', ',')}g)`).join(', '),
      })
    }
    return out
  }, [entries, today, days])

  const avg =
    rows.length > 0
      ? Math.round((rows.reduce((s, r) => s + r.total, 0) / rows.length) * 10) / 10
      : 0

  return (
    <Sheet open={open} onClose={onClose} title={`Diëtistenrapport — ${heroName}`}>
      <div className="flex flex-col gap-3 text-sm">
        <div className="rounded-hero bg-white/5 p-3">
          <div className="flex justify-between">
            <span className="text-slate-400">Dagbudget:</span>
            <strong>
              {limit.toFixed(1).replace('.', ',')} g eiwit (≈ {gramsToPhe(limit)} mg Phe)
            </strong>
          </div>
          <div className="mt-1 flex justify-between">
            <span className="text-slate-400">Gemiddelde ({rows.length} gelogde dgn):</span>
            <strong className="text-electric-400">
              {avg.toFixed(1).replace('.', ',')} g eiwit (≈ {gramsToPhe(avg)} mg Phe)
            </strong>
          </div>
        </div>

        <div className="max-h-64 divide-y divide-white/10 overflow-y-auto rounded-hero border border-white/10">
          {rows.length === 0 ? (
            <p className="p-4 text-center text-slate-400">Geen gelogde dagen in deze periode.</p>
          ) : (
            rows.map((r) => (
              <div key={r.date} className="p-2.5">
                <div className="flex items-baseline justify-between">
                  <strong className="capitalize">{formatDateNL(r.date)}</strong>
                  <span
                    className={`font-display font-semibold ${
                      r.total <= limit ? 'text-power-green' : 'text-hero-400'
                    }`}
                  >
                    {r.total.toFixed(1).replace('.', ',')} g · {gramsToPhe(r.total)} mg Phe
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">{r.items}</p>
              </div>
            ))
          )}
        </div>

        <p className="text-[11px] text-slate-500">
          1 g natuurlijk eiwit ≈ 50 mg fenylalanine (Phe). Gebruik &ldquo;Print / Bewaar als PDF&rdquo; om dit overzicht te delen met de diëtist.
        </p>

        <button
          type="button"
          className="btn-hero"
          onClick={() => window.print()}
        >
          🖨️ Print / Bewaar als PDF
        </button>
      </div>
    </Sheet>
  )
}
