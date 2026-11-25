import { useState } from 'react'
import { Field } from '../../components/Field'
import type { FoodRecord } from '../../db/types'
import { formatNumber, parseDecimal } from '../../domain/numbers'
import { hasErrors, kcalConsistencyWarning, validateCustomFood, type CustomFoodInput } from '../../domain/validation'

type Props = {
  initial?: Partial<FoodRecord>
  submitLabel: string
  onSubmit: (input: CustomFoodInput) => void | Promise<void>
  onDelete?: () => void
}

const str = (n: number | undefined) => (n === undefined ? '' : formatNumber(n, 2))

/** Création / modification d'un aliment perso à partir de son étiquette (valeurs pour 100 g). */
export function CustomFoodForm({ initial, submitLabel, onSubmit, onDelete }: Props) {
  const [v, setV] = useState({
    name: initial?.name ?? '',
    kcal: str(initial?.kcal),
    protein: str(initial?.protein),
    carbs: str(initial?.carbs),
    fat: str(initial?.fat),
    portionG: str(initial?.portionG),
    portionLabel: initial?.portionLabel ?? '',
  })
  const [submitted, setSubmitted] = useState(false)

  const input: Partial<CustomFoodInput> = {
    name: v.name,
    kcal: parseDecimal(v.kcal) ?? undefined,
    protein: parseDecimal(v.protein) ?? undefined,
    carbs: parseDecimal(v.carbs) ?? undefined,
    fat: parseDecimal(v.fat) ?? undefined,
    portionG: v.portionG.trim() ? (parseDecimal(v.portionG) ?? Number.NaN) : undefined,
    portionLabel: v.portionLabel,
  }
  const errors = validateCustomFood(input)
  const shown = submitted ? errors : {}
  const warning = !hasErrors(errors) ? kcalConsistencyWarning(input as CustomFoodInput) : undefined
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value })
  const num = { type: 'text', inputMode: 'decimal' as const, enterKeyHint: 'next' as const }

  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        setSubmitted(true)
        if (!hasErrors(errors)) await onSubmit(input as CustomFoodInput)
      }}
      className="space-y-4"
    >
      <Field label="Nom" value={v.name} onChange={set('name')} error={shown.name} placeholder="ex. Skyr nature Siggi's" enterKeyHint="next" />
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Valeurs pour 100 g (étiquette)</legend>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Énergie" suffix="kcal" value={v.kcal} onChange={set('kcal')} error={shown.kcal} {...num} />
          <Field label="Protéines" suffix="g" value={v.protein} onChange={set('protein')} error={shown.protein} {...num} />
          <Field label="Glucides" suffix="g" value={v.carbs} onChange={set('carbs')} error={shown.carbs} {...num} />
          <Field label="Lipides" suffix="g" value={v.fat} onChange={set('fat')} error={shown.fat} {...num} />
        </div>
      </fieldset>
      {warning && <p className="rounded-xl bg-amber-50 p-3 text-sm dark:bg-amber-950/40">{warning}</p>}
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Portion (facultatif)</legend>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Poids" suffix="g" value={v.portionG} onChange={set('portionG')} error={shown.portionG} placeholder="ex. 150" {...num} />
          <Field label="Nom de la portion" value={v.portionLabel} onChange={set('portionLabel')} placeholder="pot, tranche…" enterKeyHint="done" />
        </div>
      </fieldset>
      <button type="submit" className="btn-primary w-full text-lg">
        {submitLabel}
      </button>
      {onDelete && (
        <button type="button" className="btn-ghost w-full text-red-600 dark:text-red-400" onClick={onDelete}>
          Supprimer cet aliment
        </button>
      )}
    </form>
  )
}
