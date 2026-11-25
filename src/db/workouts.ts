import { createDraftExercises, toLoggedExercises, type DraftExercise } from '../domain/draft'
import { localIsoDate } from '../domain/dates'
import { lastPerformance, summarizeWorkout, type WorkoutSummary } from '../domain/workout'
import { newId } from './ids'
import { getDayExercises } from './program'
import type { PonosDB } from './schema'
import type { DraftWorkoutRecord, WorkoutRecord } from './types'

/** Jour de la séance terminée la plus récente. */
export async function lastWorkoutDay(db: PonosDB): Promise<number | undefined> {
  return (await db.workouts.orderBy('startedAt').last())?.day
}

/** Démarre la séance d'un jour (remplace une éventuelle séance en cours). */
export async function startWorkout(db: PonosDB, day: number, now: number): Promise<DraftWorkoutRecord> {
  const [exercises, history] = await Promise.all([getDayExercises(db, day), db.workouts.toArray()])
  const draft: DraftWorkoutRecord = {
    key: 'current',
    id: newId(),
    date: localIsoDate(now),
    day,
    startedAt: now,
    exercises: createDraftExercises(exercises, (id) => lastPerformance(history, id)),
  }
  await db.draftWorkout.put(draft)
  return draft
}

export async function getDraft(db: PonosDB): Promise<DraftWorkoutRecord | undefined> {
  return db.draftWorkout.get('current')
}

/** Modifie un exercice de la séance en cours et sauvegarde immédiatement. */
export async function updateDraftExercise(db: PonosDB, index: number, fn: (ex: DraftExercise) => DraftExercise): Promise<void> {
  await db.transaction('rw', db.draftWorkout, async () => {
    const draft = await db.draftWorkout.get('current')
    const ex = draft?.exercises[index]
    if (!draft || !ex) return
    const exercises = draft.exercises.map((e, i) => (i === index ? fn(ex) : e))
    await db.draftWorkout.put({ ...draft, exercises })
  })
}

export async function discardDraft(db: PonosDB): Promise<void> {
  await db.draftWorkout.delete('current')
}

export interface FinishedWorkout {
  workout: WorkoutRecord
  summary: WorkoutSummary
}

/**
 * Enregistre la séance en cours (séries validées seulement) et calcule le résumé.
 * Renvoie undefined s'il n'y a pas de séance ou aucune série validée.
 */
export async function finishWorkout(db: PonosDB, now: number): Promise<FinishedWorkout | undefined> {
  return db.transaction('rw', db.draftWorkout, db.workouts, db.exercises, async () => {
    const draft = await db.draftWorkout.get('current')
    if (!draft) return undefined
    const exercises = toLoggedExercises(draft.exercises)
    if (exercises.length === 0) return undefined

    const workout: WorkoutRecord = { id: draft.id, date: draft.date, day: draft.day, startedAt: draft.startedAt, endedAt: now, exercises }
    const [history, bodyweightIds] = await Promise.all([
      db.workouts.toArray(),
      db.exercises.filter((e) => e.bodyweight).primaryKeys(),
    ])
    const bw = new Set(bodyweightIds)
    const summary = summarizeWorkout(workout, history, (id) => bw.has(id), now)

    await db.workouts.put(workout)
    await db.draftWorkout.delete('current')
    return { workout, summary }
  })
}

export async function deleteWorkout(db: PonosDB, id: string): Promise<void> {
  await db.workouts.delete(id)
}
