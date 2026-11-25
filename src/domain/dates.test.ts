import { describe, expect, it } from 'vitest'
import { addDays, formatClock, formatDuration, localIsoDate } from './dates'

describe('localIsoDate', () => {
  it('utilise la date locale, même tard le soir', () => {
    expect(localIsoDate(new Date(2026, 10, 13, 23, 45))).toBe('2026-11-13')
    expect(localIsoDate(new Date(2026, 0, 5, 0, 5).getTime())).toBe('2026-01-05')
  })
})

describe('addDays', () => {
  it('change de mois et d’année', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
  })
  it('traverse le changement d’heure', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29')
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
  })
})

describe('formatDuration', () => {
  it('formate secondes, minutes et heures', () => {
    expect(formatDuration(35_000)).toBe('35 s')
    expect(formatDuration(42 * 60_000)).toBe('42 min')
    expect(formatDuration(65 * 60_000)).toBe('1 h 05')
  })
})

describe('formatClock', () => {
  it('arrondit à la seconde supérieure', () => {
    expect(formatClock(90_000)).toBe('1:30')
    expect(formatClock(89_001)).toBe('1:30')
    expect(formatClock(400)).toBe('0:01')
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(-5)).toBe('0:00')
  })
})
