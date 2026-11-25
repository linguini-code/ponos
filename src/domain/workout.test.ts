import { describe, expect, it } from 'vitest'
import { lastPerformance, summarizeWorkout, type LoggedWorkout } from './workout'

const set = (weightKg: number, reps: number, done = true) => ({ weightKg, reps, done })

const old: LoggedWorkout = {
  startedAt: 1_000,
  endedAt: 2_000,
  exercises: [
    { exerciseId: 'bench', name: 'Bench', sets: [set(50, 6), set(50, 6)] },
    { exerciseId: 'dips', name: 'Dips', sets: [set(0, 6), set(0, 5)] },
  ],
}
const older: LoggedWorkout = {
  startedAt: 500,
  exercises: [{ exerciseId: 'bench', name: 'Bench', sets: [set(45, 8)] }],
}

describe('lastPerformance', () => {
  it('prend la séance la plus récente, séries validées seulement', () => {
    const recent: LoggedWorkout = { startedAt: 3_000, exercises: [{ exerciseId: 'bench', name: 'Bench', sets: [set(52.5, 5), set(60, 1, false)] }] }
    expect(lastPerformance([older, recent, old], 'bench')).toEqual([{ weightKg: 52.5, reps: 5 }])
  })
  it('saute une séance où aucune série n’a été validée', () => {
    const abandoned: LoggedWorkout = { startedAt: 3_000, exercises: [{ exerciseId: 'bench', name: 'Bench', sets: [set(52.5, 5, false)] }] }
    expect(lastPerformance([old, abandoned], 'bench')).toHaveLength(2)
  })
  it('rien pour un exercice jamais fait', () => {
    expect(lastPerformance([old], 'squat')).toBeUndefined()
  })
})

describe('summarizeWorkout', () => {
  const isBw = (id: string) => id === 'dips' || id === 'pullups'

  it('compte séries, volume et durée (séries validées seulement)', () => {
    const w: LoggedWorkout = {
      startedAt: 0,
      endedAt: 3_600_000,
      exercises: [{ exerciseId: 'squat', name: 'Squat', sets: [set(100, 5), set(100, 5), set(120, 5, false)] }],
    }
    const s = summarizeWorkout(w, [], isBw, 0)
    expect(s.setsDone).toBe(2)
    expect(s.volumeKg).toBe(1000)
    expect(s.durationMs).toBe(3_600_000)
    expect(s.records).toEqual([])
  })

  it('utilise l’heure actuelle pour une séance non terminée', () => {
    expect(summarizeWorkout({ startedAt: 1_000, exercises: [] }, [], isBw, 61_000).durationMs).toBe(60_000)
  })

  it('détecte un record de 1RM estimé', () => {
    const w: LoggedWorkout = { startedAt: 5_000, exercises: [{ exerciseId: 'bench', name: 'Bench', sets: [set(50, 8)] }] }
    const s = summarizeWorkout(w, [old, older], isBw, 6_000)
    expect(s.records).toEqual([{ exerciseId: 'bench', name: 'Bench', kind: '1rm', value: 63.3, previous: 60 }])
  })

  it('pas de record à égalité ni à la première fois', () => {
    const tie: LoggedWorkout = { startedAt: 5_000, exercises: [{ exerciseId: 'bench', name: 'Bench', sets: [set(50, 6)] }] }
    expect(summarizeWorkout(tie, [old], isBw, 0).records).toEqual([])
    const first: LoggedWorkout = { startedAt: 5_000, exercises: [{ exerciseId: 'squat', name: 'Squat', sets: [set(100, 5)] }] }
    expect(summarizeWorkout(first, [old], isBw, 0).records).toEqual([])
  })

  it('poids du corps : records de reps et de lest', () => {
    const w: LoggedWorkout = { startedAt: 5_000, exercises: [{ exerciseId: 'dips', name: 'Dips', sets: [set(0, 8), set(2.5, 5)] }] }
    const kinds = summarizeWorkout(w, [old], isBw, 0).records.map((r) => [r.kind, r.value, r.previous])
    expect(kinds).toEqual([
      ['reps', 8, 6],
      ['lest', 2.5, 0],
    ])
  })

  it('ignore les exercices hors programme pour les records', () => {
    const w: LoggedWorkout = { startedAt: 5_000, exercises: [{ exerciseId: null, name: 'Inconnu', sets: [set(10, 10)] }] }
    const s = summarizeWorkout(w, [old], isBw, 0)
    expect(s.setsDone).toBe(1)
    expect(s.records).toEqual([])
  })
})
