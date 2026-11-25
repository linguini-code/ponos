import type { PonosDB } from './schema'
import type { BodyweightRecord, IsoDate } from './types'

/** Enregistre (ou remplace) le poids d'un jour. */
export async function setBodyweight(db: PonosDB, date: IsoDate, kg: number): Promise<void> {
  await db.bodyweight.put({ date, kg: Math.round(kg * 10) / 10 })
}

export async function deleteBodyweight(db: PonosDB, date: IsoDate): Promise<void> {
  await db.bodyweight.delete(date)
}

/** Pesées les plus récentes d'abord. */
export async function recentBodyweights(db: PonosDB, limit = 14): Promise<BodyweightRecord[]> {
  return db.bodyweight.orderBy('date').reverse().limit(limit).toArray()
}
