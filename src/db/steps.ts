import type { PonosDB } from './schema'
import type { IsoDate } from './types'

/** Pas d'un jour (undefined = pas encore saisis). */
export async function getSteps(db: PonosDB, date: IsoDate): Promise<number | undefined> {
  return (await db.dailySteps.get(date))?.steps
}

/** Enregistre les pas d'un jour ; null efface la saisie. */
export async function setSteps(db: PonosDB, date: IsoDate, steps: number | null): Promise<void> {
  if (steps === null) await db.dailySteps.delete(date)
  else await db.dailySteps.put({ date, steps: Math.round(steps) })
}
