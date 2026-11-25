import { describe, expect, it } from 'vitest'
import { hasErrors, kcalConsistencyWarning, validateCustomFood, validateProfile } from './validation'

const nox = { sex: 'h' as const, age: 27, heightCm: 176, weightKg: 69, activity: 1.55, goal: 'seche' as const, proteinPerKg: 2 }

describe('validateProfile', () => {
  it('accepte un profil complet', () => {
    expect(validateProfile(nox)).toEqual({})
    expect(validateProfile({ ...nox, kcalOverride: 2200 })).toEqual({})
    expect(validateProfile({ ...nox, kcalOverride: 0 })).toEqual({})
  })
  it('signale chaque champ invalide', () => {
    const e = validateProfile({ age: 5, heightCm: 300, weightKg: Number.NaN, proteinPerKg: 5, kcalOverride: 300 })
    expect(Object.keys(e).sort()).toEqual(['activity', 'age', 'goal', 'heightCm', 'kcalOverride', 'proteinPerKg', 'sex', 'weightKg'])
  })
})

describe('validateCustomFood', () => {
  const skyr = { name: 'Skyr nature', kcal: 63, protein: 11, carbs: 4, fat: 0.2, portionG: 150, portionLabel: 'pot' }
  it('accepte un aliment valide, portion facultative', () => {
    expect(hasErrors(validateCustomFood(skyr))).toBe(false)
    expect(hasErrors(validateCustomFood({ ...skyr, portionG: undefined }))).toBe(false)
  })
  it('refuse nom vide, valeurs hors bornes, macros > 100 g', () => {
    expect(validateCustomFood({ ...skyr, name: ' ' }).name).toBeDefined()
    expect(validateCustomFood({ ...skyr, kcal: 1200 }).kcal).toBeDefined()
    expect(validateCustomFood({ ...skyr, protein: 60, carbs: 30, fat: 20 }).fat).toMatch(/100 g/)
    expect(validateCustomFood({ ...skyr, portionG: 0 }).portionG).toBeDefined()
  })
})

describe('kcalConsistencyWarning', () => {
  it('silencieux si cohérent, avertit sinon', () => {
    expect(kcalConsistencyWarning({ kcal: 63, protein: 11, carbs: 4, fat: 0.2 })).toBeUndefined()
    expect(kcalConsistencyWarning({ kcal: 630, protein: 11, carbs: 4, fat: 0.2 })).toMatch(/environ 62 kcal/)
  })
})
