// Format des fichiers de sauvegarde et reconnaissance des fichiers importés (fonctions pures).
import type {
  BodyweightRecord,
  DailyStepsRecord,
  DiaryEntryRecord,
  DraftWorkoutRecord,
  ExerciseSettingsRecord,
  FoodRecord,
  SettingRecord,
  WorkoutRecord,
} from './types'

export const BACKUP_FORMAT = 1

/** Réglages internes, recalculés par l'app : jamais exportés ni restaurés. */
export const INTERNAL_SETTINGS = new Set(['programHash', 'ciqualVersion'])

export interface PonosBackup {
  app: 'ponos'
  format: number
  exportedAt: number
  data: {
    workouts: WorkoutRecord[]
    draftWorkout: DraftWorkoutRecord | null
    exerciseSettings: ExerciseSettingsRecord[]
    customFoods: FoodRecord[]
    /** favoris et dates d'utilisation des aliments CIQUAL (la table elle-même est embarquée) */
    ciqualUsage: Pick<FoodRecord, 'id' | 'favorite' | 'lastUsedAt'>[]
    diaryEntries: DiaryEntryRecord[]
    bodyweight: BodyweightRecord[]
    /** absent des sauvegardes faites avant l'ajout des pas */
    dailySteps?: DailyStepsRecord[]
    settings: SettingRecord[]
  }
}

/** Export du prototype (bouton « Copier mes données (JSON) »). */
export interface PrototypeExport {
  settings?: {
    profile?: Record<string, unknown>
    pantry?: unknown[]
    custom?: Record<string, unknown>[]
    weights?: { d?: unknown; kg?: unknown }[]
  }
  days?: Record<string, { date?: string; meals?: Record<string, Record<string, unknown>[]> }>
  workouts?: Record<string, unknown>[]
}

export type ParsedFile = { kind: 'ponos'; backup: PonosBackup } | { kind: 'prototype'; data: PrototypeExport } | { kind: 'error'; message: string }

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

/** Reconnaît une sauvegarde Ponos ou un export du prototype. */
export function parseImportFile(text: string): ParsedFile {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { kind: 'error', message: "Ce fichier n'est pas du JSON valide." }
  }
  if (!isObj(json)) return { kind: 'error', message: 'Fichier non reconnu.' }

  if (json.app === 'ponos') {
    if (typeof json.format !== 'number' || json.format > BACKUP_FORMAT)
      return { kind: 'error', message: "Sauvegarde faite avec une version plus récente de Ponos : mets l'app à jour d'abord." }
    const d = json.data
    const arrays = ['workouts', 'exerciseSettings', 'customFoods', 'ciqualUsage', 'diaryEntries', 'bodyweight', 'settings']
    if (!isObj(d) || arrays.some((k) => !Array.isArray(d[k]))) return { kind: 'error', message: 'Sauvegarde Ponos incomplète ou abîmée.' }
    return { kind: 'ponos', backup: json as unknown as PonosBackup }
  }

  if (Array.isArray(json.workouts) || isObj(json.days)) {
    return { kind: 'prototype', data: json as PrototypeExport }
  }
  return { kind: 'error', message: "Fichier non reconnu : ni une sauvegarde Ponos, ni un export de l'ancienne app." }
}

/** Une sauvegarde est due si la dernière date de plus de 7 jours (ou n'a jamais été faite) et qu'il y a des données. */
export function isBackupDue(lastBackupAt: number | undefined, now: number, hasData: boolean): boolean {
  if (!hasData) return false
  return !lastBackupAt || now - lastBackupAt >= 7 * 86_400_000
}

/** Nom du fichier : ponos-sauvegarde-2026-11-25.json */
export function backupFileName(isoDate: string): string {
  return `ponos-sauvegarde-${isoDate}.json`
}
