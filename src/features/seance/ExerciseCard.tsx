import { useState } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { db } from '../../db'
import type { ExerciseRecord } from '../../db/types'
import { setRestSec } from '../../db/program'
import { setRestTimer, updateDraft, updateDraftExercise } from '../../db/workouts'
import { addSet, applyLoad, removeLastSet, toggleSetWithValues, updateSet, type DraftExercise } from '../../domain/draft'
import { formatNumber } from '../../domain/numbers'
import { formatPrescription } from '../../domain/program'
import { suggestLoad, type SetPerf } from '../../domain/progression'
import { startTimer } from '../../domain/timer'
import { RestControl } from './rest/RestControl'
import { formatSet } from './format'
import { SetRow } from './SetRow'

type Props = {
  index: number
  ex: DraftExercise
  info: ExerciseRecord | undefined
  last: SetPerf[] | undefined
  restSec: number
  autoStartRest: boolean
}

export function ExerciseCard({ index, ex, info, last, restSec, autoStartRest }: Props) {
  const [confirmRemove, setConfirmRemove] = useState(false)
  const bodyweight = info?.bodyweight ?? false
  const update = (fn: (e: DraftExercise) => DraftExercise) => updateDraftExercise(db, index, fn)

  const suggestion = info ? suggestLoad(last, info) : undefined
  const showSuggestion = suggestion && ex.sets.some((s) => !s.done && (s.weightKg ?? 0) < suggestion.weightKg)
  const done = ex.sets.filter((s) => s.done).length
  const lastSet = ex.sets.at(-1)

  const remove = () => {
    if (lastSet?.done) setConfirmRemove(true)
    else void update(removeLastSet)
  }

  return (
    <section className="card" aria-label={ex.name}>
      <header className="mb-2 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold leading-tight">{ex.name}</h2>
          {info && (
            <p className="muted text-sm">
              {info.target} · <span className="tabular-nums">{formatPrescription(info)}</span>
              {bodyweight && ' · lest facultatif'}
            </p>
          )}
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-sm font-semibold tabular-nums ${
            done >= ex.sets.length && done > 0 ? 'bg-emerald-600 text-white' : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'
          }`}
        >
          {done}/{ex.sets.length}
        </span>
      </header>

      <p className="muted mb-2 text-sm">
        {last ? (
          <>
            Dernière fois : <span className="tabular-nums">{last.map((s) => formatSet(s, bodyweight)).join(' · ')}</span>
          </>
        ) : (
          'Première fois'
        )}
      </p>

      {showSuggestion && suggestion && (
        <div className="mb-2 flex items-center gap-2 rounded-xl bg-amber-50 p-2 pl-3 text-sm dark:bg-amber-950/40">
          <p className="flex-1">
            <span className="font-semibold">Progression : {bodyweight ? '+' : ''}{formatNumber(suggestion.weightKg)} kg</span>
            <span className="muted block">{suggestion.reason}</span>
          </p>
          <button type="button" className="btn-primary min-h-11 text-sm" onClick={() => update((e) => applyLoad(e, suggestion.weightKg))}>
            Appliquer
          </button>
        </div>
      )}

      {info && (
        <RestControl
          restSec={restSec}
          defaultSec={info.restSec}
          onChange={(sec) => void setRestSec(db, info.id, sec)}
          onStart={() => void setRestTimer(db, () => startTimer(restSec, Date.now(), info.id))}
        />
      )}

      <div className="muted grid grid-cols-[2rem_1fr_1fr_3rem] gap-2 px-1 text-center text-xs font-medium uppercase">
        <span>#</span>
        <span>{bodyweight ? 'Lest kg' : 'kg'}</span>
        <span>Reps{info?.perSide ? ` ${info.perSide}` : ''}</span>
        <span />
      </div>
      <div className="space-y-1">
        {ex.sets.map((s, i) => (
          <SetRow
            key={i}
            index={i}
            set={s}
            bodyweight={bodyweight}
            onChange={(patch) => void update((e) => updateSet(e, i, patch))}
            onToggle={(values) =>
              void updateDraft(db, (draft) => {
                const cur = draft.exercises[index]
                if (!cur) return draft
                // valide avec les valeurs affichées, même si la dernière frappe n'est pas encore en base
                const r = toggleSetWithValues(cur, i, values, bodyweight)
                const exercises = draft.exercises.map((e, k) => (k === index ? r.ex : e))
                const restTimer = r.validated && autoStartRest ? startTimer(restSec, Date.now(), ex.exerciseId) : draft.restTimer
                return { ...draft, exercises, restTimer }
              })
            }
          />
        ))}
      </div>

      <div className="mt-2 flex gap-2">
        <button type="button" className="btn-ghost flex-1 text-sm" onClick={() => void update((e) => addSet(e, last, bodyweight))}>
          + Série
        </button>
        <button type="button" className="btn-ghost flex-1 text-sm" onClick={remove} disabled={ex.sets.length === 0}>
          − Série
        </button>
      </div>

      {confirmRemove && (
        <ConfirmDialog
          title="Retirer une série validée ?"
          confirmLabel="Retirer"
          danger
          onCancel={() => setConfirmRemove(false)}
          onConfirm={() => {
            setConfirmRemove(false)
            void update(removeLastSet)
          }}
        >
          La série {ex.sets.length} de {ex.name} est validée.
        </ConfirmDialog>
      )}
    </section>
  )
}
