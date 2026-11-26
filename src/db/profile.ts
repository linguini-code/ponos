import { computeTargets, type Profile, type TargetBreakdown } from '../domain/nutrition'
import type { PonosDB } from './schema'
import { getSetting, setSetting } from './settings'
import { getSteps } from './steps'
import type { IsoDate } from './types'

const KEY = 'profile'

export async function getProfile(db: PonosDB): Promise<Profile | undefined> {
  return getSetting<Profile>(db, KEY)
}

export async function saveProfile(db: PonosDB, profile: Profile): Promise<void> {
  // l'ancien facteur d'activité n'est plus utilisé : on ne le conserve pas
  const { activity: _unused, ...rest } = profile
  await setSetting(db, KEY, rest)
}

/**
 * Objectifs d'un jour d'après le profil, les pas saisis et les séances terminées ce jour-là
 * (undefined tant que le profil n'est pas rempli).
 */
export async function getDayTargets(db: PonosDB, date: IsoDate): Promise<TargetBreakdown | undefined> {
  const [p, steps, workouts] = await Promise.all([getProfile(db), getSteps(db, date), db.workouts.where('date').equals(date).toArray()])
  if (!p) return undefined
  return computeTargets(p, { steps: steps ?? null, workoutDurationsMs: workouts.map((w) => w.endedAt - w.startedAt) })
}
