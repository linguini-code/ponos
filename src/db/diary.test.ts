import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { normalizeText } from '../domain/nutrition'
import { addEntry, copyMealFromPreviousDay, deleteEntry, getDayEntries, moveEntry, updateEntryGrams } from './diary'
import { newId } from './ids'
import { getTargets, saveProfile } from './profile'
import { PonosDB } from './schema'
import type { FoodRecord } from './types'

let db: PonosDB
const riz: FoodRecord = {
  id: 'ciqual:9104',
  source: 'ciqual',
  name: 'Riz blanc, cuit, non salé',
  nameNorm: normalizeText('Riz blanc, cuit, non salé'),
  kcal: 145,
  protein: 2.9,
  carbs: 31.8,
  fat: 0.4,
  favorite: 0,
  lastUsedAt: 0,
}

beforeEach(async () => {
  db = new PonosDB(`test-${newId()}`)
  await db.open()
  await db.foods.add(riz)
})
afterEach(async () => {
  await db.delete()
})

describe('journal', () => {
  it('ajoute une entrée avec ses valeurs figées et marque l’aliment comme récent', async () => {
    const e = await addEntry(db, { date: '2026-11-20', meal: 'dej', food: riz, grams: 250, now: 1000 })
    expect(e).toMatchObject({ name: riz.name, grams: 250, kcal: 362.5, protein: 7.3, carbs: 79.5, fat: 1 })
    expect((await db.foods.get(riz.id))!.lastUsedAt).toBe(1000)
    // modifier l'aliment ne change pas l'historique
    await db.foods.update(riz.id, { kcal: 999 })
    expect((await getDayEntries(db, '2026-11-20'))[0]!.kcal).toBe(362.5)
  })

  it('change le poids par proportion, refuse 0 g', async () => {
    const e = await addEntry(db, { date: '2026-11-20', meal: 'dej', food: riz, grams: 200, now: 1 })
    await updateEntryGrams(db, e.id, 100)
    expect(await db.diaryEntries.get(e.id)).toMatchObject({ grams: 100, kcal: 145, carbs: 31.8 })
    await updateEntryGrams(db, e.id, 0)
    expect((await db.diaryEntries.get(e.id))!.grams).toBe(100)
  })

  it('déplace et supprime', async () => {
    const e = await addEntry(db, { date: '2026-11-20', meal: 'dej', food: riz, grams: 100, now: 1 })
    await moveEntry(db, e.id, 'din')
    expect((await db.diaryEntries.get(e.id))!.meal).toBe('din')
    await deleteEntry(db, e.id)
    expect(await db.diaryEntries.count()).toBe(0)
  })

  it('reprend le repas de la veille', async () => {
    await addEntry(db, { date: '2026-11-19', meal: 'pdj', food: riz, grams: 100, now: 1 })
    await addEntry(db, { date: '2026-11-19', meal: 'pdj', food: riz, grams: 50, now: 2 })
    await addEntry(db, { date: '2026-11-19', meal: 'din', food: riz, grams: 300, now: 3 })
    expect(await copyMealFromPreviousDay(db, '2026-11-20', 'pdj', 10)).toBe(2)
    const today = await getDayEntries(db, '2026-11-20')
    expect(today.map((e) => [e.meal, e.grams])).toEqual([
      ['pdj', 100],
      ['pdj', 50],
    ])
    expect(new Set(today.map((e) => e.id)).size).toBe(2)
    expect(await copyMealFromPreviousDay(db, '2026-11-20', 'col', 10)).toBe(0)
  })
})

describe('objectifs', () => {
  it('aucun objectif sans profil, puis calculés', async () => {
    expect(await getTargets(db)).toBeUndefined()
    await saveProfile(db, { sex: 'h', age: 27, heightCm: 176, weightKg: 69, activity: 1.55, goal: 'seche', proteinPerKg: 2 })
    expect((await getTargets(db))!.target.kcal).toBe(2060)
  })
})
