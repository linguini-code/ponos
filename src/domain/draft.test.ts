import { describe, expect, it } from 'vitest'
import { addSet, applyLoad, canValidate, countDone, createDraftExercises, removeLastSet, toggleSetDone, toLoggedExercises, updateSet, type DraftExercise } from './draft'

const bench = { id: 'bench', name: 'Barbell Bench Press', sets: 4, bodyweight: false }
const dips = { id: 'dips', name: 'Chest Dips', sets: 3, bodyweight: true }

describe('createDraftExercises', () => {
  it('pré-remplit avec la dernière performance, puis la dernière série', () => {
    const [ex] = createDraftExercises([bench], () => [
      { weightKg: 40, reps: 8 },
      { weightKg: 50, reps: 6 },
    ])
    expect(ex!.sets.map((s) => [s.weightKg, s.reps, s.done])).toEqual([
      [40, 8, false],
      [50, 6, false],
      [50, 6, false],
      [50, 6, false],
    ])
  })
  it('séries vides sans historique (lest 0 au poids du corps)', () => {
    const [b, d] = createDraftExercises([bench, dips], () => undefined)
    expect(b!.sets).toHaveLength(4)
    expect(b!.sets[0]).toEqual({ weightKg: null, reps: null, done: false })
    expect(d!.sets[0]).toEqual({ weightKg: 0, reps: null, done: false })
  })
})

describe('validation des séries', () => {
  const empty: DraftExercise = createDraftExercises([bench], () => undefined)[0]!

  it('exige reps et charge (sauf poids du corps)', () => {
    expect(canValidate({ weightKg: null, reps: 8, done: false }, false)).toBe(false)
    expect(canValidate({ weightKg: null, reps: 8, done: false }, true)).toBe(true)
    expect(canValidate({ weightKg: 40, reps: 0, done: false }, false)).toBe(false)
    expect(toggleSetDone(empty, 0, false)).toBe(empty)
  })

  it('valide, recopie dans la série suivante vide, et dévalide', () => {
    let ex = updateSet(empty, 0, { weightKg: 60, reps: 8 })
    ex = toggleSetDone(ex, 0, false)
    expect(ex.sets[0]).toEqual({ weightKg: 60, reps: 8, done: true })
    expect(ex.sets[1]).toEqual({ weightKg: 60, reps: 8, done: false })
    expect(ex.sets[2]).toEqual({ weightKg: null, reps: null, done: false })
    ex = toggleSetDone(ex, 0, false)
    expect(ex.sets[0]!.done).toBe(false)
  })

  it('ne recopie pas sur une série déjà remplie', () => {
    let ex = updateSet(empty, 0, { weightKg: 60, reps: 8 })
    ex = updateSet(ex, 1, { weightKg: 70, reps: 5 })
    ex = toggleSetDone(ex, 0, false)
    expect(ex.sets[1]).toEqual({ weightKg: 70, reps: 5, done: false })
  })

  it('poids du corps : charge vide = 0 kg', () => {
    let ex: DraftExercise = { exerciseId: 'dips', name: 'Dips', sets: [{ weightKg: null, reps: 10, done: false }] }
    ex = toggleSetDone(ex, 0, true)
    expect(ex.sets[0]).toEqual({ weightKg: 0, reps: 10, done: true })
  })
})

describe('ajout, retrait, charge suggérée', () => {
  it('ajoute une série pré-remplie depuis la précédente', () => {
    const ex = addSet({ exerciseId: 'b', name: 'B', sets: [{ weightKg: 50, reps: 6, done: true }] }, undefined, false)
    expect(ex.sets[1]).toEqual({ weightKg: 50, reps: 6, done: false })
  })
  it('retire la dernière série', () => {
    expect(removeLastSet({ exerciseId: 'b', name: 'B', sets: [{ weightKg: 1, reps: 1, done: false }] }).sets).toEqual([])
  })
  it('applique la charge aux séries non validées seulement', () => {
    const ex = applyLoad(
      {
        exerciseId: 'b',
        name: 'B',
        sets: [
          { weightKg: 50, reps: 8, done: true },
          { weightKg: 50, reps: 8, done: false },
        ],
      },
      52.5,
    )
    expect(ex.sets.map((s) => s.weightKg)).toEqual([50, 52.5])
  })
})

describe('fin de séance', () => {
  it('ne garde que les séries validées et les exercices faits', () => {
    const exercises: DraftExercise[] = [
      {
        exerciseId: 'b',
        name: 'B',
        sets: [
          { weightKg: 50, reps: 8, done: true },
          { weightKg: 50, reps: 8, done: false },
        ],
      },
      { exerciseId: 'c', name: 'C', sets: [{ weightKg: 10, reps: 10, done: false }] },
    ]
    expect(countDone(exercises)).toBe(1)
    expect(toLoggedExercises(exercises)).toEqual([{ exerciseId: 'b', name: 'B', sets: [{ weightKg: 50, reps: 8, done: true }] }])
  })
})

import { toggleSetWithValues } from './draft'

describe('toggleSetWithValues', () => {
  const ex: DraftExercise = { exerciseId: 'b', name: 'B', sets: [{ weightKg: null, reps: null, done: false }] }
  it('valide avec les valeurs affichées et le signale', () => {
    const r = toggleSetWithValues(ex, 0, { weightKg: 60, reps: 8 }, false)
    expect(r.validated).toBe(true)
    expect(r.ex.sets[0]).toEqual({ weightKg: 60, reps: 8, done: true })
  })
  it('dévalider ne démarre pas de repos', () => {
    const done = toggleSetWithValues(ex, 0, { weightKg: 60, reps: 8 }, false).ex
    const r = toggleSetWithValues(done, 0, { weightKg: 60, reps: 8 }, false)
    expect(r.validated).toBe(false)
    expect(r.ex.sets[0]!.done).toBe(false)
  })
  it('valeurs invalides : rien ne change', () => {
    expect(toggleSetWithValues(ex, 0, { weightKg: 60, reps: null }, false).validated).toBe(false)
  })
})
