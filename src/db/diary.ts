import { addDays } from '../domain/dates'
import { nutrientsFor, scaleNutrients } from '../domain/nutrition'
import { newId } from './ids'
import type { PonosDB } from './schema'
import type { DiaryEntryRecord, FoodRecord, IsoDate, MealId } from './types'

/** Entrées d'une journée, dans l'ordre d'ajout. */
export async function getDayEntries(db: PonosDB, date: IsoDate): Promise<DiaryEntryRecord[]> {
  return (await db.diaryEntries.where('date').equals(date).toArray()).sort((a, b) => a.createdAt - b.createdAt)
}

/** Ajoute un aliment au journal : valeurs calculées et figées maintenant ; l'aliment devient « récent ». */
export async function addEntry(
  db: PonosDB,
  p: { date: IsoDate; meal: MealId; food: FoodRecord; grams: number; now: number },
): Promise<DiaryEntryRecord> {
  const entry: DiaryEntryRecord = {
    id: newId(),
    date: p.date,
    meal: p.meal,
    foodId: p.food.id,
    name: p.food.name,
    grams: p.grams,
    ...nutrientsFor(p.food, p.grams),
    createdAt: p.now,
  }
  await db.transaction('rw', db.diaryEntries, db.foods, async () => {
    await db.diaryEntries.add(entry)
    await db.foods.update(p.food.id, { lastUsedAt: p.now })
  })
  return entry
}

/** Change le poids d'une entrée (valeurs recalculées par proportion de l'entrée elle-même). */
export async function updateEntryGrams(db: PonosDB, id: string, grams: number): Promise<void> {
  if (grams <= 0) return
  await db.transaction('rw', db.diaryEntries, async () => {
    const e = await db.diaryEntries.get(id)
    if (!e) return
    await db.diaryEntries.put({ ...e, grams, ...scaleNutrients(e, e.grams, grams) })
  })
}

export async function moveEntry(db: PonosDB, id: string, meal: MealId): Promise<void> {
  await db.diaryEntries.update(id, { meal })
}

export async function deleteEntry(db: PonosDB, id: string): Promise<void> {
  await db.diaryEntries.delete(id)
}

/** Copie le même repas de la veille dans la journée `date`. Retourne le nombre d'entrées copiées. */
export async function copyMealFromPreviousDay(db: PonosDB, date: IsoDate, meal: MealId, now: number): Promise<number> {
  const source = await db.diaryEntries.where('[date+meal]').equals([addDays(date, -1), meal]).sortBy('createdAt')
  if (source.length === 0) return 0
  const copies = source.map((e, i): DiaryEntryRecord => {
    const { sourceId: _ignored, ...rest } = e
    return { ...rest, id: newId(), date, createdAt: now + i }
  })
  await db.diaryEntries.bulkAdd(copies)
  return copies.length
}
