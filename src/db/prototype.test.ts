import { describe, expect, it } from 'vitest'
import rawProgram from '../../data/program.json'
import { normalizeText } from '../domain/nutrition'
import type { Program } from '../domain/program'
import { backupFileName, isBackupDue, parseImportFile, type PrototypeExport } from './backupFormat'
import { convertPrototype } from './prototype'

const program = rawProgram as unknown as Program
const byName = new Map(program.days.flatMap((d) => d.exercises.map((e) => [normalizeText(e.name), e.id] as [string, string])))

// Extrait au format exact du prototype (données fictives)
const proto: PrototypeExport = {
  settings: {
    profile: { sex: 'h', age: '27', height: '176', weight: '69', act: 1.55, goal: 'seche', pkg: 2, kcalOverride: '' },
    pantry: ['œufs', 'riz', ''],
    custom: [
      { n: 'Pesto', k: 467, p: 6.7, c: 6.7, f: 46.7, u: 30, ul: 'portion' },
      { n: 'Sans kcal', p: 1 },
    ],
    weights: [{ d: '2026-11-13', kg: 69 }, { d: 'hier', kg: 70 }],
  },
  days: {
    '2026-11-13': {
      date: '2026-11-13',
      meals: {
        pdj: [{ id: 'a1', n: 'Flocons d’avoine', g: 60, k: 222, p: 8, c: 36, f: 4 }],
        dej: [
          { id: 'a2', n: 'Riz blanc cuit', g: 250, k: 325, p: 6.8, c: 70, f: 0.8 },
          { id: 'a3', n: 'Vide', g: 0, k: 0 },
        ],
        col: [],
        din: [{ n: 'Sans id', g: 100, k: 50, p: 1, c: 2, f: 3 }],
      },
    },
  },
  workouts: [
    {
      id: 'w1',
      date: '2026-11-13',
      day: 1,
      start: 1794546133804,
      end: 1794547600109,
      ex: [
        { n: 'Barbell Bench Press', sets: [{ w: 40, r: 8 }, { w: 50, r: 6 }, { w: 50, r: 0 }] },
        { n: 'Chest Dips (lean forward)', sets: [{ w: 0, r: 6 }] },
        { n: 'Curl inventé', sets: [{ w: 10, r: 12 }] },
        { n: 'Rope Pushdown', sets: [] },
      ],
    },
  ],
}

describe('parseImportFile', () => {
  it('reconnaît le prototype, une sauvegarde Ponos, et refuse le reste', () => {
    expect(parseImportFile(JSON.stringify(proto)).kind).toBe('prototype')
    const backup = { app: 'ponos', format: 1, exportedAt: 1, data: { workouts: [], draftWorkout: null, exerciseSettings: [], customFoods: [], ciqualUsage: [], diaryEntries: [], bodyweight: [], settings: [] } }
    expect(parseImportFile(JSON.stringify(backup)).kind).toBe('ponos')
    expect(parseImportFile(JSON.stringify({ ...backup, format: 99 }))).toMatchObject({ kind: 'error', message: expect.stringMatching(/plus récente/) })
    expect(parseImportFile(JSON.stringify({ ...backup, data: {} })).kind).toBe('error')
    expect(parseImportFile('pas du json').kind).toBe('error')
    expect(parseImportFile('{"foo":1}').kind).toBe('error')
  })
})

describe('convertPrototype', () => {
  const r = convertPrototype(proto, byName)

  it('séances : exercices reliés au programme, séries vides retirées', () => {
    expect(r.workouts).toHaveLength(1)
    const w = r.workouts[0]!
    expect(w).toMatchObject({ id: 'proto-w1', sourceId: 'w1', date: '2026-11-13', day: 1, startedAt: 1794546133804, endedAt: 1794547600109 })
    expect(w.exercises.map((e) => [e.exerciseId, e.sets.length])).toEqual([
      ['barbell-bench-press', 2],
      ['chest-dips-lean-forward', 1],
      [null, 1],
    ])
    expect(r.unknownExercises).toEqual(['Curl inventé'])
  })

  it('journal : valeurs totales gardées telles quelles, entrées vides ignorées', () => {
    expect(r.entries.map((e) => [e.meal, e.name, e.grams, e.kcal, e.sourceId])).toEqual([
      ['pdj', 'Flocons d’avoine', 60, 222, 'a1'],
      ['dej', 'Riz blanc cuit', 250, 325, 'a2'],
      ['din', 'Sans id', 100, 50, '2026-11-13-din-0'],
    ])
    expect(r.entries[0]!.createdAt).toBeLessThan(r.entries[1]!.createdAt)
  })

  it('aliments perso, profil, pesées, placard', () => {
    expect(r.customFoods).toEqual([{ name: 'Pesto', kcal: 467, protein: 6.7, carbs: 6.7, fat: 46.7, portionG: 30, portionLabel: 'portion' }])
    expect(r.profile).toEqual({ sex: 'h', age: 27, heightCm: 176, weightKg: 69, activity: 1.55, goal: 'seche', proteinPerKg: 2 })
    expect(r.weights).toEqual([{ date: '2026-11-13', kg: 69 }])
    expect(r.pantry).toEqual(['œufs', 'riz'])
    expect(r.skipped).toBe(3) // entrée à 0 g, aliment sans kcal, pesée sans date
  })

  it('objectifs : prise de masse et kcal imposées', () => {
    const p = convertPrototype({ settings: { profile: { ...proto.settings!.profile, goal: 'masse', kcalOverride: '2500' } } }, byName).profile
    expect(p).toMatchObject({ goal: 'prise', kcalOverride: 2500 })
  })
})

describe('rappel de sauvegarde', () => {
  const DAY = 86_400_000
  it('dû après 7 jours ou jamais fait, seulement s’il y a des données', () => {
    expect(isBackupDue(undefined, 10 * DAY, true)).toBe(true)
    expect(isBackupDue(undefined, 10 * DAY, false)).toBe(false)
    expect(isBackupDue(4 * DAY, 10 * DAY, true)).toBe(false)
    expect(isBackupDue(3 * DAY, 10 * DAY, true)).toBe(true)
  })
  it('nom de fichier daté', () => {
    expect(backupFileName('2026-11-25')).toBe('ponos-sauvegarde-2026-11-25.json')
  })
})
