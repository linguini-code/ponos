import type { Program } from '../domain/program'
import type { PonosDB } from './schema'
import type { ExerciseRecord } from './types'
import { getSetting, setSetting } from './settings'

const PROGRAM_HASH_KEY = 'programHash'

/** Empreinte simple (djb2) du contenu du programme, pour détecter une nouvelle version. */
export function programHash(p: Program): string {
  const s = JSON.stringify(p.days)
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(16)
}

/**
 * Charge le programme dans la base au premier lancement, ou quand data/program.json a changé.
 * Les réglages de l'utilisateur (exerciseSettings) et l'historique ne sont jamais touchés.
 * Retourne true si le programme a été (re)chargé.
 */
export async function syncProgram(db: PonosDB, program: Program): Promise<boolean> {
  const hash = programHash(program)
  if ((await getSetting<string>(db, PROGRAM_HASH_KEY)) === hash) return false

  const exercises: ExerciseRecord[] = program.days.flatMap((d) =>
    d.exercises.map((ex, order) => ({
      id: ex.id,
      day: d.day,
      order,
      name: ex.name,
      target: ex.target,
      sets: ex.sets,
      repsMin: ex.repsMin,
      repsMax: ex.repsMax,
      perSide: ex.perSide,
      restSec: ex.restSec,
      incrementKg: ex.incrementKg,
      bodyweight: ex.bodyweight,
      muscles: ex.muscles,
    })),
  )

  await db.transaction('rw', db.programDays, db.exercises, db.settings, async () => {
    await db.programDays.clear()
    await db.exercises.clear()
    await db.programDays.bulkPut(program.days.map(({ day, name, focus }) => ({ day, name, focus })))
    await db.exercises.bulkPut(exercises)
    await setSetting(db, PROGRAM_HASH_KEY, hash)
  })
  return true
}

/** Exercices d'un jour, dans l'ordre du programme. */
export async function getDayExercises(db: PonosDB, day: number): Promise<ExerciseRecord[]> {
  return (await db.exercises.where('day').equals(day).toArray()).sort((a, b) => a.order - b.order)
}

/** Temps de repos effectif : réglage mémorisé, sinon valeur du programme. */
export async function getRestSec(db: PonosDB, exercise: Pick<ExerciseRecord, 'id' | 'restSec'>): Promise<number> {
  return (await db.exerciseSettings.get(exercise.id))?.restSec ?? exercise.restSec
}

export async function setRestSec(db: PonosDB, exerciseId: string, restSec: number): Promise<void> {
  await db.exerciseSettings.put({ exerciseId, restSec })
}
