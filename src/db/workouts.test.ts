import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import rawProgram from '../../data/program.json'
import { toggleSetDone, updateSet } from '../domain/draft'
import type { Program } from '../domain/program'
import { newId } from './ids'
import { syncProgram } from './program'
import { PonosDB } from './schema'
import { deleteWorkout, discardDraft, finishWorkout, getDraft, lastWorkoutDay, startWorkout, updateDraftExercise } from './workouts'

let db: PonosDB
const T = new Date(2026, 10, 20, 18, 0).getTime()

beforeEach(async () => {
  db = new PonosDB(`test-${newId()}`)
  await db.open()
  await syncProgram(db, rawProgram as unknown as Program)
})
afterEach(async () => {
  await db.delete()
})

async function logBench(weightKg: number, reps: number, at: number) {
  await startWorkout(db, 1, at)
  await updateDraftExercise(db, 0, (ex) => toggleSetDone(updateSet(ex, 0, { weightKg, reps }), 0, false))
  return finishWorkout(db, at + 3_600_000)
}

describe('séance', () => {
  it('démarre avec les exercices et séries du jour', async () => {
    const d = await startWorkout(db, 1, T)
    expect(d.date).toBe('2026-11-20')
    expect(d.exercises).toHaveLength(7)
    expect(d.exercises[0]!.exerciseId).toBe('barbell-bench-press')
    expect(d.exercises[0]!.sets).toHaveLength(4)
    expect(await getDraft(db)).toEqual(d)
  })

  it('sauvegarde chaque modification', async () => {
    await startWorkout(db, 1, T)
    await updateDraftExercise(db, 0, (ex) => updateSet(ex, 0, { weightKg: 50, reps: 8 }))
    expect((await getDraft(db))!.exercises[0]!.sets[0]).toMatchObject({ weightKg: 50, reps: 8, done: false })
  })

  it('refuse de terminer sans série validée', async () => {
    await startWorkout(db, 1, T)
    expect(await finishWorkout(db, T + 1000)).toBeUndefined()
    expect(await getDraft(db)).toBeDefined()
  })

  it('termine : enregistre, efface le brouillon, résume', async () => {
    const r = await logBench(50, 8, T)
    expect(r!.summary).toMatchObject({ setsDone: 1, volumeKg: 400, durationMs: 3_600_000, records: [] })
    expect(await getDraft(db)).toBeUndefined()
    expect(await db.workouts.count()).toBe(1)
    expect(await lastWorkoutDay(db)).toBe(1)
  })

  it('pré-remplit la séance suivante et détecte un record', async () => {
    await logBench(50, 8, T)
    const next = await startWorkout(db, 1, T + 86_400_000)
    expect(next.exercises[0]!.sets[0]).toMatchObject({ weightKg: 50, reps: 8 })
    await updateDraftExercise(db, 0, (ex) => toggleSetDone(updateSet(ex, 0, { weightKg: 55, reps: 8 }), 0, false))
    const r = await finishWorkout(db, T + 90_000_000)
    expect(r!.summary.records.map((x) => x.kind)).toEqual(['1rm'])
  })

  it('abandonne et supprime', async () => {
    await startWorkout(db, 2, T)
    await discardDraft(db)
    expect(await getDraft(db)).toBeUndefined()
    const r = await logBench(40, 10, T)
    await deleteWorkout(db, r!.workout.id)
    expect(await db.workouts.count()).toBe(0)
  })
})

import { pauseTimer, startTimer } from '../domain/timer'
import { getWorkoutOptions, setWorkoutOption } from './options'
import { setRestTimer } from './workouts'

describe('chrono et options', () => {
  it('le chrono est sauvegardé avec la séance', async () => {
    await startWorkout(db, 1, T)
    await setRestTimer(db, () => startTimer(90, T, 'barbell-bench-press'))
    expect((await getDraft(db))!.restTimer).toMatchObject({ status: 'running', endsAt: T + 90_000 })
    await setRestTimer(db, (t) => (t ? pauseTimer(t, T + 30_000) : t))
    expect((await getDraft(db))!.restTimer).toMatchObject({ status: 'paused', remainingMs: 60_000 })
    await setRestTimer(db, () => null)
    expect((await getDraft(db))!.restTimer).toBeNull()
  })

  it('options par défaut puis modifiées', async () => {
    expect(await getWorkoutOptions(db)).toEqual({ autoStartRest: true, keepAwake: true, sound: true })
    await setWorkoutOption(db, 'keepAwake', false)
    expect(await getWorkoutOptions(db)).toEqual({ autoStartRest: true, keepAwake: false, sound: true })
  })
})
