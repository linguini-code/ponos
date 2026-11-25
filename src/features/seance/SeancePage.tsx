import rawProgram from '../../../data/program.json'
import { Page } from '../../components/Page'
import { formatPrescription, type Program } from '../../domain/program'

const program = rawProgram as unknown as Program

// Provisoire (étape 1) : aperçu du programme. La séance arrive à l'étape 4.
export function SeancePage() {
  return (
    <Page title="Séance">
      <ul className="space-y-3">
        {program.days.map((d) => (
          <li key={d.day} className="rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent-strong dark:text-accent">Jour {d.day}</p>
            <p className="text-lg font-semibold">{d.name}</p>
            <p className="mb-2 text-sm text-stone-500 dark:text-stone-400">{d.focus}</p>
            <ul className="space-y-1 text-sm">
              {d.exercises.map((ex) => (
                <li key={ex.id} className="flex justify-between gap-2">
                  <span>{ex.name}</span>
                  <span className="shrink-0 tabular-nums text-stone-500 dark:text-stone-400">{formatPrescription(ex)}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </Page>
  )
}
