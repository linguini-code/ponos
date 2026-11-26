import { normalizeText } from '../domain/nutrition'
import { BACKUP_FORMAT, INTERNAL_SETTINGS, type PonosBackup, type PrototypeExport } from './backupFormat'
import { createCustomFood } from './foods'
import { convertPrototype, type ConvertedPrototype } from './prototype'
import type { PonosDB } from './schema'
import { getSetting, setSetting } from './settings'

const LAST_BACKUP_KEY = 'lastBackupAt'

// ---------- Sauvegarde ----------

export async function exportBackup(db: PonosDB, now: number): Promise<PonosBackup> {
  return db.transaction('r', [db.workouts, db.draftWorkout, db.exerciseSettings, db.foods, db.diaryEntries, db.bodyweight, db.dailySteps, db.settings], async () => {
    const [workouts, draft, exerciseSettings, customFoods, used, diaryEntries, bodyweight, dailySteps, settings] = await Promise.all([
      db.workouts.toArray(),
      db.draftWorkout.get('current'),
      db.exerciseSettings.toArray(),
      db.foods.where('source').equals('custom').toArray(),
      db.foods.filter((f) => f.source === 'ciqual' && (f.favorite === 1 || f.lastUsedAt > 0)).toArray(),
      db.diaryEntries.toArray(),
      db.bodyweight.toArray(),
      db.dailySteps.toArray(),
      db.settings.toArray(),
    ])
    return {
      app: 'ponos',
      format: BACKUP_FORMAT,
      exportedAt: now,
      data: {
        workouts,
        draftWorkout: draft ?? null,
        exerciseSettings,
        customFoods,
        ciqualUsage: used.map(({ id, favorite, lastUsedAt }) => ({ id, favorite, lastUsedAt })),
        diaryEntries,
        bodyweight,
        dailySteps,
        settings: settings.filter((s) => !INTERNAL_SETTINGS.has(s.key)),
      },
    }
  })
}

export async function markBackupDone(db: PonosDB, at: number): Promise<void> {
  await setSetting(db, LAST_BACKUP_KEY, at)
}

export async function lastBackupAt(db: PonosDB): Promise<number | undefined> {
  return getSetting<number>(db, LAST_BACKUP_KEY)
}

export async function hasUserData(db: PonosDB): Promise<boolean> {
  const counts = await Promise.all([
    db.workouts.count(),
    db.diaryEntries.count(),
    db.bodyweight.count(),
    db.dailySteps.count(),
    db.foods.where('source').equals('custom').count(),
  ])
  return counts.some((n) => n > 0)
}

export interface BackupSummary {
  workouts: number
  diaryEntries: number
  customFoods: number
  bodyweight: number
  hasProfile: boolean
}

export function summarizeBackup(b: PonosBackup): BackupSummary {
  return {
    workouts: b.data.workouts.length,
    diaryEntries: b.data.diaryEntries.length,
    customFoods: b.data.customFoods.length,
    bodyweight: b.data.bodyweight.length,
    hasProfile: b.data.settings.some((s) => s.key === 'profile'),
  }
}

/**
 * Remplace toutes les données personnelles par celles de la sauvegarde.
 * Le programme et la table CIQUAL (embarqués) ne sont pas touchés, seulement les favoris/usages.
 */
export async function restoreBackup(db: PonosDB, b: PonosBackup): Promise<void> {
  await db.transaction('rw', [db.workouts, db.draftWorkout, db.exerciseSettings, db.foods, db.diaryEntries, db.bodyweight, db.dailySteps, db.settings], async () => {
    await Promise.all([
      db.workouts.clear(),
      db.draftWorkout.clear(),
      db.exerciseSettings.clear(),
      db.diaryEntries.clear(),
      db.bodyweight.clear(),
      db.dailySteps.clear(),
    ])
    await db.foods.where('source').equals('custom').delete()
    await db.foods.filter((f) => f.favorite === 1 || f.lastUsedAt > 0).modify({ favorite: 0, lastUsedAt: 0 })
    const internal = (await db.settings.toArray()).filter((s) => INTERNAL_SETTINGS.has(s.key))
    await db.settings.clear()

    await db.workouts.bulkPut(b.data.workouts)
    if (b.data.draftWorkout) await db.draftWorkout.put({ ...b.data.draftWorkout, key: 'current' })
    await db.exerciseSettings.bulkPut(b.data.exerciseSettings)
    await db.foods.bulkPut(b.data.customFoods)
    for (const u of b.data.ciqualUsage) await db.foods.update(u.id, { favorite: u.favorite, lastUsedAt: u.lastUsedAt })
    await db.diaryEntries.bulkPut(b.data.diaryEntries)
    await db.bodyweight.bulkPut(b.data.bodyweight)
    await db.dailySteps.bulkPut(b.data.dailySteps ?? [])
    await db.settings.bulkPut([...b.data.settings.filter((s) => !INTERNAL_SETTINGS.has(s.key)), ...internal])
    await db.settings.put({ key: LAST_BACKUP_KEY, value: b.exportedAt })
  })
}

// ---------- Import du prototype ----------

export interface PrototypePlan {
  converted: ConvertedPrototype
  newWorkouts: ConvertedPrototype['workouts']
  newEntries: ConvertedPrototype['entries']
  newCustomFoods: ConvertedPrototype['customFoods']
  /** déjà importés (réimport du même fichier) ou aliments perso de même nom */
  duplicates: { workouts: number; entries: number; customFoods: number }
  hasProfile: boolean
}

/** Prépare l'import (rien n'est écrit) : sert à l'aperçu avant confirmation. */
export async function planPrototypeImport(db: PonosDB, proto: PrototypeExport): Promise<PrototypePlan> {
  const exercises = await db.exercises.toArray()
  const converted = convertPrototype(proto, new Map(exercises.map((e) => [normalizeText(e.name), e.id])))
  const [wIds, eIds, customNames, profile] = await Promise.all([
    db.workouts.where('sourceId').anyOf(converted.workouts.map((w) => w.sourceId!)).primaryKeys(),
    db.diaryEntries.where('sourceId').anyOf(converted.entries.map((e) => e.sourceId!)).toArray(),
    db.foods.where('source').equals('custom').toArray(),
    getSetting(db, 'profile'),
  ])
  const haveW = new Set((await db.workouts.bulkGet(wIds)).map((w) => w?.sourceId))
  const haveE = new Set(eIds.map((e) => e.sourceId))
  const haveF = new Set(customNames.map((f) => f.nameNorm))
  const newWorkouts = converted.workouts.filter((w) => !haveW.has(w.sourceId))
  const newEntries = converted.entries.filter((e) => !haveE.has(e.sourceId))
  const seen = new Set<string>()
  const newCustomFoods = converted.customFoods.filter((f) => {
    const n = normalizeText(f.name)
    if (haveF.has(n) || seen.has(n)) return false
    seen.add(n)
    return true
  })
  return {
    converted,
    newWorkouts,
    newEntries,
    newCustomFoods,
    duplicates: {
      workouts: converted.workouts.length - newWorkouts.length,
      entries: converted.entries.length - newEntries.length,
      customFoods: converted.customFoods.length - newCustomFoods.length,
    },
    hasProfile: profile !== undefined,
  }
}

/** Écrit l'import préparé. Le profil existant n'est remplacé que si demandé. */
export async function applyPrototypeImport(db: PonosDB, plan: PrototypePlan, opts: { replaceProfile: boolean }): Promise<void> {
  const c = plan.converted
  await db.transaction('rw', [db.workouts, db.diaryEntries, db.foods, db.bodyweight, db.settings], async () => {
    await db.workouts.bulkPut(plan.newWorkouts)
    await db.diaryEntries.bulkPut(plan.newEntries)
    for (const f of plan.newCustomFoods) await createCustomFood(db, f)
    // pesées : on ne remplace pas une pesée déjà notée dans Ponos
    const have = new Set(await db.bodyweight.where('date').anyOf(c.weights.map((w) => w.date)).primaryKeys())
    await db.bodyweight.bulkPut(c.weights.filter((w) => !have.has(w.date)))
    if (c.profile && (!plan.hasProfile || opts.replaceProfile)) await setSetting(db, 'profile', c.profile)
    if (c.pantry.length > 0 && (await getSetting(db, 'pantry')) === undefined) await setSetting(db, 'pantry', c.pantry)
  })
}
