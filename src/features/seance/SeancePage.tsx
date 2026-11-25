import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../../db'
import { getDraft, type FinishedWorkout } from '../../db/workouts'
import { ActiveWorkout } from './ActiveWorkout'
import { HistoryList } from './HistoryList'
import { SeanceHome } from './SeanceHome'
import { WorkoutDetail } from './WorkoutDetail'
import { WorkoutSummaryView } from './WorkoutSummaryView'

type View =
  | { kind: 'home' }
  | { kind: 'history' }
  | { kind: 'detail'; id: string; from: 'home' | 'history' }
  | { kind: 'summary'; result: FinishedWorkout; dayName: string | undefined }

export function SeancePage() {
  const draft = useLiveQuery(async () => (await getDraft(db)) ?? null)
  const [view, setView] = useState<View>({ kind: 'home' })
  const go = (v: View) => {
    setView(v)
    window.scrollTo(0, 0)
  }

  if (draft === undefined) return null

  if (view.kind === 'summary') return <WorkoutSummaryView result={view.result} dayName={view.dayName} onClose={() => go({ kind: 'home' })} />

  if (draft)
    return (
      <ActiveWorkout
        draft={draft}
        onFinished={async (result) => go({ kind: 'summary', result, dayName: (await db.programDays.get(result.workout.day))?.name })}
      />
    )

  switch (view.kind) {
    case 'history':
      return <HistoryList onBack={() => go({ kind: 'home' })} onOpen={(id) => go({ kind: 'detail', id, from: 'history' })} />
    case 'detail':
      return <WorkoutDetail id={view.id} onBack={() => go({ kind: view.from })} />
    default:
      return <SeanceHome onOpenHistory={() => go({ kind: 'history' })} onOpenWorkout={(id) => go({ kind: 'detail', id, from: 'home' })} />
  }
}
