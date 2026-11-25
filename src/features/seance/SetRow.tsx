import { useEffect, useState } from 'react'
import { canValidate, type DraftSet } from '../../domain/draft'
import { formatNumber, parseDecimal, parseInteger } from '../../domain/numbers'

type Props = {
  index: number
  set: DraftSet
  bodyweight: boolean
  onChange: (patch: { weightKg?: number | null; reps?: number | null }) => void
  onToggle: (values: { weightKg: number | null; reps: number | null }) => void
}

const showWeight = (w: number | null, bodyweight: boolean) => (w === null || (bodyweight && w === 0) ? '' : formatNumber(w, 2))
const showReps = (r: number | null) => (r === null ? '' : String(r))

/** Une série : charge + reps + validation. La saisie garde le texte tapé (« 52, ») tant qu'il est cohérent avec la base. */
export function SetRow({ index, set, bodyweight, onChange, onToggle }: Props) {
  const [w, setW] = useState(() => showWeight(set.weightKg, bodyweight))
  const [r, setR] = useState(() => showReps(set.reps))

  // Resynchronise si la valeur a changé ailleurs (suggestion appliquée, recopie de la série précédente…)
  useEffect(() => {
    const local = parseDecimal(w)
    const same = bodyweight ? (local ?? 0) === (set.weightKg ?? 0) : local === set.weightKg
    if (!same) setW(showWeight(set.weightKg, bodyweight))
  }, [set.weightKg, bodyweight])
  useEffect(() => {
    if (parseInteger(r) !== set.reps) setR(showReps(set.reps))
  }, [set.reps])

  const weightKg = parseDecimal(w)
  const reps = parseInteger(r)
  const valid = set.done || canValidate({ weightKg, reps, done: false }, bodyweight)

  const toggle = () => {
    ;(document.activeElement as HTMLElement | null)?.blur()
    onToggle({ weightKg, reps })
  }

  return (
    <div
      className={`grid grid-cols-[2rem_1fr_1fr_3rem] items-center gap-2 rounded-xl px-1 py-1 ${set.done ? 'bg-emerald-50 dark:bg-emerald-950/40' : ''}`}
    >
      <span className="muted text-center text-sm font-semibold tabular-nums">{index + 1}</span>
      <input
        className="field"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="next"
        aria-label={`${bodyweight ? 'Lest' : 'Charge'} série ${index + 1} (kg)`}
        placeholder={bodyweight ? 'PC' : 'kg'}
        value={w}
        onChange={(e) => {
          setW(e.target.value)
          const v = parseDecimal(e.target.value)
          if (v !== null || e.target.value.trim() === '') onChange({ weightKg: v })
        }}
      />
      <input
        className="field"
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        enterKeyHint="done"
        aria-label={`Répétitions série ${index + 1}`}
        placeholder="reps"
        value={r}
        onChange={(e) => {
          setR(e.target.value)
          const v = parseInteger(e.target.value)
          if (v !== null || e.target.value.trim() === '') onChange({ reps: v })
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && valid && !set.done) toggle()
        }}
      />
      <button
        type="button"
        onClick={toggle}
        disabled={!valid}
        aria-pressed={set.done}
        aria-label={set.done ? `Annuler la validation de la série ${index + 1}` : `Valider la série ${index + 1}`}
        className={`flex size-12 items-center justify-center rounded-xl transition active:scale-95 disabled:opacity-30 ${
          set.done ? 'bg-emerald-600 text-white' : 'bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-200'
        }`}
      >
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </button>
    </div>
  )
}
