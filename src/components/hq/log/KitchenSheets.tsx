import { useState, type FormEvent, type ReactNode } from 'react'
import { HqButton } from '@/components/hq/kit'
import { nl2, parseDecimal } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import { panFood, rawWeight } from '@/lib/pan'
import { fuelOf, plateFuel, type PlateFood, type PlateItem } from '@/lib/plate'

const digits = (text: string) => text.replace(/[^0-9.,]/g, '').slice(0, 6)

function Field({ id, label, hint, children }: { id: string; label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label className="log-label block" htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs font-bold leading-4 text-muted">{hint}</p>}
    </div>
  )
}

const INPUT = 'mt-1.5 h-12 w-full rounded-[8px] border-2 border-ink bg-white px-3.5 text-base font-extrabold'

/** Cooked for everyone: from the raw ingredients to the portion on one plate. */
export function PanSheet({
  items,
  heroName,
  onDone,
}: {
  items: readonly PlateItem[]
  heroName: string
  onDone: (food: PlateFood, grams: number, keep: boolean) => void
}) {
  const raw = rawWeight(items)
  const [name, setName] = useState('')
  const [cooked, setCooked] = useState(raw.complete ? String(raw.grams) : '')
  const [portion, setPortion] = useState('')
  const [keep, setKeep] = useState(true)

  const pan = panFood(name.trim() || 'Eigen gerecht', items, parseDecimal(cooked))
  const grams = parseDecimal(portion)
  const fuel = pan && grams > 0 ? fuelOf(pan, { kind: 'weight', grams }) : null
  const tooMuch = grams > parseDecimal(cooked)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (pan && fuel !== null && !tooMuch) onDone(pan, grams, keep && name.trim() !== '')
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 pb-4 lg:pb-0">
      <p className="-mt-2 text-sm font-bold leading-[19px] text-muted">
        {items.length} ingrediënten, samen {nl2(plateFuel(items))} g eiwit. Weeg de pan na het koken, zonder het gewicht van de pan zelf.
      </p>
      <Field id="pan-name" label="Hoe heet het?">
        <input id="pan-name" className={INPUT} value={name} maxLength={80} autoComplete="off" placeholder="Bijv. stamppot" onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field
          id="pan-cooked"
          label="Alles samen, gekookt"
          hint={raw.complete ? `Rauw was het ${raw.grams} g` : 'Van niet alles is het gewicht bekend'}
        >
          <input id="pan-cooked" className={`${INPUT} text-center font-comic !text-3xl`} inputMode="decimal" autoComplete="off" value={cooked} placeholder="gram" onFocus={(e) => e.target.select()} onChange={(e) => setCooked(digits(e.target.value))} />
        </Field>
        <Field id="pan-portion" label={`Portie van ${heroName}`} hint="gram op het bord">
          <input id="pan-portion" className={`${INPUT} text-center font-comic !text-3xl`} inputMode="decimal" autoComplete="off" value={portion} placeholder="gram" onChange={(e) => setPortion(digits(e.target.value))} />
        </Field>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-center" aria-live="polite">
        {[
          ['Per 100 g', pan?.per100],
          ['Deze portie', fuel],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-[8px] border-2 border-ink bg-paper-calm px-2 py-2">
            <dt className="text-xs font-extrabold text-muted">{label}</dt>
            <dd className="font-comic text-[28px] font-extrabold leading-8 tabular-nums">{typeof value === 'number' ? `${nl2(value)} g` : '–'}</dd>
            <dd className="text-xs font-bold text-muted">{typeof value === 'number' ? `${gramsToPhe(value)} mg Phe` : '\u00a0'}</dd>
          </div>
        ))}
      </dl>
      {tooMuch && (
        <p role="status" className="rounded-[8px] border-2 border-ink bg-zone-warn px-3 py-2 text-[13px] font-extrabold">
          De portie is groter dan de hele pan.
        </p>
      )}
      <label className="flex min-h-[48px] cursor-pointer items-center gap-3 text-sm font-black">
        <input type="checkbox" className="h-6 w-6 shrink-0 accent-[#141414]" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
        <span>
          Bewaar in het handboek
          <span className="block text-xs font-bold text-muted">Voor de restjes van morgen: dan hoef je alleen te wegen.</span>
        </span>
      </label>
      <HqButton type="submit" tone="yellow" disabled={fuel === null || tooMuch} className="min-h-[56px] !text-base">
        Zet de portie op het bord
      </HqButton>
    </form>
  )
}

/** Gives the plate a name, so it is one tap next time, for the child as well. */
export function SaveMealSheet({
  items,
  taken,
  onDone,
}: {
  items: readonly PlateItem[]
  /** Names that are in use already. */
  taken: readonly string[]
  onDone: (name: string) => void
}) {
  const [name, setName] = useState('')
  const replaces = taken.find((t) => t.toLowerCase() === name.trim().toLowerCase())
  return (
    <form
      noValidate
      className="flex flex-col gap-4 pb-4 lg:pb-0"
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) onDone(name.trim())
      }}
    >
      <p className="-mt-2 text-sm font-bold leading-[19px] text-muted">
        {items.map((i) => i.name).join(', ')}. Samen {nl2(plateFuel(items))} g eiwit.
      </p>
      <Field id="meal-name" label="Naam" hint={replaces ? `“${replaces}” wordt vervangen door dit bord.` : 'De maaltijd komt ook bij je kind in beeld.'}>
        <input id="meal-name" className={INPUT} value={name} maxLength={40} autoComplete="off" placeholder="Bijv. Pannenkoekendag" onChange={(e) => setName(e.target.value)} />
      </Field>
      <HqButton type="submit" tone="yellow" disabled={!name.trim()} className="min-h-[56px] !text-base">
        {replaces ? 'Vervangen' : 'Bewaar maaltijd'}
      </HqButton>
    </form>
  )
}
