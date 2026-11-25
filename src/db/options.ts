import type { PonosDB } from './schema'
import { getSetting, setSetting } from './settings'
import { DEFAULT_WORKOUT_OPTIONS, type WorkoutOptions } from './types'

const KEY = 'workoutOptions'

export async function getWorkoutOptions(db: PonosDB): Promise<WorkoutOptions> {
  return { ...DEFAULT_WORKOUT_OPTIONS, ...((await getSetting<Partial<WorkoutOptions>>(db, KEY)) ?? {}) }
}

export async function setWorkoutOption<K extends keyof WorkoutOptions>(db: PonosDB, key: K, value: WorkoutOptions[K]): Promise<void> {
  await setSetting(db, KEY, { ...(await getWorkoutOptions(db)), [key]: value })
}
