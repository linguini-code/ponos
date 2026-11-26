import { Page } from '../../components/Page'
import type { FinishedWorkout } from '../../db/workouts'
import { formatDuration } from '../../domain/dates'
import { formatNumber, formatThousands } from '../../domain/numbers'
import { RECORD_LABEL } from './format'
import { WorkoutKcal } from './WorkoutKcal'

type Props = { result: FinishedWorkout; dayName: string | undefined; onClose: () => void }

export function WorkoutSummaryView({ result, dayName, onClose }: Props) {
  const { summary } = result
  const stats = [
    { label: 'Séries', value: String(summary.setsDone) },
    { label: 'Volume', value: `${formatThousands(summary.volumeKg)} kg` },
    { label: 'Durée', value: formatDuration(summary.durationMs) },
  ]
  return (
    <Page title="Séance terminée">
      <p className="muted -mt-2 mb-4">{dayName}</p>
      <dl className="mb-4 grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="card p-3 text-center">
            <dt className="muted text-xs uppercase">{s.label}</dt>
            <dd className="text-xl font-bold tabular-nums">{s.value}</dd>
          </div>
        ))}
      </dl>
      <p className="muted mb-4 text-xs">Volume = somme charge × reps des séries validées (lest seul pour le poids du corps).</p>
      <div className="card mb-4">
        <WorkoutKcal durationMs={summary.durationMs} />
      </div>

      <section className="card mb-6">
        <h2 className="mb-2 font-semibold">Records battus</h2>
        {summary.records.length === 0 ? (
          <p className="muted text-sm">Aucun cette fois-ci.</p>
        ) : (
          <ul className="space-y-2">
            {summary.records.map((r) => (
              <li key={`${r.exerciseId}-${r.kind}`} className="flex items-baseline justify-between gap-3">
                <span>
                  <span className="font-medium">{r.name}</span>
                  <span className="muted block text-sm">{RECORD_LABEL[r.kind]}</span>
                </span>
                <span className="shrink-0 tabular-nums">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {formatNumber(r.value)}
                    {r.kind === 'reps' ? ' reps' : ' kg'}
                  </span>
                  <span className="muted text-sm"> (avant {formatNumber(r.previous)})</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <button type="button" className="btn-primary w-full" onClick={onClose}>
        OK
      </button>
    </Page>
  )
}
