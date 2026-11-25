import { useLiveQuery } from 'dexie-react-hooks'
import { Page } from '../../components/Page'
import { db } from '../../db'
import { formatPrescription } from '../../domain/program'

// Provisoire (étapes 1–2) : aperçu du programme lu depuis la base. La séance arrive à l'étape 4.
export function SeancePage() {
  const data = useLiveQuery(async () => {
    const [days, exercises, settings] = await Promise.all([db.programDays.toArray(), db.exercises.toArray(), db.exerciseSettings.toArray()])
    const rest = new Map(settings.map((s) => [s.exerciseId, s.restSec]))
    return days.map((d) => ({
      ...d,
      exercises: exercises
        .filter((e) => e.day === d.day)
        .sort((a, b) => a.order - b.order)
        .map((e) => ({ ...e, restSec: rest.get(e.id) ?? e.restSec })),
    }))
  })

  if (!data) return <Page title="Séance">{null}</Page>

  return (
    <Page title="Séance">
      <ul className="space-y-3">
        {data.map((d) => (
          <li key={d.day} className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent-strong dark:text-accent">Jour {d.day}</p>
            <p className="text-lg font-semibold">{d.name}</p>
            <p className="mb-2 text-sm text-stone-500 dark:text-stone-400">{d.focus}</p>
            <ul className="space-y-1 text-sm">
              {d.exercises.map((ex) => (
                <li key={ex.id} className="flex justify-between gap-2">
                  <span>{ex.name}</span>
                  <span className="shrink-0 tabular-nums text-stone-500 dark:text-stone-400">
                    {formatPrescription(ex)} · {ex.restSec} s
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </Page>
  )
}
