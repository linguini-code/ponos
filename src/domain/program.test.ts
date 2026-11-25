import { describe, expect, it } from 'vitest'
import rawProgram from '../../data/program.json'
import { formatPrescription, validateProgram, type Program } from './program'

const program = rawProgram as unknown as Program

describe('data/program.json', () => {
  it('est cohérent', () => {
    expect(validateProgram(program)).toEqual([])
  })

  it('contient 6 jours et 38 exercices', () => {
    expect(program.days).toHaveLength(6)
    expect(program.days.flatMap((d) => d.exercises)).toHaveLength(38)
  })
})

describe('validateProgram', () => {
  it('signale les identifiants en double et les fourchettes inversées', () => {
    const ex = program.days[0]!.exercises[0]!
    const bad: Program = {
      days: [{ ...program.days[0]!, exercises: [ex, { ...ex, repsMin: 10, repsMax: 5 }] }],
    }
    const errors = validateProgram(bad)
    expect(errors.some((e) => e.includes('double'))).toBe(true)
    expect(errors.some((e) => e.includes('fourchette'))).toBe(true)
  })
})

describe('formatPrescription', () => {
  it('affiche une fourchette', () => {
    expect(formatPrescription({ sets: 4, repsMin: 5, repsMax: 8, perSide: null })).toBe('4 × 5–8')
  })
  it('affiche une valeur unique et le côté', () => {
    expect(formatPrescription({ sets: 3, repsMin: 12, repsMax: 12, perSide: '/côté' })).toBe('3 × 12 /côté')
  })
})
