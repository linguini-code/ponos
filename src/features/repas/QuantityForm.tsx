import { useState } from 'react'
import { formatNumber, parseDecimal } from '../../domain/numbers'
import { gramsFromPortions, MEALS, nutrientsFor, type MealKey, type Nutrients } from '../../domain/nutrition'

type Props = {
  /** valeurs pour 100 g */
  per100: Nutrients
  initialGrams: number
  portionG?: number
  portionLabel?: string
  meal: MealKey
  submitLabel: string
  onSubmit: (grams: number, meal: MealKey) => void
  onDelete?: () => void
  note?: string
}

const QUICK_GRAMS = [50, 100, 150, 200, 250]

/** Saisie de la quantité (g ou portions) avec aperçu des valeurs, choix du repas. */
export function QuantityForm({ per100, initialGrams, portionG, portionLabel, meal: initialMeal, submitLabel, onSubmit, onDelete, note }: Props) {
  const hasPortion = !!portionG && portionG > 0
  // un aliment avec portion démarre sur « 1 portion » quand la quantité initiale est la portion
  const startInPortions = hasPortion && initialGrams === portionG
  const [unit, setUnit] = useState<'g' | 'portion'>(startInPortions ? 'portion' : 'g')
  const [text, setText] = useState(startInPortions ? '1' : formatNumber(initialGrams))
  const [meal, setMeal] = useState<MealKey>(initialMeal)

  const value = parseDecimal(text)
  const grams = value === null ? null : unit === 'portion' && portionG ? gramsFromPortions(value, portionG) : value
  const n = grams !== null ? nutrientsFor(per100, grams) : null
  const valid = grams !== null && grams > 0

  const switchUnit = (u: 'g' | 'portion') => {
    if (u === unit || !portionG) return
    if (value !== null) setText(formatNumber(u === 'portion' ? value / portionG : value * portionG, 2))
    setUnit(u)
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onSubmit(grams, meal)
      }}
    >
      <div className="mb-3 flex items-center gap-2">
        <input
          className="field h-14 flex-1 text-2xl font-semibold"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          aria-label={unit === 'g' ? 'Quantité en grammes' : 'Nombre de portions'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.target.select()}
          autoFocus
        />
        {hasPortion ? (
          <div className="flex rounded-xl bg-stone-200 p-1 dark:bg-stone-800" role="radiogroup" aria-label="Unité">
            {(['g', 'portion'] as const).map((u) => (
              <button
                key={u}
                type="button"
                role="radio"
                aria-checked={unit === u}
                onClick={() => switchUnit(u)}
                className={`min-h-11 rounded-lg px-3 text-sm font-semibold ${unit === u ? 'bg-white shadow dark:bg-stone-950' : 'muted'}`}
              >
                {u === 'g' ? 'g' : (portionLabel ?? 'portion')}
              </button>
            ))}
          </div>
        ) : (
          <span className="muted px-2 text-lg font-semibold">g</span>
        )}
      </div>

      {unit === 'g' && (
        <div className="mb-3 flex flex-wrap gap-2">
          {QUICK_GRAMS.map((g) => (
            <button key={g} type="button" className="btn-secondary min-h-10 px-3 text-sm" onClick={() => setText(String(g))}>
              {g} g
            </button>
          ))}
        </div>
      )}
      {unit === 'portion' && portionG && <p className="muted mb-3 text-sm">1 {portionLabel ?? 'portion'} = {formatNumber(portionG)} g{grams ? ` · ${formatNumber(grams)} g au total` : ''}</p>}

      <dl className="card mb-4 grid grid-cols-4 gap-1 p-3 text-center">
        {[
          ['kcal', n ? Math.round(n.kcal) : '–'],
          ['Prot.', n ? formatNumber(n.protein) : '–'],
          ['Gluc.', n ? formatNumber(n.carbs) : '–'],
          ['Lip.', n ? formatNumber(n.fat) : '–'],
        ].map(([label, v]) => (
          <div key={label}>
            <dt className="muted text-xs">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="muted -mt-2 mb-4 text-xs">{note}</p>}

      <fieldset className="mb-5">
        <legend className="muted mb-1 text-sm">Repas</legend>
        <div className="grid grid-cols-4 gap-1.5">
          {MEALS.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={meal === m.id}
              onClick={() => setMeal(m.id)}
              className={`min-h-11 rounded-xl px-1 text-xs font-semibold ${meal === m.id ? 'bg-accent text-stone-950' : 'bg-stone-200 dark:bg-stone-800'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </fieldset>

      <button type="submit" className="btn-primary w-full text-lg" disabled={!valid}>
        {submitLabel}
      </button>
      {onDelete && (
        <button type="button" className="btn-ghost mt-2 w-full text-red-600 dark:text-red-400" onClick={onDelete}>
          Supprimer du journal
        </button>
      )}
    </form>
  )
}
