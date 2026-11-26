// Dépense énergétique liée à l'activité : pas et séances de musculation.
// Valeurs NETTES (au-delà du repos), pour s'ajouter à la base sédentaire sans double compte.

/** Base de la journée hors pas et séances : métabolisme de base × 1,2 (vie sédentaire). */
export const SEDENTARY_FACTOR = 1.2

/** Intensité moyenne d'une séance de musculation, en MET (1 MET = dépense au repos). */
export const WORKOUT_MET = 5

/** Au-delà, on suppose une séance oubliée (non terminée) : la durée comptée est plafonnée. */
export const MAX_WORKOUT_MS = 3 * 3_600_000

/** Coût net de la marche : ~0,5 kcal par kg de poids et par km. */
export const WALK_KCAL_PER_KG_KM = 0.5

/** Longueur d'un pas ≈ 0,415 × taille. */
export const STRIDE_RATIO = 0.415

/** kcal nettes d'une séance : (MET − 1) × poids × heures (durée plafonnée à 3 h). */
export function workoutKcal(durationMs: number, weightKg: number): number {
  const hours = Math.min(Math.max(0, durationMs), MAX_WORKOUT_MS) / 3_600_000
  return Math.round((WORKOUT_MET - 1) * weightKg * hours)
}

/** Distance parcourue en km pour un nombre de pas. */
export function stepsKm(steps: number, heightCm: number): number {
  return (Math.max(0, steps) * STRIDE_RATIO * heightCm) / 100_000
}

/** kcal nettes des pas : distance × 0,5 × poids. */
export function stepsKcal(steps: number, weightKg: number, heightCm: number): number {
  return Math.round(stepsKm(steps, heightCm) * WALK_KCAL_PER_KG_KM * weightKg)
}

/** Nombre de pas saisi : entier entre 0 et 100 000. */
export function isValidSteps(n: number | null): n is number {
  return n !== null && Number.isInteger(n) && n >= 0 && n <= 100_000
}
