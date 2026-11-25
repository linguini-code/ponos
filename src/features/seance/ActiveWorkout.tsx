import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { useNow } from '../../components/useNow'
import { db } from '../../db'
import type { DraftWorkoutRecord } from '../../db/types'
import { discardDraft, finishWorkout, type FinishedWorkout } from '../../db/workouts'
import { formatClock } from '../../domain/dates'
import { countDone } from '../../domain/draft'
import { lastPerformance } from '../../domain/workout'
import { ExerciseCard } from './ExerciseCard'

type Props = { draft: DraftWorkoutRecord; onFinished: (r: FinishedWorkout) => void }

export function ActiveWorkout({ draft, onFinished }: Props) {
  const now = useNow(1000)
  const [dialog, setDialog] = useState<'finish' | 'discard' | null>(null)

  const data = useLiveQuery(async () => {
    const [day, exercises, history] = await Promise.all([
      db.programDays.get(draft.day),
      db.exercises.where('day').equals(draft.day).toArray(),
      db.workouts.toArray(),
    ])
    return { day, exercises: new Map(exercises.map((e) => [e.id, e])), history }
  }, [draft.day])

  const lastById = useMemo(() => {
    const m = new Map<string, ReturnType<typeof lastPerformance>>()
    if (data) for (const e of draft.exercises) if (e.exerciseId) m.set(e.exerciseId, lastPerformance(data.history, e.exerciseId))
    return m
  }, [data, draft.exercises])

  const done = countDone(draft.exercises)
  const total = draft.exercises.reduce((n, e) => n + e.sets.length, 0)

  const finish = async () => {
    setDialog(null)
    const r = await finishWorkout(db, Date.now())
    if (r) onFinished(r)
  }

  return (
    <>
      <header
        className="sticky top-0 z-10 border-b border-stone-200 bg-stone-50/95 backdrop-blur dark:border-stone-800 dark:bg-stone-950/95"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">
              J{draft.day} · {data?.day?.name ?? ''}
            </p>
            <p className="muted text-sm tabular-nums">
              {formatClock(now - draft.startedAt)} · {done}/{total} séries
            </p>
          </div>
          <button type="button" className="btn-primary" onClick={() => setDialog(done > 0 ? 'finish' : 'discard')}>
            Terminer
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-3 px-4 pb-28 pt-3">
        {/* attendre les fiches d'exercice : le format des champs (poids du corps ou non) en dépend */}
        {data && draft.exercises.map((ex, i) => (
          <ExerciseCard
            key={`${ex.exerciseId ?? ex.name}-${i}`}
            index={i}
            ex={ex}
            info={ex.exerciseId ? data?.exercises.get(ex.exerciseId) : undefined}
            last={ex.exerciseId ? lastById.get(ex.exerciseId) : undefined}
          />
        ))}
        <button type="button" className="btn-ghost w-full text-sm text-red-600 dark:text-red-400" onClick={() => setDialog('discard')}>
          Abandonner la séance
        </button>
      </main>

      {dialog === 'finish' && (
        <ConfirmDialog title="Terminer la séance ?" confirmLabel="Terminer" onCancel={() => setDialog(null)} onConfirm={finish}>
          {done} série{done > 1 ? 's' : ''} validée{done > 1 ? 's' : ''}.
          {total > done && ` Les ${total - done} série${total - done > 1 ? 's' : ''} non validée${total - done > 1 ? 's' : ''} ne seront pas enregistrées.`}
        </ConfirmDialog>
      )}
      {dialog === 'discard' && (
        <ConfirmDialog
          title="Abandonner la séance ?"
          confirmLabel="Abandonner"
          danger
          onCancel={() => setDialog(null)}
          onConfirm={() => {
            setDialog(null)
            void discardDraft(db)
          }}
        >
          {done > 0 ? `Les ${done} séries validées seront perdues.` : 'Aucune série validée : rien ne sera enregistré.'}
        </ConfirmDialog>
      )}
    </>
  )
}
