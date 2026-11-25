// Types et accès au programme d'entraînement (data/program.json).

export type MuscleGroup = 'Pectoraux' | 'Dos' | 'Épaules' | 'Bras' | 'Jambes' | 'Tronc'
export type MuscleRole = 'principal' | 'secondaire'
export type MuscleDepth = 'superficiel' | 'profond'
export type MusclePosition = 'étiré' | 'raccourci' | 'mi-course'

export interface MuscleWork {
  group: MuscleGroup
  muscle: string
  portion: string
  role: MuscleRole
  depth: MuscleDepth
  position: MusclePosition
}

export interface ProgramExercise {
  id: string
  name: string
  target: string
  sets: number
  repsMin: number
  repsMax: number
  /** ex. "/jambe" : les répétitions se comptent par côté */
  perSide: string | null
  restSec: number
  incrementKg: number
  bodyweight: boolean
  muscles: MuscleWork[]
}

export interface ProgramDay {
  day: number
  name: string
  focus: string
  exercises: ProgramExercise[]
}

export interface Program {
  days: ProgramDay[]
}

/** Prescription lisible, ex. « 4 × 5–8 » ou « 3 × 12 /côté ». */
export function formatPrescription(ex: Pick<ProgramExercise, 'sets' | 'repsMin' | 'repsMax' | 'perSide'>): string {
  const reps = ex.repsMin === ex.repsMax ? `${ex.repsMin}` : `${ex.repsMin}–${ex.repsMax}`
  return `${ex.sets} × ${reps}${ex.perSide ? ` ${ex.perSide}` : ''}`
}

/** Liste des incohérences du programme (vide si tout va bien). */
export function validateProgram(p: Program): string[] {
  const errors: string[] = []
  const ids = new Set<string>()
  const groups: MuscleGroup[] = ['Pectoraux', 'Dos', 'Épaules', 'Bras', 'Jambes', 'Tronc']
  p.days.forEach((d, i) => {
    if (d.day !== i + 1) errors.push(`Jour ${d.name} : numéro ${d.day} au lieu de ${i + 1}`)
    for (const ex of d.exercises) {
      if (ids.has(ex.id)) errors.push(`Identifiant en double : ${ex.id}`)
      ids.add(ex.id)
      if (ex.sets < 1) errors.push(`${ex.id} : nombre de séries invalide`)
      if (ex.repsMin < 1 || ex.repsMin > ex.repsMax) errors.push(`${ex.id} : fourchette de répétitions invalide`)
      if (ex.restSec <= 0) errors.push(`${ex.id} : temps de repos invalide`)
      if (ex.incrementKg < 0) errors.push(`${ex.id} : incrément invalide`)
      if (ex.muscles.length === 0) errors.push(`${ex.id} : aucun muscle`)
      if (!ex.muscles.some((m) => m.role === 'principal')) errors.push(`${ex.id} : aucun muscle principal`)
      for (const m of ex.muscles) {
        if (!groups.includes(m.group)) errors.push(`${ex.id} : groupe inconnu ${m.group}`)
        if (!['principal', 'secondaire'].includes(m.role)) errors.push(`${ex.id} : rôle inconnu ${m.role}`)
        if (!['superficiel', 'profond'].includes(m.depth)) errors.push(`${ex.id} : profondeur inconnue ${m.depth}`)
        if (!['étiré', 'raccourci', 'mi-course'].includes(m.position)) errors.push(`${ex.id} : position inconnue ${m.position}`)
      }
    }
  })
  return errors
}
