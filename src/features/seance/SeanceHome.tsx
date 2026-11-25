import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Page } from '../../components/Page'
import { db } from '../../db'
import { startWorkout } from '../../db/workouts'
import { formatDateShort, formatDuration } from '../../domain/dates'
import { formatPrescription } from '../../domain/program'
import { nextCycleDay } from '../../domain/progression'

type Props = { onOpenHistory: () => void; onOpenWorkout: (id: string) => void }

export function SeanceHome({ onOpenHistory, onOpenWorkout }: Props) {
  const data = useLiveQuery(async () => {
    const [days, exercises, recent, count] = await Promise.all([
      db.programDays.toArray(),
      db.exercises.toArray(),
      db.workouts.orderBy('startedAt').reverse().limit(3).toArray(),
      db.workouts.count(),
    ])
    return { days, exercises, recent, count, next: nextCycleDay(recent[0]?.day) }
  })
  const [picked, setPicked] = useState<number | null>(null)
  const [starting, setStarting] = useState(false)

  if (!data) return <Page title="Séance">{null}</Page>
  const selected = picked ?? data.next
  const day = data.days.find((d) => d.day === selected)
  const exercises = data.exercises.filter((e) => e.day === selected).sort((a, b) => a.order - b.order)
  const dayName = (n: number) => data.days.find((d) => d.day === n)?.name ?? `J${n}`

  const start = async () => {
    setStarting(true)
    try {
      await startWorkout(db, selected, Date.now())
    } finally {
      setStarting(false)
    }
  }

  return (
    <Page title="Séance">
      <div className="mb-3 grid grid-cols-6 gap-1.5" role="radiogroup" aria-label="Jour du programme">
        {data.days.map((d) => (
          <button
            key={d.day}
            type="button"
            role="radio"
            aria-checked={d.day === selected}
            onClick={() => setPicked(d.day)}
            className={`relative min-h-11 rounded-xl text-sm font-semibold ${
              d.day === selected ? 'bg-accent text-stone-950' : 'bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-200'
            }`}
          >
            J{d.day}
            {d.day === data.next && <span className="absolute right-1 top-1 size-1.5 rounded-full bg-current" aria-label="suggéré" />}
          </button>
        ))}
      </div>

      {day && (
        <section className="card">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent-strong dark:text-accent">
            Jour {day.day} {day.day === data.next ? '· prochain du cycle' : ''}
          </p>
          <h2 className="text-xl font-bold">{day.name}</h2>
          <p className="muted mb-3 text-sm">{day.focus}</p>
          <ul className="mb-4 space-y-1 text-sm">
            {exercises.map((ex) => (
              <li key={ex.id} className="flex justify-between gap-2">
                <span>{ex.name}</span>
                <span className="muted shrink-0 tabular-nums">{formatPrescription(ex)}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="btn-primary w-full text-lg" onClick={start} disabled={starting}>
            Commencer {day.name}
          </button>
        </section>
      )}

      <section className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Dernières séances</h2>
          {data.count > 0 && (
            <button type="button" className="btn-ghost -mr-3 text-sm" onClick={onOpenHistory}>
              Tout voir ({data.count})
            </button>
          )}
        </div>
        {data.recent.length === 0 ? (
          <p className="muted text-sm">Aucune séance enregistrée pour l'instant.</p>
        ) : (
          <ul className="space-y-2">
            {data.recent.map((w) => (
              <li key={w.id}>
                <button type="button" className="card flex w-full items-center justify-between text-left" onClick={() => onOpenWorkout(w.id)}>
                  <span>
                    <span className="font-medium">{dayName(w.day)}</span>
                    <span className="muted block text-sm">{formatDateShort(w.date)}</span>
                  </span>
                  <span className="muted text-sm tabular-nums">{formatDuration(w.endedAt - w.startedAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Page>
  )
}
