import { describe, expect, it } from 'vitest'
import { best1RM, epley1RM, nextCycleDay, prefillSet, suggestLoad } from './progression'

describe('nextCycleDay', () => {
  it('commence par J1 sans historique', () => {
    expect(nextCycleDay(undefined)).toBe(1)
  })
  it('passe au jour suivant et reboucle après J6', () => {
    expect(nextCycleDay(1)).toBe(2)
    expect(nextCycleDay(5)).toBe(6)
    expect(nextCycleDay(6)).toBe(1)
  })
  it('ignore un numéro invalide', () => {
    expect(nextCycleDay(9)).toBe(1)
  })
})

describe('prefillSet', () => {
  const last = [
    { weightKg: 50, reps: 8 },
    { weightKg: 50, reps: 7 },
  ]
  it('reprend la même série de la dernière fois', () => {
    expect(prefillSet(1, last, [{ weightKg: 52.5, reps: 8 }])).toEqual({ weightKg: 50, reps: 7 })
  })
  it('sinon la série précédente de la séance', () => {
    expect(prefillSet(2, last, [{ weightKg: 50, reps: 8 }, { weightKg: 55, reps: 6 }])).toEqual({ weightKg: 55, reps: 6 })
    expect(prefillSet(1, undefined, [{ weightKg: 40, reps: 10 }])).toEqual({ weightKg: 40, reps: 10 })
  })
  it('sinon la dernière série de la dernière fois', () => {
    expect(prefillSet(3, last, [])).toEqual({ weightKg: 50, reps: 7 })
  })
  it('rien sans historique ni série précédente', () => {
    expect(prefillSet(0, undefined, [])).toBeUndefined()
  })
  it('renvoie une copie', () => {
    const r = prefillSet(0, last, [])!
    r.reps = 99
    expect(last[0]!.reps).toBe(8)
  })
})

describe('suggestLoad', () => {
  const p = { sets: 3, repsMin: 8, repsMax: 10, incrementKg: 2.5 }
  it('propose + incrément si toutes les séries ont atteint le haut de la fourchette', () => {
    const s = suggestLoad(
      [
        { weightKg: 40, reps: 10 },
        { weightKg: 40, reps: 11 },
        { weightKg: 40, reps: 10 },
      ],
      p,
    )
    expect(s?.weightKg).toBe(42.5)
    expect(s?.fromKg).toBe(40)
  })
  it("rien si une série n'a pas atteint le haut", () => {
    expect(
      suggestLoad(
        [
          { weightKg: 40, reps: 10 },
          { weightKg: 40, reps: 9 },
          { weightKg: 40, reps: 10 },
        ],
        p,
      ),
    ).toBeUndefined()
  })
  it('rien si la séance a été écourtée', () => {
    expect(suggestLoad([{ weightKg: 40, reps: 10 }, { weightKg: 40, reps: 10 }], p)).toBeUndefined()
  })
  it('rien si l’incrément vaut 0 (relevés de jambes, ab wheel)', () => {
    expect(suggestLoad([{ weightKg: 0, reps: 15 }, { weightKg: 0, reps: 15 }, { weightKg: 0, reps: 15 }], { ...p, repsMax: 15, incrementKg: 0 })).toBeUndefined()
  })
  it('poids du corps sans lest : propose le premier lest', () => {
    expect(suggestLoad([{ weightKg: 0, reps: 12 }, { weightKg: 0, reps: 12 }, { weightKg: 0, reps: 13 }], { ...p, repsMax: 12 })?.weightKg).toBe(2.5)
  })
  it('part de la charge la plus lourde et arrondit au dixième', () => {
    expect(suggestLoad([{ weightKg: 20.1, reps: 12 }, { weightKg: 20.2, reps: 12 }, { weightKg: 20.2, reps: 12 }], { ...p, repsMax: 12, incrementKg: 0.1 })?.weightKg).toBe(20.3)
  })
})

describe('epley1RM', () => {
  it('applique Epley', () => {
    expect(epley1RM(100, 10)).toBeCloseTo(133.33, 2)
    expect(epley1RM(60, 5)).toBeCloseTo(70, 5)
  })
  it('une répétition = la charge ; rien sans charge', () => {
    expect(epley1RM(120, 1)).toBe(120)
    expect(epley1RM(0, 12)).toBe(0)
  })
  it('meilleur 1RM d’une liste', () => {
    expect(best1RM([{ weightKg: 40, reps: 8 }, { weightKg: 50, reps: 6 }])).toBeCloseTo(60, 5)
    expect(best1RM([])).toBe(0)
  })
})
