import { Dexie, type EntityTable } from 'dexie'
import type {
  BodyweightRecord,
  DailyStepsRecord,
  DiaryEntryRecord,
  DraftWorkoutRecord,
  ExerciseRecord,
  ExerciseSettingsRecord,
  FoodRecord,
  ProgramDayRecord,
  SettingRecord,
  WorkoutRecord,
} from './types'

export class PonosDB extends Dexie {
  programDays!: EntityTable<ProgramDayRecord, 'day'>
  exercises!: EntityTable<ExerciseRecord, 'id'>
  exerciseSettings!: EntityTable<ExerciseSettingsRecord, 'exerciseId'>
  workouts!: EntityTable<WorkoutRecord, 'id'>
  draftWorkout!: EntityTable<DraftWorkoutRecord, 'key'>
  foods!: EntityTable<FoodRecord, 'id'>
  diaryEntries!: EntityTable<DiaryEntryRecord, 'id'>
  bodyweight!: EntityTable<BodyweightRecord, 'date'>
  dailySteps!: EntityTable<DailyStepsRecord, 'date'>
  settings!: EntityTable<SettingRecord, 'key'>

  constructor(name = 'ponos') {
    super(name)

    // ⚠️ Ne jamais modifier une version publiée : ajouter `this.version(n + 1)`
    // avec une `.upgrade()` si les données existantes doivent être transformées.
    this.version(1).stores({
      programDays: 'day',
      exercises: 'id, day',
      exerciseSettings: 'exerciseId',
      workouts: 'id, date, day, startedAt, sourceId',
      draftWorkout: 'key',
      foods: 'id, source, nameNorm, favorite, lastUsedAt, ciqualCode',
      diaryEntries: 'id, date, [date+meal], foodId, sourceId',
      bodyweight: 'date',
      settings: 'key',
    })

    // v2 : pas saisis chaque jour (nouvelle table, aucune donnée existante à transformer)
    this.version(2).stores({
      dailySteps: 'date',
    })
  }
}
