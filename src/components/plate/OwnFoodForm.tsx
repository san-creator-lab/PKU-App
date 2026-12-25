import { useState, type FormEvent } from 'react'
import { nl1, nl2, nlShort, parseDecimal } from '@/lib/format'
import { gramsToPhe } from '@/lib/gamification'
import { LABEL_DOUBT } from '@/lib/logCheck'
import { fuelOf, toItem, type PlateItem } from '@/lib/plate'

const clean = (text: string, max = 6) => text.replace(/[^0-9.,]/g, '').slice(0, max)

/** Not in the handbook: from the label and the scale, or straight from a value you know. */
export function OwnFoodForm({
  name: startName = '',
  onAdd,
  parent = false,
  action = 'Op mijn bord',
}: {
  name?: string
  onAdd: (item: PlateItem) => void
  parent?: boolean
  action?: string
}) {
  const [mode, setMode] = useState<'scale' | 'direct'>('scale')
  const [name, setName] = useState(startName)
  const [per100, setPer100] = useState('')
  const [weight, setWeight] = useState('')
  const [grams, setGrams] = useState('')
  const [unit, setUnit] = useState<'g' | 'phe'>('g')

  const label = parseDecimal(per100) / (unit === 'phe' ? 50 : 1)
  const weighed = parseDecimal(weight)
  const direct = parseDecimal(grams) / (unit === 'phe' ? 50 : 1)
  const scaleOk = Number.isFinite(label) && label >= 0 && label <= 100 && Number.isFinite(weighed) && weighed > 0 && weighed <= 2000
  const directOk = Number.isFinite(direct) && direct >= 0 && direct <= 99
  const valid = mode === 'scale' ? scaleOk : directOk
  const fuel = !valid ? null : mode === 'scale' ? fuelOf({ per100: label, perServing: 0 }, { kind: 'weight', grams: weighed }) : direct
  const slip = mode === 'scale' && unit === 'g' && label > LABEL_DOUBT && label <= 1000

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid || fuel === null) return
    const base = { category: null, emoji: null, source: 'manual' as const, serving: '' }
    onAdd(
      mode === 'scale'
        ? toItem({ ...base, name: name.trim() || 'Afgewogen portie', per100: label, perServing: fuel }, { kind: 'weight', grams: weighed })
        : toItem({ ...base, name: name.trim() || 'Zelf ingevuld', per100: 0, perServing: Math.round(direct * 100) / 100 }, { kind: 'portion', qty: 1 }),
    )
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3.5 pb-4 lg:pb-0">
      <div>
        <label className="log-label mb-1.5 block" htmlFor="m-name">
          {parent ? 'Wat is het?' : 'Wat heb je gegeten?'}
        </label>
        <input
          id="m-name"
          className="input-hero"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Bijv. koekje van oma"
          maxLength={80}
          autoComplete="off"
        />
      </div>
      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Manier van invullen">
        {(
          [
            ['scale', 'Weegschaal'],
            ['direct', parent ? 'Direct eiwit' : 'Direct brandstof'],
          ] as const
        ).map(([key, text]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mode === key}
            onClick={() => setMode(key)}
            className={`min-h-[48px] rounded-[8px] border-[2.5px] border-ink px-2 text-[15px] font-black ${
              mode === key ? 'bg-ink text-white' : 'bg-white text-ink'
            }`}
          >
            {text}
          </button>
        ))}
      </div>

      {mode === 'scale' ? (
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <NumberField id="m-per100" label="Op het etiket" hint={unit === 'phe' ? 'mg Phe per 100 g' : 'per 100 g'} placeholder={unit === 'phe' ? '120' : '2,4'} value={per100} onChange={setPer100} />
          <span className="comic-heading pb-7 text-3xl text-muted" aria-hidden="true">
            ×
          </span>
          <NumberField id="m-weight" label="Weegschaal" hint="gram eten" placeholder="65" value={weight} onChange={setWeight} />
        </div>
      ) : (
        <NumberField
          id="m-grams"
          label={parent ? 'Hoeveel zit erin?' : 'Hoeveel brandstof zit erin?'}
          hint={parent ? (unit === 'phe' ? 'mg Phe totaal' : 'gram eiwit totaal') : 'staat vaak op de verpakking'}
          placeholder={unit === 'phe' ? '40' : '0,8'}
          value={grams}
          onChange={setGrams}
        />
      )}

      {parent && (
        <button
          type="button"
          onClick={() => setUnit(unit === 'g' ? 'phe' : 'g')}
          className="-my-1.5 min-h-[48px] self-center text-sm font-black underline underline-offset-2"
        >
          {unit === 'g' ? 'Liever in mg Phe invullen' : 'Liever in gram eiwit invullen'}
        </button>
      )}

      {slip && (
        <div role="status" className="flex items-center gap-3 rounded-[10px] border-[2.5px] border-ink bg-zone-warn p-3">
          <p className="flex-1 text-sm font-extrabold leading-[18px]">{nlShort(label)} per 100 g is heel veel.</p>
          <button
            type="button"
            onClick={() => setPer100(nlShort(label / 10))}
            className="min-h-[48px] rounded-[8px] border-[2.5px] border-ink bg-white px-3 text-sm font-black"
          >
            Maak {nlShort(label / 10)}
          </button>
        </div>
      )}

      <div className="flex items-center justify-between rounded-[10px] border-[2.5px] border-ink bg-paper-warm px-4 py-2" aria-live="polite">
        <span className="text-sm font-black">{parent ? 'Eiwit in deze portie' : 'Zoveel brandstof is dat'}</span>
        <strong className="font-comic text-[36px] font-extrabold leading-10 tabular-nums">
          {fuel === null ? '–' : parent ? `${nl2(fuel)} g` : nl1(fuel)}
          {parent && fuel !== null && <span className="ml-2 font-display text-sm font-black text-muted">{gramsToPhe(fuel)} mg Phe</span>}
        </strong>
      </div>

      <button
        type="submit"
        disabled={!valid}
        className="comic-heading min-h-[60px] rounded-[12px] border-[3px] border-ink bg-comic-yellow text-[26px] shadow-[4px_4px_0_#141414] transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#141414] disabled:bg-paper-warm disabled:text-muted disabled:shadow-none"
      >
        {action}
      </button>
    </form>
  )
}

function NumberField({
  id,
  label,
  hint,
  placeholder,
  value,
  onChange,
}: {
  id: string
  label: string
  hint: string
  placeholder: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="text-center">
      <label className="log-label block" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="comic-heading mt-1.5 block h-16 w-full rounded-[10px] border-[2.5px] border-ink bg-white text-center text-[36px] italic tabular-nums placeholder:text-line-soft focus:bg-paper-calm focus:outline-none"
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        aria-describedby={`${id}-hint`}
        onChange={(e) => onChange(clean(e.target.value))}
      />
      <span id={`${id}-hint`} className="mt-1 block text-xs font-bold leading-4 text-muted">
        {hint}
      </span>
    </div>
  )
}
