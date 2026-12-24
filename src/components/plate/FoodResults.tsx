import { GroupLabel } from '@/components/log/GroupLabel'
import { nevoToFood, offToFood, type ExternalFoods } from '@/hooks/useFoodSearch'
import type { PlateDeskState } from '@/hooks/usePlateDesk'
import { t } from '@/lib/i18n'
import type { PlateFood } from '@/lib/plate'
import { PickRow } from './PickCards'

/** Products under each other, one tap away from the plate. */
export function FoodRows({ foods, desk, parent = false, className = 'flex flex-col gap-2' }: { foods: readonly PlateFood[]; desk: PlateDeskState; parent?: boolean; className?: string }) {
  return (
    <ul className={className}>
      {foods.map((f, i) => (
        <li key={`${i}-${f.name}`} className="min-w-0">
          <PickRow {...desk.pickProps(f)} parent={parent} />
        </li>
      ))}
    </ul>
  )
}

/** Search results: what the family knows first, then the national list, then the supermarket. */
export function FoodResults({
  query,
  results,
  external,
  desk,
  parent = false,
}: {
  query: string
  results: readonly PlateFood[]
  external: ExternalFoods
  desk: PlateDeskState
  parent?: boolean
}) {
  const typed = query.trim()
  if (typed === '') return null
  const nothing = results.length === 0 && external.nevo.length === 0 && external.online.length === 0 && !external.searching
  return (
    <>
      {results.length > 0 && (
        <section className="flex flex-col gap-2">
          <GroupLabel>Gevonden</GroupLabel>
          <FoodRows foods={results} desk={desk} parent={parent} />
        </section>
      )}
      {external.nevo.length > 0 && (
        <section className="flex flex-col gap-2">
          <GroupLabel aside="Officiële lijst, werkt ook zonder internet">Grote voedingslijst</GroupLabel>
          <FoodRows foods={external.nevo.map(nevoToFood)} desk={desk} parent={parent} />
          <p className="text-right text-[11px] font-bold text-muted">Bron: RIVM, NEVO-online versie 2025/9.0</p>
        </section>
      )}
      {(external.searching || external.online.length > 0) && (
        <section className="flex flex-col gap-2">
          <GroupLabel aside={external.searching ? t('common.loading') : undefined}>Uit de supermarkt</GroupLabel>
          <FoodRows foods={external.online.map(offToFood)} desk={desk} parent={parent} />
        </section>
      )}
      {nothing && (
        <div className="flex flex-col items-center gap-3 rounded-[10px] border-[2.5px] border-dashed border-locked bg-white px-4 py-6 text-center">
          <p className="text-[15px] font-extrabold">Niks gevonden voor &ldquo;{typed}&rdquo;.</p>
          <p className="text-sm font-bold text-muted">
            {parent ? 'Vul de waarde van het etiket zelf in.' : 'Weeg het af en vul het zelf in. Dat telt net zo goed.'}
          </p>
          <button type="button" onClick={() => desk.show({ kind: 'own', name: typed })} className="btn-hero !normal-case">
            Zelf invullen
          </button>
        </div>
      )}
    </>
  )
}
