import { describe, expect, it } from 'vitest'
import { adjustTimer, clampRestSec, isFinished, pauseTimer, progress, remainingMs, resumeTimer, startTimer } from './timer'

const T0 = 1_000_000

describe('chrono de repos', () => {
  it('calcule le temps restant depuis l’heure de fin', () => {
    const t = startTimer(90, T0, 'bench')
    expect(t).toMatchObject({ status: 'running', endsAt: T0 + 90_000, exerciseId: 'bench' })
    expect(remainingMs(t, T0 + 30_000)).toBe(60_000)
    expect(isFinished(t, T0 + 89_999)).toBe(false)
  })

  it('reste juste après un long passage en arrière-plan', () => {
    const t = startTimer(90, T0)
    expect(remainingMs(t, T0 + 10 * 60_000)).toBe(0)
    expect(isFinished(t, T0 + 10 * 60_000)).toBe(true)
  })

  it('met en pause et reprend sans perdre de temps', () => {
    const paused = pauseTimer(startTimer(90, T0), T0 + 30_000)
    expect(remainingMs(paused, T0 + 500_000)).toBe(60_000)
    expect(isFinished(paused, T0 + 500_000)).toBe(false)
    const resumed = resumeTimer(paused, T0 + 500_000)
    expect(remainingMs(resumed, T0 + 510_000)).toBe(50_000)
  })

  it('pause et reprise sont idempotentes', () => {
    const t = startTimer(60, T0)
    expect(resumeTimer(t, T0 + 5)).toBe(t)
    const p = pauseTimer(t, T0)
    expect(pauseTimer(p, T0 + 99)).toBe(p)
  })

  it('+15 s / −15 s, sans descendre sous zéro', () => {
    const t = startTimer(60, T0)
    const plus = adjustTimer(t, 15_000, T0 + 10_000)
    expect(remainingMs(plus, T0 + 10_000)).toBe(65_000)
    expect(plus.durationMs).toBe(75_000)
    const minus = adjustTimer(t, -15_000, T0 + 50_000)
    expect(remainingMs(minus, T0 + 50_000)).toBe(0)
    expect(isFinished(minus, T0 + 50_000)).toBe(true)
  })

  it('ajuste aussi un chrono en pause', () => {
    const p = adjustTimer(pauseTimer(startTimer(60, T0), T0 + 20_000), 15_000, T0 + 99_000)
    expect(p.status).toBe('paused')
    expect(remainingMs(p, T0 + 200_000)).toBe(55_000)
  })

  it('progression de 0 à 1', () => {
    const t = startTimer(100, T0)
    expect(progress(t, T0)).toBe(0)
    expect(progress(t, T0 + 25_000)).toBeCloseTo(0.25)
    expect(progress(t, T0 + 500_000)).toBe(1)
    expect(progress(startTimer(0, T0), T0)).toBe(1)
  })
})

describe('clampRestSec', () => {
  it('borne entre 15 s et 10 min', () => {
    expect(clampRestSec(0)).toBe(15)
    expect(clampRestSec(90.4)).toBe(90)
    expect(clampRestSec(9999)).toBe(600)
    expect(clampRestSec(Number.NaN)).toBe(15)
  })
})

import { finishedRecently, parseRestInput } from './timer'

describe('parseRestInput', () => {
  it('accepte secondes et minutes:secondes', () => {
    expect(parseRestInput('150')).toBe(150)
    expect(parseRestInput('2:30')).toBe(150)
    expect(parseRestInput("1'05")).toBe(65)
    expect(parseRestInput(' 90 ')).toBe(90)
  })
  it('refuse le reste', () => {
    expect(parseRestInput('')).toBeNull()
    expect(parseRestInput('2:75')).toBeNull()
    expect(parseRestInput('abc')).toBeNull()
    expect(parseRestInput('1,5')).toBeNull()
  })
})

describe('finishedRecently', () => {
  it('vrai juste après la fin, faux longtemps après, en cours ou en pause', () => {
    const t = startTimer(60, 0)
    expect(finishedRecently(t, 59_000)).toBe(false)
    expect(finishedRecently(t, 61_000)).toBe(true)
    expect(finishedRecently(t, 60_000 + 5 * 60_000)).toBe(false)
    expect(finishedRecently(pauseTimer(t, 10_000), 99_000)).toBe(false)
  })
})
