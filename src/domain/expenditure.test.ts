import { describe, expect, it } from 'vitest'
import { isValidSteps, stepsKcal, stepsKm, workoutKcal } from './expenditure'

describe('séance', () => {
  it('(MET − 1) × poids × heures', () => {
    expect(workoutKcal(3_600_000, 69)).toBe(276)
    expect(workoutKcal(58 * 60_000, 69)).toBe(267)
    expect(workoutKcal(0, 69)).toBe(0)
  })
  it('plafonne une séance oubliée à 3 h', () => {
    expect(workoutKcal(10 * 3_600_000, 69)).toBe(828)
  })
})

describe('pas', () => {
  it('distance à partir de la taille', () => {
    expect(stepsKm(10_000, 176)).toBeCloseTo(7.304, 3)
  })
  it('kcal nettes : distance × 0,5 × poids', () => {
    expect(stepsKcal(10_000, 69, 176)).toBe(252)
    expect(stepsKcal(0, 69, 176)).toBe(0)
    expect(stepsKcal(-5, 69, 176)).toBe(0)
  })
  it('saisie valide', () => {
    expect(isValidSteps(8500)).toBe(true)
    expect(isValidSteps(null)).toBe(false)
    expect(isValidSteps(1.5)).toBe(false)
    expect(isValidSteps(200_000)).toBe(false)
  })
})
