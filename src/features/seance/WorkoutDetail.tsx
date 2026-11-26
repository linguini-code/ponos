import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Page } from '../../components/Page'
import { db } from '../../db'
import { deleteWorkout } from '../../db/workouts'
import { formatDateShort, formatDuration } from '../../domain/dates'
import { formatThousands } from '../../domain/numbers'
import { BackButton } from './BackHeader'
import { formatSet } from './format'
import { WorkoutKcal } from './WorkoutKcal'

type Props = { id: string; onBack: () => void }

export function WorkoutDetail({ id, onBack }: Props) {
  const [confirm, setConfirm] = useState(false)
  const data = useLiveQuery(async () => {
    const w = await db.workouts.get(id)
    if (!w) return null
    const [day, bw] = await Promise.all([db.programDays.get(w.day), db.exercises.filter((e) => e.bodyweight).primaryKeys()])
    return { w, day, bodyweight: new Set(bw) }
  }, [id])

  if (data === undefined) return <Page title="Séance">{null}</Page>
  if (data === null)
    return (
      <Page title="Séance">
        <BackButton onBack={onBack} />
        <p className="muted">Séance introuvable.</p>
      </Page>
    )

  const { w, day, bodyweight } = data
  const sets = w.exercises.reduce((n, e) => n + e.sets.length, 0)
  const volume = w.exercises.reduce((v, e) => v + e.sets.reduce((s, x) => s + x.weightKg * x.reps, 0), 0)

  return (
    <Page title={`J${w.day} · ${day?.name ?? ''}`}>
      <BackButton onBack={onBack} />
      <p className="muted mb-4 text-sm">
        {formatDateShort(w.date, new Date().getFullYear())} · {formatDuration(w.endedAt - w.startedAt)} · {sets} série{sets > 1 ? 's' : ''} · {formatThousands(volume)} kg
      </p>
      <div className="card mb-3">
        <WorkoutKcal durationMs={w.endedAt - w.startedAt} />
      </div>
      <ul className="space-y-2">
        {w.exercises.map((e, i) => (
          <li key={i} className="card">
            <p className="font-medium">{e.name}</p>
            <p className="muted text-sm tabular-nums">{e.sets.map((s) => formatSet(s, e.exerciseId ? bodyweight.has(e.exerciseId) : false)).join(' · ')}</p>
          </li>
        ))}
      </ul>
      <button type="button" className="btn-ghost mt-6 w-full text-red-600 dark:text-red-400" onClick={() => setConfirm(true)}>
        Supprimer cette séance
      </button>
      {confirm && (
        <ConfirmDialog
          title="Supprimer cette séance ?"
          confirmLabel="Supprimer"
          danger
          onCancel={() => setConfirm(false)}
          onConfirm={async () => {
            await deleteWorkout(db, w.id)
            onBack()
          }}
        >
          Elle disparaîtra de l'historique et des records. Cette action est définitive.
        </ConfirmDialog>
      )}
    </Page>
  )
}
