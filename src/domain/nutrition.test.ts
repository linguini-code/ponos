import { describe, expect, it } from 'vitest'
import { computeTargets, gramsFromPortions, mifflinStJeor, normalizeText, nutrientsFor, remaining, sumNutrients, type Profile } from './nutrition'

const riz = { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 } // pour 100 g

describe('nutrientsFor', () => {
  it('calcule pour un poids donné', () => {
    expect(nutrientsFor(riz, 250)).toEqual({ kcal: 325, protein: 6.8, carbs: 70, fat: 0.8 })
  })
  it('0 g ou poids négatif = rien', () => {
    expect(nutrientsFor(riz, 0)).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 })
    expect(nutrientsFor(riz, -50).kcal).toBe(0)
  })
})

describe('gramsFromPortions', () => {
  it('convertit les portions en grammes', () => {
    expect(gramsFromPortions(1.5, 30)).toBe(45)
    expect(gramsFromPortions(2, 0)).toBe(0)
  })
})

describe('totaux', () => {
  it('additionne sans erreur d’arrondi visible', () => {
    const t = sumNutrients([
      { kcal: 0.1, protein: 0.1, carbs: 0.2, fat: 0 },
      { kcal: 0.2, protein: 0.2, carbs: 0.1, fat: 0 },
    ])
    expect(t).toEqual({ kcal: 0.3, protein: 0.3, carbs: 0.3, fat: 0 })
    expect(sumNutrients([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 })
  })
  it('reste négatif quand l’objectif est dépassé', () => {
    expect(remaining({ kcal: 2000, protein: 140, carbs: 200, fat: 60 }, { kcal: 2100, protein: 100, carbs: 250, fat: 50 })).toEqual({
      kcal: -100,
      protein: 40,
      carbs: -50,
      fat: 10,
    })
  })
})

describe('objectifs', () => {
  // profil du prototype : homme, 27 ans, 176 cm, 69 kg, sèche, 2 g/kg
  const nox: Profile = { sex: 'h', age: 27, heightCm: 176, weightKg: 69, goal: 'seche', proteinPerKg: 2 }
  const day = { steps: 10_000, workoutDurationsMs: [58 * 60_000] }

  it('Mifflin-St Jeor homme / femme', () => {
    expect(mifflinStJeor(nox)).toBe(1660)
    expect(mifflinStJeor({ ...nox, sex: 'f' })).toBe(1494)
  })

  it('jour sans activité saisie : base sédentaire seule', () => {
    const r = computeTargets(nox)
    expect(r).toMatchObject({ bmr: 1660, base: 1992, stepsKcal: 0, workoutKcal: 0, stepsEntered: false, tdee: 1992 })
    expect(r.target.kcal).toBe(1590)
    expect(r.explanation).toContain('Pas : non saisis (0 kcal)')
  })

  it('jour avec pas et séance : tout s’additionne', () => {
    const r = computeTargets(nox, day)
    expect(r).toMatchObject({ base: 1992, stepsKcal: 252, workoutKcal: 267, stepsEntered: true, tdee: 2511 })
    expect(r.target).toEqual({ kcal: 2010, protein: 138, fat: 56, carbs: 239 })
    const { protein, carbs, fat } = r.target
    expect(Math.abs(protein * 4 + carbs * 4 + fat * 9 - r.target.kcal)).toBeLessThanOrEqual(10)
    expect(r.explanation.find((l) => l.startsWith('Dépense du jour'))).toBe('Dépense du jour : 1992 + 252 + 267 = 2511 kcal')
  })

  it('0 pas saisis compte comme saisi', () => {
    expect(computeTargets(nox, { steps: 0, workoutDurationsMs: [] }).stepsEntered).toBe(true)
  })

  it('maintien et prise de masse', () => {
    expect(computeTargets({ ...nox, goal: 'maintien' }, day).target.kcal).toBe(2510)
    expect(computeTargets({ ...nox, goal: 'prise' }, day).target.kcal).toBe(2760)
  })

  it('respecte un objectif imposé à la main', () => {
    const r = computeTargets({ ...nox, kcalOverride: 2200 }, day)
    expect(r.overridden).toBe(true)
    expect(r.goalKcal).toBe(2010)
    expect(r.target.kcal).toBe(2200)
  })

  it('jamais de glucides négatifs', () => {
    expect(computeTargets({ ...nox, kcalOverride: 600, proteinPerKg: 3 }).target.carbs).toBe(0)
  })
})

describe('normalizeText', () => {
  it('retire accents et ligatures', () => {
    expect(normalizeText('Œufs brouillés')).toBe('oeufs brouilles')
    expect(normalizeText("  Crème fraîche  d'Isigny ")).toBe('creme fraiche d isigny')
    expect(normalizeText('Fromage blanc 3 %')).toBe('fromage blanc 3 %')
  })
})

import { dayTotals, ratio, scaleNutrients } from './nutrition'

describe('journal', () => {
  it('ajuste une entrée au nouveau poids par proportion', () => {
    expect(scaleNutrients({ kcal: 325, protein: 6.8, carbs: 70, fat: 0.8 }, 250, 125)).toEqual({ kcal: 162.5, protein: 3.4, carbs: 35, fat: 0.4 })
    expect(scaleNutrients({ kcal: 100, protein: 1, carbs: 1, fat: 1 }, 0, 50).kcal).toBe(0)
  })

  it('totalise par repas et sur la journée', () => {
    const e = (meal: 'pdj' | 'dej' | 'col' | 'din', kcal: number) => ({ meal, kcal, protein: 1, carbs: 2, fat: 3 })
    const t = dayTotals([e('pdj', 300), e('dej', 600), e('dej', 150.5)])
    expect(t.byMeal.dej).toEqual({ kcal: 750.5, protein: 2, carbs: 4, fat: 6 })
    expect(t.byMeal.col.kcal).toBe(0)
    expect(t.total.kcal).toBe(1050.5)
  })

  it('ratio plafonné et dépassement', () => {
    expect(ratio(50, 200)).toEqual({ ratio: 0.25, over: false })
    expect(ratio(250, 200)).toEqual({ ratio: 1, over: true })
    expect(ratio(10, 0)).toEqual({ ratio: 0, over: false })
  })
})
