// Historique et résumé de séance (fonctions pures, indépendantes de la base).
import { best1RM, roundKg, type SetPerf } from './progression'

export interface LoggedSet extends SetPerf {
  done: boolean
}

export interface LoggedExercise {
  exerciseId: string | null
  name: string
  sets: LoggedSet[]
}

export interface LoggedWorkout {
  startedAt: number
  endedAt?: number
  exercises: LoggedExercise[]
}

const doneSets = (ex: LoggedExercise): SetPerf[] => ex.sets.filter((s) => s.done).map(({ weightKg, reps }) => ({ weightKg, reps }))

/** Séries validées de la séance la plus récente où l'exercice a été fait. */
export function lastPerformance(history: LoggedWorkout[], exerciseId: string): SetPerf[] | undefined {
  const sorted = [...history].sort((a, b) => b.startedAt - a.startedAt)
  for (const w of sorted) {
    const sets = w.exercises.filter((e) => e.exerciseId === exerciseId).flatMap(doneSets)
    if (sets.length > 0) return sets
  }
  return undefined
}

export type RecordKind = '1rm' | 'reps' | 'lest'

export interface PersonalRecord {
  exerciseId: string
  name: string
  kind: RecordKind
  value: number
  previous: number
}

export interface WorkoutSummary {
  setsDone: number
  /** somme charge × reps des séries validées (charge additionnelle pour le poids du corps) */
  volumeKg: number
  durationMs: number
  records: PersonalRecord[]
}

/**
 * Résumé d'une séance. Un record n'est compté que si l'exercice avait déjà un historique
 * (la première fois n'est pas un record). Exercices au poids du corps : records de reps
 * et de lest ; autres : 1RM estimé (Epley).
 */
export function summarizeWorkout(
  workout: LoggedWorkout,
  history: LoggedWorkout[],
  isBodyweight: (exerciseId: string) => boolean,
  now: number,
): WorkoutSummary {
  let setsDone = 0
  let volume = 0
  const records: PersonalRecord[] = []

  for (const ex of workout.exercises) {
    const sets = doneSets(ex)
    setsDone += sets.length
    volume += sets.reduce((sum, s) => sum + s.weightKg * s.reps, 0)
    if (!ex.exerciseId || sets.length === 0) continue
    const id = ex.exerciseId

    const past = history.flatMap((w) => w.exercises.filter((e) => e.exerciseId === id).flatMap(doneSets))
    if (past.length === 0) continue

    if (isBodyweight(id)) {
      const reps = Math.max(...sets.map((s) => s.reps))
      const prevReps = Math.max(...past.map((s) => s.reps))
      if (reps > prevReps) records.push({ exerciseId: id, name: ex.name, kind: 'reps', value: reps, previous: prevReps })
      const lest = Math.max(...sets.map((s) => s.weightKg))
      const prevLest = Math.max(...past.map((s) => s.weightKg))
      if (lest > 0 && lest > prevLest) records.push({ exerciseId: id, name: ex.name, kind: 'lest', value: lest, previous: prevLest })
    } else {
      const orm = best1RM(sets)
      const prevOrm = best1RM(past)
      if (orm > prevOrm + 1e-9) records.push({ exerciseId: id, name: ex.name, kind: '1rm', value: roundKg(orm), previous: roundKg(prevOrm) })
    }
  }

  return {
    setsDone,
    volumeKg: Math.round(volume),
    durationMs: Math.max(0, (workout.endedAt ?? now) - workout.startedAt),
    records,
  }
}
