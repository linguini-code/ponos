import { describe, expect, it } from 'vitest'
import { formatNumber, formatThousands, parseDecimal, parseInteger } from './numbers'

describe('parseDecimal', () => {
  it('accepte virgule et point', () => {
    expect(parseDecimal('52,5')).toBe(52.5)
    expect(parseDecimal(' 52.5 ')).toBe(52.5)
    expect(parseDecimal('40')).toBe(40)
    expect(parseDecimal(',5')).toBe(0.5)
    expect(parseDecimal('52,')).toBe(52)
  })
  it('refuse le vide et les saisies invalides', () => {
    expect(parseDecimal('')).toBeNull()
    expect(parseDecimal(',')).toBeNull()
    expect(parseDecimal('abc')).toBeNull()
    expect(parseDecimal('-5')).toBeNull()
    expect(parseDecimal('5,5,5')).toBeNull()
  })
})

describe('parseInteger', () => {
  it('entiers positifs seulement', () => {
    expect(parseInteger('8')).toBe(8)
    expect(parseInteger('')).toBeNull()
    expect(parseInteger('8,5')).toBeNull()
  })
})

describe('formatage', () => {
  it('virgule décimale', () => {
    expect(formatNumber(52.5)).toBe('52,5')
    expect(formatNumber(50)).toBe('50')
    expect(formatNumber(63.333)).toBe('63,3')
  })
  it('séparateur de milliers', () => {
    expect(formatThousands(12345)).toBe('12 345')
    expect(formatThousands(980)).toBe('980')
  })
})
