import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import rawProgram from '../../data/program.json'
import { toggleSetDone, updateSet } from '../domain/draft'
import type { Program } from '../domain/program'
import { applyPrototypeImport, exportBackup, hasUserData, lastBackupAt, markBackupDone, planPrototypeImport, restoreBackup, summarizeBackup } from './backup'
import { parseImportFile, type PrototypeExport } from './backupFormat'
import { setBodyweight } from './bodyweight'
import { setSteps } from './steps'
import { ciqualId, syncCiqual, type CiqualFile } from './ciqual'
import { addEntry } from './diary'
import { createCustomFood, toggleFavorite } from './foods'
import { newId } from './ids'
import { getWorkoutOptions, setWorkoutOption } from './options'
import { getProfile, saveProfile } from './profile'
import { setRestSec, syncProgram } from './program'
import { PonosDB } from './schema'
import { finishWorkout, startWorkout, updateDraftExercise } from './workouts'

let db: PonosDB
const ciqual: CiqualFile = {
  meta: { version: 't', source: 't', licence: 't' },
  groups: {},
  foods: [['9104', 'Riz blanc, cuit, non salé', 145, 2.9, 31.8, 0.4, '03', 0]],
}
const nox = { sex: 'h' as const, age: 27, heightCm: 176, weightKg: 69, goal: 'seche' as const, proteinPerKg: 2 }

async function freshDb() {
  const d = new PonosDB(`test-${newId()}`)
  await d.open()
  await syncProgram(d, rawProgram as unknown as Program)
  await syncCiqual(d, 't', async () => ciqual)
  return d
}

beforeEach(async () => {
  db = await freshDb()
})
afterEach(async () => {
  await db.delete()
})

async function fillData(d: PonosDB) {
  await startWorkout(d, 1, 1_000)
  await updateDraftExercise(d, 0, (ex) => toggleSetDone(updateSet(ex, 0, { weightKg: 50, reps: 8 }), 0, false))
  await finishWorkout(d, 2_000)
  await setRestSec(d, 'barbell-bench-press', 165)
  const skyr = await createCustomFood(d, { name: 'Skyr', kcal: 63, protein: 11, carbs: 4, fat: 0.2, portionG: 150, portionLabel: 'pot' })
  const riz = (await d.foods.get(ciqualId('9104')))!
  await addEntry(d, { date: '2026-11-20', meal: 'dej', food: riz, grams: 200, now: 3_000 })
  await addEntry(d, { date: '2026-11-20', meal: 'col', food: skyr, grams: 150, now: 3_001 })
  await toggleFavorite(d, riz.id)
  await setBodyweight(d, '2026-11-20', 68.6)
  await setSteps(d, '2026-11-20', 9500)
  await saveProfile(d, nox)
  await setWorkoutOption(d, 'keepAwake', false)
}

describe('sauvegarde et restauration', () => {
  it('restaure une ancienne sauvegarde sans pas', async () => {
    await fillData(db)
    const backup = await exportBackup(db, 1)
    delete backup.data.dailySteps
    await restoreBackup(db, backup)
    expect(await db.dailySteps.count()).toBe(0)
    expect(await db.workouts.count()).toBe(1)
  })

  it('aller-retour complet vers une autre base', async () => {
    expect(await hasUserData(db)).toBe(false)
    await fillData(db)
    expect(await hasUserData(db)).toBe(true)
    const backup = await exportBackup(db, 9_999)
    expect(summarizeBackup(backup)).toEqual({ workouts: 1, diaryEntries: 2, customFoods: 1, bodyweight: 1, hasProfile: true })
    expect(backup.data.settings.map((s) => s.key)).not.toContain('programHash')

    // passage par du texte, comme un vrai fichier
    const parsed = parseImportFile(JSON.stringify(backup))
    expect(parsed.kind).toBe('ponos')

    const other = await freshDb()
    try {
      await createCustomFood(other, { name: 'À écraser', kcal: 1, protein: 0, carbs: 0, fat: 0 })
      await restoreBackup(other, parsed.kind === 'ponos' ? parsed.backup : backup)
      expect(await other.workouts.count()).toBe(1)
      expect(await other.diaryEntries.count()).toBe(2)
      expect((await other.foods.where('source').equals('custom').toArray()).map((f) => f.name)).toEqual(['Skyr'])
      expect((await other.foods.get(ciqualId('9104')))!).toMatchObject({ favorite: 1, lastUsedAt: 3_000 })
      expect((await other.exerciseSettings.get('barbell-bench-press'))!.restSec).toBe(165)
      expect(await getProfile(other)).toEqual(nox)
      expect((await getWorkoutOptions(other)).keepAwake).toBe(false)
      expect(await lastBackupAt(other)).toBe(9_999)
      expect((await other.dailySteps.get('2026-11-20'))!.steps).toBe(9500)
      expect(await other.exercises.count()).toBe(38) // programme intact
      const again = await exportBackup(other, 9_999)
      expect(again.data).toEqual({ ...backup.data, settings: expect.any(Array) })
    } finally {
      await other.delete()
    }
  })

  it('date de dernière sauvegarde', async () => {
    expect(await lastBackupAt(db)).toBeUndefined()
    await markBackupDone(db, 42)
    expect(await lastBackupAt(db)).toBe(42)
  })
})

const proto: PrototypeExport = {
  settings: {
    profile: { sex: 'h', age: '28', height: '176', weight: '70', act: 1.55, goal: 'seche', pkg: 2, kcalOverride: '' },
    pantry: ['riz'],
    custom: [
      { n: 'Pesto', k: 467, p: 6.7, c: 6.7, f: 46.7, u: 30, ul: 'portion' },
      { n: 'skyr', k: 60, p: 10, c: 4, f: 0, u: 150, ul: 'portion' },
    ],
    weights: [
      { d: '2026-11-13', kg: 69 },
      { d: '2026-11-20', kg: 70 },
    ],
  },
  days: { '2026-11-13': { date: '2026-11-13', meals: { dej: [{ id: 'e1', n: 'Riz', g: 250, k: 325, p: 6.8, c: 70, f: 0.8 }] } } },
  workouts: [{ id: 'w1', date: '2026-11-13', day: 1, start: 100, end: 200, ex: [{ n: 'Barbell Bench Press', sets: [{ w: 50, r: 6 }] }] }],
}

describe('import du prototype', () => {
  it('importe tout dans une base vide', async () => {
    const plan = await planPrototypeImport(db, proto)
    expect(plan.newWorkouts).toHaveLength(1)
    expect(plan.newEntries).toHaveLength(1)
    expect(plan.newCustomFoods).toHaveLength(2)
    expect(plan.hasProfile).toBe(false)
    await applyPrototypeImport(db, plan, { replaceProfile: false })
    expect(await db.workouts.count()).toBe(1)
    expect((await getProfile(db))!.age).toBe(28)
    expect(await db.bodyweight.count()).toBe(2)
    expect((await db.settings.get('pantry'))!.value).toEqual(['riz'])
  })

  it('réimporter le même fichier ne crée pas de doublons', async () => {
    await applyPrototypeImport(db, await planPrototypeImport(db, proto), { replaceProfile: false })
    const again = await planPrototypeImport(db, proto)
    expect(again.duplicates).toEqual({ workouts: 1, entries: 1, customFoods: 2 })
    await applyPrototypeImport(db, again, { replaceProfile: false })
    expect(await db.workouts.count()).toBe(1)
    expect(await db.diaryEntries.count()).toBe(1)
    expect(await db.foods.where('source').equals('custom').count()).toBe(2)
  })

  it('garde le profil, les aliments et les pesées déjà dans Ponos sauf demande', async () => {
    await fillData(db) // profil 27 ans, Skyr, pesée 68,6 le 20/11
    const plan = await planPrototypeImport(db, proto)
    expect(plan.hasProfile).toBe(true)
    expect(plan.duplicates.customFoods).toBe(1) // « skyr » = « Skyr »
    await applyPrototypeImport(db, plan, { replaceProfile: false })
    expect((await getProfile(db))!.age).toBe(27)
    expect((await db.bodyweight.get('2026-11-20'))!.kg).toBe(68.6)
    await applyPrototypeImport(db, await planPrototypeImport(db, proto), { replaceProfile: true })
    expect((await getProfile(db))!.age).toBe(28)
  })
})
