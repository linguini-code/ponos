import { useLiveQuery } from 'dexie-react-hooks'
import { Page } from '../../components/Page'
import { db } from '../../db'
import { formatDateShort, formatDuration } from '../../domain/dates'
import { BackButton } from './BackHeader'

type Props = { onBack: () => void; onOpen: (id: string) => void }

export function HistoryList({ onBack, onOpen }: Props) {
  const data = useLiveQuery(async () => {
    const [workouts, days] = await Promise.all([db.workouts.orderBy('startedAt').reverse().toArray(), db.programDays.toArray()])
    return { workouts, names: new Map(days.map((d) => [d.day, d.name])) }
  })
  const year = new Date().getFullYear()

  return (
    <Page title="Historique">
      <BackButton onBack={onBack} />
      {data && data.workouts.length === 0 && <p className="muted">Aucune séance enregistrée.</p>}
      <ul className="space-y-2">
        {data?.workouts.map((w) => {
          const sets = w.exercises.reduce((n, e) => n + e.sets.length, 0)
          return (
            <li key={w.id}>
              <button type="button" className="card flex w-full items-center justify-between text-left" onClick={() => onOpen(w.id)}>
                <span>
                  <span className="font-medium">
                    J{w.day} · {data.names.get(w.day) ?? ''}
                  </span>
                  <span className="muted block text-sm">{formatDateShort(w.date, year)}</span>
                </span>
                <span className="muted text-right text-sm tabular-nums">
                  {formatDuration(w.endedAt - w.startedAt)}
                  <span className="block">{sets} série{sets > 1 ? 's' : ''}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Page>
  )
}
