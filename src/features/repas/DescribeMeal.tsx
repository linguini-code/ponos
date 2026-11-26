import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Sheet } from '../../components/Sheet'
import { db } from '../../db'
import { addEntry } from '../../db/diary'
import type { FoodRecord, IsoDate } from '../../db/types'
import { analyzeMeal, quantityLabel, quantityToGrams, type AnalyzedLine } from '../../domain/mealParser'
import { formatNumber, parseDecimal } from '../../domain/numbers'
import { MEALS, nutrientsFor, sumNutrients, type MealKey } from '../../domain/nutrition'
import { FoodSearch } from './FoodSearch'

type Line = AnalyzedLine<FoodRecord> & { gramsText: string }

type Props = { date: IsoDate; meal: MealKey; onDone: () => void }

const EXAMPLE = "200 g riz cuit, 150 g blanc de poulet, 1 c. à soupe d'huile d'olive, 2 oeufs, 1 banane"

/**
 * « Décrire le repas » : texte libre → aliments reconnus dans la base, quantités converties en grammes,
 * détail des macros ; chaque ligne se corrige avant l'ajout. Sans IA, hors ligne.
 */
export function DescribeMeal({ date, meal: initialMeal, onDone }: Props) {
  const foods = useLiveQuery(() => db.foods.toArray())
  const [text, setText] = useState('')
  const [lines, setLines] = useState<Line[] | null>(null)
  const [meal, setMeal] = useState<MealKey>(initialMeal)
  const [picking, setPicking] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)

  const analyze = () => {
    if (!foods) return
    setLines(analyzeMeal(text, foods, Date.now()).map((l) => ({ ...l, gramsText: l.grams === null ? '' : formatNumber(l.grams) })))
  }

  const update = (i: number, patch: Partial<Line>) => setLines((ls) => ls && ls.map((l, k) => (k === i ? { ...l, ...patch } : l)))

  const chooseFood = (i: number, food: FoodRecord) => {
    const l = lines?.[i]
    if (!l) return
    // si le poids venait d'une estimation par pièce/portion, on la recalcule pour le nouvel aliment
    const grams = l.quantity?.unit && ['g', 'kg', 'ml', 'cl', 'l'].includes(l.quantity.unit) ? l.grams : quantityToGrams(l.quantity, food, l.foodQuery)
    const candidates = l.candidates.includes(food) ? l.candidates : [food, ...l.candidates]
    update(i, { food, candidates, grams, gramsText: grams === null ? l.gramsText : formatNumber(grams) })
  }

  if (picking !== null)
    return (
      <Sheet title="Choisir l'aliment" onClose={() => setPicking(null)}>
        <FoodSearch
          onPick={(f) => {
            chooseFood(picking, f)
            setPicking(null)
          }}
        />
      </Sheet>
    )

  // ---------- Saisie du texte ----------
  if (!lines)
    return (
      <div>
        <p className="muted mb-2 text-sm">
          Écris ce que tu as mangé avec les quantités : grammes, « c. à soupe », « verre », « tranche », « portion » ou un nombre de pièces. Sépare par des
          virgules ou des retours à la ligne.
        </p>
        <textarea
          className="field mb-3 h-40 w-full p-3 text-left"
          style={{ fontSize: 16 }}
          aria-label="Description du repas"
          placeholder={EXAMPLE}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoFocus
        />
        <button type="button" className="btn-primary w-full" disabled={!text.trim() || !foods} onClick={analyze}>
          Calculer
        </button>
        <p className="muted mt-3 text-xs">Sans IA : les aliments sont cherchés dans CIQUAL et tes aliments perso. Tu peux corriger chaque ligne avant l'ajout.</p>
      </div>
    )

  // ---------- Résultat ----------
  const resolved = lines.map((l) => {
    const grams = parseDecimal(l.gramsText)
    return { l, grams, n: l.food && grams && grams > 0 ? nutrientsFor(l.food, grams) : null }
  })
  const valid = resolved.filter((r) => r.n)
  const total = sumNutrients(valid.map((r) => r.n!))
  const skipped = resolved.length - valid.length

  return (
    <div>
      <ul className="space-y-2">
        {resolved.map(({ l, n }, i) => (
          <li key={i} className={`card p-3 ${n ? '' : 'border-amber-400 dark:border-amber-600'}`}>
            <div className="mb-2 flex items-start gap-2">
              <p className="muted min-w-0 flex-1 text-xs">« {l.raw} »</p>
              <button type="button" className="btn-ghost -mr-2 -mt-2 min-h-9 min-w-9 px-2 text-sm" aria-label={`Retirer « ${l.raw} »`} onClick={() => setLines(lines.filter((_, k) => k !== i))}>
                ✕
              </button>
            </div>
            <div className="mb-2">
              {l.candidates.length > 0 ? (
                <select
                  className="field text-left"
                  aria-label={`Aliment pour « ${l.raw} »`}
                  value={l.food?.id ?? ''}
                  onChange={(e) => {
                    if (e.target.value === '__search') return setPicking(i)
                    const f = l.candidates.find((c) => c.id === e.target.value)
                    if (f) chooseFood(i, f)
                  }}
                >
                  {l.candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="__search">Chercher un autre aliment…</option>
                </select>
              ) : (
                <button type="button" className="btn-secondary w-full text-sm" onClick={() => setPicking(i)}>
                  Aliment non reconnu : chercher…
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                className="field w-24"
                type="text"
                inputMode="decimal"
                aria-label={`Poids en grammes pour « ${l.raw} »`}
                placeholder="g"
                value={l.gramsText}
                onChange={(e) => update(i, { gramsText: e.target.value })}
              />
              <span className="muted text-sm">g</span>
              <span className="muted min-w-0 flex-1 truncate text-right text-xs">{quantityLabel(l.quantity, l.grams)}</span>
            </div>
            {n && (
              <p className="mt-2 text-sm tabular-nums">
                <span className="font-semibold">{Math.round(n.kcal)} kcal</span>
                <span className="muted">
                  {' '}
                  · P {formatNumber(n.protein)} · G {formatNumber(n.carbs)} · L {formatNumber(n.fat)} g
                </span>
              </p>
            )}
          </li>
        ))}
      </ul>

      <section className="card my-4 p-3" aria-label="Total du repas">
        <p className="muted text-xs">Total estimé ({valid.length} aliment{valid.length > 1 ? 's' : ''})</p>
        <p className="text-2xl font-bold tabular-nums">{Math.round(total.kcal)} kcal</p>
        <p className="tabular-nums">
          Protéines {formatNumber(total.protein, 0)} g · Glucides {formatNumber(total.carbs, 0)} g · Lipides {formatNumber(total.fat, 0)} g
        </p>
        {skipped > 0 && <p className="mt-1 text-sm text-amber-700 dark:text-amber-400">{skipped} ligne(s) incomplète(s) : choisis l'aliment ou le poids, sinon elles seront ignorées.</p>}
      </section>

      <fieldset className="mb-4">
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

      <button
        type="button"
        className="btn-primary w-full text-lg"
        disabled={valid.length === 0 || busy}
        onClick={async () => {
          setBusy(true)
          const now = Date.now()
          for (const [k, r] of valid.entries()) await addEntry(db, { date, meal, food: r.l.food!, grams: r.grams!, now: now + k })
          onDone()
        }}
      >
        Ajouter {valid.length} aliment{valid.length > 1 ? 's' : ''} au journal
      </button>
      <button type="button" className="btn-ghost mt-2 w-full" onClick={() => setLines(null)}>
        Modifier le texte
      </button>
    </div>
  )
}
