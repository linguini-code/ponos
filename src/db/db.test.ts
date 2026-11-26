import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import rawProgram from '../../data/program.json'
import type { Program } from '../domain/program'
import { newId } from './ids'
import { getDayExercises, getRestSec, programHash, setRestSec, syncProgram } from './program'
import { PonosDB } from './schema'

const program = rawProgram as unknown as Program
let db: PonosDB

async function freshDb() {
  db = new PonosDB(`test-${newId()}`)
  await db.open()
  return db
}

afterEach(async () => {
  await db?.delete()
})

describe('syncProgram', () => {
  it('charge les 6 jours et les 38 exercices au premier lancement', async () => {
    await freshDb()
    expect(await syncProgram(db, program)).toBe(true)
    expect(await db.programDays.count()).toBe(6)
    expect(await db.exercises.count()).toBe(38)
  })

  it('ne recharge pas un programme inchangé', async () => {
    await freshDb()
    await syncProgram(db, program)
    expect(await syncProgram(db, program)).toBe(false)
  })

  it("garde l'ordre du programme pour un jour", async () => {
    await freshDb()
    await syncProgram(db, program)
    const day1 = await getDayExercises(db, 1)
    expect(day1.map((e) => e.id)).toEqual(program.days[0]!.exercises.map((e) => e.id))
  })

  it('recharge un programme modifié sans toucher aux réglages de repos ni aux séances', async () => {
    await freshDb()
    await syncProgram(db, program)
    await setRestSec(db, 'barbell-bench-press', 200)
    await db.workouts.add({ id: 'w1', date: '2026-11-13', day: 1, startedAt: 1, endedAt: 2, exercises: [] })

    const modified: Program = structuredClone(program)
    modified.days[0]!.exercises.pop() // un exercice retiré
    expect(programHash(modified)).not.toBe(programHash(program))
    expect(await syncProgram(db, modified)).toBe(true)

    expect(await db.exercises.count()).toBe(37)
    expect((await db.exerciseSettings.get('barbell-bench-press'))?.restSec).toBe(200)
    expect(await db.workouts.count()).toBe(1)
  })
})

describe('temps de repos', () => {
  it('utilise le programme par défaut, puis le réglage mémorisé', async () => {
    await freshDb()
    await syncProgram(db, program)
    const bench = (await db.exercises.get('barbell-bench-press'))!
    expect(await getRestSec(db, bench)).toBe(150)
    await setRestSec(db, bench.id, 165)
    expect(await getRestSec(db, bench)).toBe(165)
  })
})

describe('index composés', () => {
  it('retrouve les entrées du journal par date et repas', async () => {
    await freshDb()
    const base = { foodId: null, name: 'Riz', grams: 100, kcal: 130, protein: 2.7, carbs: 28, fat: 0.3, createdAt: 0 }
    await db.diaryEntries.bulkAdd([
      { ...base, id: 'a', date: '2026-11-13', meal: 'dej' },
      { ...base, id: 'b', date: '2026-11-13', meal: 'din' },
      { ...base, id: 'c', date: '2026-11-14', meal: 'dej' },
    ])
    const rows = await db.diaryEntries.where('[date+meal]').equals(['2026-11-13', 'dej']).toArray()
    expect(rows.map((r) => r.id)).toEqual(['a'])
  })
})

describe('newId', () => {
  it('produit des UUID v4 distincts', () => {
    const a = newId()
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(newId()).not.toBe(a)
  })
})

import { Dexie } from 'dexie'

describe('migration v1 → v2', () => {
  it('garde les données existantes et ajoute la table des pas', async () => {
    const name = `test-${newId()}`
    // base telle qu'elle existait en v1 (schéma d'origine)
    const v1 = new Dexie(name)
    v1.version(1).stores({
      programDays: 'day',
      exercises: 'id, day',
      exerciseSettings: 'exerciseId',
      workouts: 'id, date, day, startedAt, sourceId',
      draftWorkout: 'key',
      foods: 'id, source, nameNorm, favorite, lastUsedAt, ciqualCode',
      diaryEntries: 'id, date, [date+meal], foodId, sourceId',
      bodyweight: 'date',
      settings: 'key',
    })
    await v1.open()
    await v1.table('workouts').add({ id: 'w1', date: '2026-11-13', day: 1, startedAt: 1, endedAt: 2, exercises: [] })
    await v1.table('settings').put({ key: 'profile', value: { age: 27 } })
    v1.close()

    db = new PonosDB(name)
    await db.open()
    expect(db.verno).toBe(2)
    expect(await db.workouts.get('w1')).toMatchObject({ date: '2026-11-13' })
    expect((await db.settings.get('profile'))!.value).toEqual({ age: 27 })
    await db.dailySteps.put({ date: '2026-11-13', steps: 8000 })
    expect(await db.dailySteps.count()).toBe(1)
  })
})
