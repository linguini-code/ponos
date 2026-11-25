// Conversion de l'export du prototype vers les enregistrements Ponos (fonction pure).
import { normalizeText, type Goal, type Profile } from '../domain/nutrition'
import type { CustomFoodInput } from '../domain/validation'
import type { PrototypeExport } from './backupFormat'
import type { BodyweightRecord, DiaryEntryRecord, MealId, WorkoutRecord } from './types'

export interface ConvertedPrototype {
  workouts: WorkoutRecord[]
  entries: DiaryEntryRecord[]
  customFoods: CustomFoodInput[]
  profile: Profile | undefined
  weights: BodyweightRecord[]
  pantry: string[]
  /** noms d'exercices absents du programme (gardés tels quels, sans lien) */
  unknownExercises: string[]
  /** éléments ignorés car illisibles */
  skipped: number
}

const MEALS: MealId[] = ['pdj', 'dej', 'col', 'din']
const DATE = /^\d{4}-\d{2}-\d{2}$/

const num = (x: unknown): number | null => {
  const n = typeof x === 'string' ? Number(x.replace(',', '.')) : typeof x === 'number' ? x : Number.NaN
  return Number.isFinite(n) ? n : null
}
const str = (x: unknown): string => (typeof x === 'string' ? x.trim() : '')

function noonOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d, 12).getTime()
}

function convertGoal(g: unknown): Goal {
  const s = normalizeText(String(g ?? ''))
  if (s.startsWith('sech') || s.startsWith('cut')) return 'seche'
  if (s.startsWith('prise') || s.startsWith('masse') || s.startsWith('bulk')) return 'prise'
  return 'maintien'
}

function convertProfile(p: Record<string, unknown> | undefined): Profile | undefined {
  if (!p) return undefined
  const age = num(p.age)
  const heightCm = num(p.height)
  const weightKg = num(p.weight)
  const activity = num(p.act)
  if (age === null || heightCm === null || weightKg === null || activity === null) return undefined
  const override = num(p.kcalOverride)
  return {
    sex: p.sex === 'f' ? 'f' : 'h',
    age: Math.round(age),
    heightCm,
    weightKg,
    activity,
    goal: convertGoal(p.goal),
    proteinPerKg: num(p.pkg) ?? 2,
    ...(override && override > 0 ? { kcalOverride: Math.round(override) } : {}),
  }
}

/**
 * @param exerciseIdByName nom normalisé d'exercice → identifiant du programme
 */
export function convertPrototype(proto: PrototypeExport, exerciseIdByName: Map<string, string>): ConvertedPrototype {
  let skipped = 0
  const unknown = new Set<string>()

  const workouts: WorkoutRecord[] = []
  for (const w of proto.workouts ?? []) {
    const id = str(w.id)
    const date = str(w.date)
    const startedAt = num(w.start)
    const day = num(w.day)
    if (!id || !DATE.test(date) || startedAt === null || day === null || !Array.isArray(w.ex)) {
      skipped++
      continue
    }
    const exercises = (w.ex as Record<string, unknown>[])
      .map((e) => {
        const name = str(e.n)
        const exerciseId = exerciseIdByName.get(normalizeText(name)) ?? null
        if (!exerciseId && name) unknown.add(name)
        const sets = (Array.isArray(e.sets) ? (e.sets as Record<string, unknown>[]) : [])
          .map((s) => ({ weightKg: num(s.w) ?? 0, reps: num(s.r) ?? 0, done: true }))
          .filter((s) => s.reps > 0 && s.weightKg >= 0)
        return { exerciseId, name, sets }
      })
      .filter((e) => e.name && e.sets.length > 0)
    const endedAt = num(w.end)
    workouts.push({
      id: `proto-${id}`,
      sourceId: id,
      date,
      day: Math.min(6, Math.max(1, Math.round(day))),
      startedAt,
      endedAt: endedAt !== null && endedAt >= startedAt ? endedAt : startedAt,
      exercises,
    })
  }

  const entries: DiaryEntryRecord[] = []
  for (const [key, dayData] of Object.entries(proto.days ?? {})) {
    const date = str(dayData?.date) || key
    if (!DATE.test(date) || !dayData?.meals) {
      skipped++
      continue
    }
    let i = 0
    for (const meal of MEALS) {
      for (const [pos, x] of (dayData.meals[meal] ?? []).entries()) {
        const name = str(x.n)
        const grams = num(x.g)
        const kcal = num(x.k)
        if (!name || grams === null || grams <= 0 || kcal === null) {
          skipped++
          continue
        }
        const sourceId = str(x.id) || `${date}-${meal}-${pos}`
        entries.push({
          id: `proto-${sourceId}`,
          sourceId,
          date,
          meal,
          foodId: null,
          name,
          grams,
          kcal,
          protein: num(x.p) ?? 0,
          carbs: num(x.c) ?? 0,
          fat: num(x.f) ?? 0,
          createdAt: noonOf(date) + i++,
        })
      }
    }
  }

  const customFoods: CustomFoodInput[] = []
  for (const c of proto.settings?.custom ?? []) {
    const name = str(c.n)
    const kcal = num(c.k)
    if (!name || kcal === null) {
      skipped++
      continue
    }
    const portionG = num(c.u)
    customFoods.push({
      name,
      kcal,
      protein: num(c.p) ?? 0,
      carbs: num(c.c) ?? 0,
      fat: num(c.f) ?? 0,
      ...(portionG && portionG > 0 ? { portionG, portionLabel: str(c.ul) || 'portion' } : {}),
    })
  }

  const weights: BodyweightRecord[] = []
  for (const w of proto.settings?.weights ?? []) {
    const date = str(w.d)
    const kg = num(w.kg)
    if (DATE.test(date) && kg !== null && kg > 0) weights.push({ date, kg })
    else skipped++
  }

  return {
    workouts,
    entries,
    customFoods,
    profile: convertProfile(proto.settings?.profile),
    weights,
    pantry: (proto.settings?.pantry ?? []).map(str).filter(Boolean),
    unknownExercises: [...unknown],
    skipped,
  }
}
