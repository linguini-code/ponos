// Progression : cycle des jours, pré-remplissage des séries, suggestion de charge, 1RM.

export const CYCLE_LENGTH = 6

export interface SetPerf {
  weightKg: number
  reps: number
}

export interface Prescription {
  sets: number
  repsMin: number
  repsMax: number
  incrementKg: number
}

/** Jour suivant du cycle : après J6 → J1 ; J1 s'il n'y a encore aucune séance. */
export function nextCycleDay(lastDay: number | undefined, cycleLength = CYCLE_LENGTH): number {
  if (!lastDay || lastDay < 1 || lastDay > cycleLength) return 1
  return (lastDay % cycleLength) + 1
}

/**
 * Valeurs proposées pour la série n° `index` (0 = première) :
 * 1. la même série de la dernière fois ;
 * 2. sinon la série précédente de la séance en cours ;
 * 3. sinon la dernière série de la dernière fois ;
 * 4. sinon rien.
 */
export function prefillSet(index: number, last: SetPerf[] | undefined, current: SetPerf[]): SetPerf | undefined {
  const fromLast = last?.[index]
  if (fromLast) return { ...fromLast }
  const previous = current[index - 1]
  if (previous) return { ...previous }
  const lastOfLast = last?.at(-1)
  return lastOfLast ? { ...lastOfLast } : undefined
}

export interface LoadSuggestion {
  weightKg: number
  /** charge de travail de la dernière fois */
  fromKg: number
  reason: string
}

/**
 * Si toutes les séries de la dernière fois ont atteint le haut de la fourchette (et qu'il y en
 * avait au moins autant que prévu), propose la charge de travail + l'incrément de l'exercice.
 * Pas de suggestion si l'incrément vaut 0.
 */
export function suggestLoad(last: SetPerf[] | undefined, p: Prescription): LoadSuggestion | undefined {
  if (!last || last.length === 0 || p.incrementKg <= 0) return undefined
  if (last.length < p.sets) return undefined
  if (!last.every((s) => s.reps >= p.repsMax)) return undefined
  const fromKg = Math.max(...last.map((s) => s.weightKg))
  return {
    weightKg: roundKg(fromKg + p.incrementKg),
    fromKg,
    reason: `${last.length} séries à ${p.repsMax} reps ou plus la dernière fois`,
  }
}

/** 1RM estimé (Epley) : charge × (1 + reps / 30). Une seule répétition = la charge. */
export function epley1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0
  if (reps === 1) return weightKg
  return weightKg * (1 + reps / 30)
}

/** Meilleur 1RM estimé parmi des séries. */
export function best1RM(sets: SetPerf[]): number {
  return sets.reduce((best, s) => Math.max(best, epley1RM(s.weightKg, s.reps)), 0)
}

/** Arrondi au dixième de kg (évite 52.50000001). */
export function roundKg(kg: number): number {
  return Math.round(kg * 10) / 10
}
