import { useLiveQuery } from 'dexie-react-hooks'
import { useDeferredValue, useMemo, useState } from 'react'
import { db } from '../../db'
import type { FoodRecord } from '../../db/types'
import { searchFoods } from '../../domain/foodSearch'
import { formatNumber } from '../../domain/numbers'

type Props = { onPick?: (food: FoodRecord) => void; onCreate?: (name: string) => void }

/** Recherche dans la base d'aliments (CIQUAL + aliments perso), utilisable hors ligne. */
export function FoodSearch({ onPick, onCreate }: Props) {
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  const foods = useLiveQuery(() => db.foods.toArray())
  const results = useMemo(() => (foods ? searchFoods(foods, deferred, Date.now(), 60) : []), [foods, deferred])

  return (
    <div>
      <input
        className="field mb-3 text-left"
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="Rechercher un aliment (ex. riz cuit)"
        aria-label="Rechercher un aliment"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {onCreate && (
        <button type="button" className="btn-secondary mb-3 w-full text-sm" onClick={() => onCreate(query.trim())}>
          + Créer un aliment{query.trim() ? ` « ${query.trim()} »` : ''}
        </button>
      )}
      {foods && results.length === 0 && (
        <p className="muted text-sm">{deferred.trim() ? 'Aucun aliment trouvé.' : 'Tes favoris et aliments récents apparaîtront ici.'}</p>
      )}
      <ul className="divide-y divide-stone-200 dark:divide-stone-800">
        {results.map((f) => (
          <li key={f.id}>
            <button type="button" className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => onPick?.(f)} disabled={!onPick}>
              <span className="min-w-0 flex-1">
                <span className="block leading-snug">
                  {f.favorite ? '★ ' : ''}
                  {f.name}
                </span>
                <span className="muted block text-xs tabular-nums">
                  P {formatNumber(f.protein)} · G {formatNumber(f.carbs)} · L {formatNumber(f.fat)} g
                  {f.source === 'custom' && ' · perso'}
                </span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="font-semibold">{Math.round(f.kcal)}</span>
                <span className="muted block text-xs">{f.kcalEstimated ? 'kcal* /100 g' : 'kcal /100 g'}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {results.some((f) => f.kcalEstimated) && (
        <p className="muted mt-2 text-xs">* kcal absentes de la table CIQUAL, calculées à partir des macros (coefficients du règlement UE 1169/2011).</p>
      )}
      <p className="muted mt-4 text-xs">Source : Table de composition nutritionnelle des aliments Ciqual 2020, ANSES (Licence Ouverte).</p>
    </div>
  )
}
