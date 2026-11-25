// Séance en cours : opérations pures sur le brouillon (chaque fonction renvoie une copie).
import { prefillSet, type SetPerf } from './progression'
import type { LoggedExercise } from './workout'

export interface DraftSet {
  /** null = pas encore saisi */
  weightKg: number | null
  reps: number | null
  done: boolean
}

export interface DraftExercise {
  exerciseId: string | null
  name: string
  sets: DraftSet[]
}

export interface DraftSource {
  id: string
  name: string
  sets: number
  bodyweight: boolean
}

const complete = (sets: DraftSet[]): SetPerf[] =>
  sets.filter((s): s is DraftSet & SetPerf => s.weightKg !== null && s.reps !== null).map(({ weightKg, reps }) => ({ weightKg, reps }))

function prefilled(index: number, last: SetPerf[] | undefined, current: DraftSet[], bodyweight: boolean): DraftSet {
  const p = prefillSet(index, last, complete(current))
  if (p) return { ...p, done: false }
  return { weightKg: bodyweight ? 0 : null, reps: null, done: false }
}

/** Exercices du jour avec le nombre de séries prévu, pré-remplis avec la dernière performance. */
export function createDraftExercises(exercises: DraftSource[], lastPerf: (exerciseId: string) => SetPerf[] | undefined): DraftExercise[] {
  return exercises.map((ex) => {
    const last = lastPerf(ex.id)
    const sets: DraftSet[] = []
    for (let i = 0; i < ex.sets; i++) sets.push(prefilled(i, last, sets, ex.bodyweight))
    return { exerciseId: ex.id, name: ex.name, sets }
  })
}

export function updateSet(ex: DraftExercise, index: number, patch: Partial<Pick<DraftSet, 'weightKg' | 'reps'>>): DraftExercise {
  return { ...ex, sets: ex.sets.map((s, i) => (i === index ? { ...s, ...patch } : s)) }
}

/** Une série peut être validée si les reps sont saisies (> 0) et la charge aussi (sauf poids du corps). */
export function canValidate(set: DraftSet, bodyweight: boolean): boolean {
  return set.reps !== null && set.reps > 0 && (bodyweight || set.weightKg !== null)
}

/**
 * Valide ou dévalide une série. À la validation, une série suivante encore vide
 * reçoit les valeurs de celle-ci. Renvoie l'exercice inchangé si la série n'est pas valide.
 */
export function toggleSetDone(ex: DraftExercise, index: number, bodyweight: boolean): DraftExercise {
  const set = ex.sets[index]
  if (!set) return ex
  if (set.done) return { ...ex, sets: ex.sets.map((s, i) => (i === index ? { ...s, done: false } : s)) }
  if (!canValidate(set, bodyweight)) return ex
  const weightKg = set.weightKg ?? 0
  return {
    ...ex,
    sets: ex.sets.map((s, i) => {
      if (i === index) return { ...s, weightKg, done: true }
      const next = i === index + 1 && !s.done
      return next && s.reps === null && (s.weightKg === null || (bodyweight && s.weightKg === 0)) ? { weightKg, reps: set.reps, done: false } : s
    }),
  }
}

export function addSet(ex: DraftExercise, last: SetPerf[] | undefined, bodyweight: boolean): DraftExercise {
  return { ...ex, sets: [...ex.sets, prefilled(ex.sets.length, last, ex.sets, bodyweight)] }
}

export function removeLastSet(ex: DraftExercise): DraftExercise {
  return { ...ex, sets: ex.sets.slice(0, -1) }
}

/** Applique une charge à toutes les séries non validées (suggestion de progression). */
export function applyLoad(ex: DraftExercise, weightKg: number): DraftExercise {
  return { ...ex, sets: ex.sets.map((s) => (s.done ? s : { ...s, weightKg })) }
}

export function countDone(exercises: DraftExercise[]): number {
  return exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0)
}

/** Brouillon → exercices enregistrés : seules les séries validées sont gardées. */
export function toLoggedExercises(exercises: DraftExercise[]): LoggedExercise[] {
  return exercises
    .map((e) => ({
      exerciseId: e.exerciseId,
      name: e.name,
      sets: e.sets.filter((s) => s.done && s.reps !== null).map((s) => ({ weightKg: s.weightKg ?? 0, reps: s.reps!, done: true })),
    }))
    .filter((e) => e.sets.length > 0)
}

/**
 * Valide/dévalide une série avec les valeurs affichées (la dernière frappe n'est peut-être
 * pas encore en base). `validated` = la série vient de passer à « validée » (démarre le repos).
 */
export function toggleSetWithValues(
  ex: DraftExercise,
  index: number,
  values: Pick<DraftSet, 'weightKg' | 'reps'>,
  bodyweight: boolean,
): { ex: DraftExercise; validated: boolean } {
  const cur = ex.sets[index]
  if (!cur) return { ex, validated: false }
  const next = toggleSetDone(cur.done ? ex : updateSet(ex, index, values), index, bodyweight)
  return { ex: next, validated: !cur.done && next.sets[index]?.done === true }
}
