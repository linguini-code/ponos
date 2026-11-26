// Forme des enregistrements stockés dans IndexedDB.
// Les valeurs nutritionnelles des aliments sont pour 100 g ; une entrée de journal
// fige les valeurs calculées au moment de l'ajout.

import type { DraftExercise } from '../domain/draft'
import type { MuscleWork } from '../domain/program'
import type { RestTimer } from '../domain/timer'

export type MealId = 'pdj' | 'dej' | 'col' | 'din'

/** Date locale au format AAAA-MM-JJ. */
export type IsoDate = string

export interface ProgramDayRecord {
  day: number
  name: string
  focus: string
}

export interface ExerciseRecord {
  id: string
  day: number
  /** rang dans le jour */
  order: number
  name: string
  target: string
  sets: number
  repsMin: number
  repsMax: number
  perSide: string | null
  /** valeur par défaut du programme (le réglage de l'utilisateur est dans exerciseSettings) */
  restSec: number
  incrementKg: number
  bodyweight: boolean
  muscles: MuscleWork[]
}

export interface ExerciseSettingsRecord {
  exerciseId: string
  restSec: number
}

export interface SetRecord {
  /** charge en kg (charge additionnelle pour le poids du corps, 0 si aucune) */
  weightKg: number
  reps: number
  done: boolean
}

export interface WorkoutExercise {
  /** null si l'exercice n'existe pas (plus) dans le programme */
  exerciseId: string | null
  name: string
  sets: SetRecord[]
}

export interface WorkoutRecord {
  id: string
  date: IsoDate
  day: number
  startedAt: number
  endedAt: number
  exercises: WorkoutExercise[]
  /** identifiant dans le prototype, pour éviter les doublons à l'import */
  sourceId?: string
}

/** Séance en cours, sauvegardée à chaque modification (une seule à la fois). */
export interface DraftWorkoutRecord {
  key: 'current'
  id: string
  date: IsoDate
  day: number
  startedAt: number
  exercises: DraftExercise[]
  /** chrono de repos en cours (sauvegardé avec la séance : survit à la fermeture de l'app) */
  restTimer?: RestTimer | null
}

/** Options de séance (table settings, clé `workoutOptions`). */
export interface WorkoutOptions {
  /** démarrer le repos automatiquement à la validation d'une série */
  autoStartRest: boolean
  /** garder l'écran allumé pendant la séance (Screen Wake Lock) */
  keepAwake: boolean
  /** son en fin de repos */
  sound: boolean
}

export const DEFAULT_WORKOUT_OPTIONS: WorkoutOptions = { autoStartRest: true, keepAwake: true, sound: true }

export type FoodSource = 'ciqual' | 'custom'

export interface FoodRecord {
  id: string
  source: FoodSource
  name: string
  /** nom en minuscules sans accents, pour la recherche */
  nameNorm: string
  kcal: number
  protein: number
  carbs: number
  fat: number
  /** poids d'une portion en g */
  portionG?: number
  portionLabel?: string
  ciqualCode?: string
  /** groupe CIQUAL (ex. « 04 » viandes, œufs, poissons) */
  ciqualGroup?: string
  /** kcal estimées à partir des macros (absentes de la table officielle) */
  kcalEstimated?: boolean
  /** 1 = favori (booléen indexable) */
  favorite: 0 | 1
  lastUsedAt: number
}

export interface DiaryEntryRecord {
  id: string
  date: IsoDate
  meal: MealId
  foodId: string | null
  name: string
  grams: number
  kcal: number
  protein: number
  carbs: number
  fat: number
  createdAt: number
  sourceId?: string
}

/** Pas d'une journée, saisis à la main. */
export interface DailyStepsRecord {
  date: IsoDate
  steps: number
}

export interface BodyweightRecord {
  date: IsoDate
  kg: number
}

export interface SettingRecord {
  key: string
  value: unknown
}
