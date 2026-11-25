import { computeTargets, type Profile, type TargetBreakdown } from '../domain/nutrition'
import type { PonosDB } from './schema'
import { getSetting, setSetting } from './settings'

const KEY = 'profile'

export async function getProfile(db: PonosDB): Promise<Profile | undefined> {
  return getSetting<Profile>(db, KEY)
}

export async function saveProfile(db: PonosDB, profile: Profile): Promise<void> {
  await setSetting(db, KEY, profile)
}

/** Objectifs du jour d'après le profil (undefined tant que le profil n'est pas rempli). */
export async function getTargets(db: PonosDB): Promise<TargetBreakdown | undefined> {
  const p = await getProfile(db)
  return p ? computeTargets(p) : undefined
}
