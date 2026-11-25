// Nutrition : valeurs d'une portion, totaux, objectifs (Mifflin-St Jeor).

export interface Nutrients {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0 }

const round1 = (x: number) => Math.round(x * 10) / 10

/** Valeurs pour `grams` g d'un aliment dont les valeurs sont données pour 100 g (arrondies au dixième). */
export function nutrientsFor(per100: Nutrients, grams: number): Nutrients {
  const f = Math.max(0, grams) / 100
  return {
    kcal: round1(per100.kcal * f),
    protein: round1(per100.protein * f),
    carbs: round1(per100.carbs * f),
    fat: round1(per100.fat * f),
  }
}

/** Grammes correspondant à un nombre de portions (ex. 1,5 portion de 30 g = 45 g). */
export function gramsFromPortions(portions: number, portionG: number): number {
  return round1(Math.max(0, portions) * Math.max(0, portionG))
}

export function sumNutrients(items: Nutrients[]): Nutrients {
  const t = items.reduce(
    (acc, n) => ({ kcal: acc.kcal + n.kcal, protein: acc.protein + n.protein, carbs: acc.carbs + n.carbs, fat: acc.fat + n.fat }),
    ZERO,
  )
  return { kcal: round1(t.kcal), protein: round1(t.protein), carbs: round1(t.carbs), fat: round1(t.fat) }
}

/** Ce qu'il reste par rapport à l'objectif (négatif si dépassé). */
export function remaining(target: Nutrients, consumed: Nutrients): Nutrients {
  return {
    kcal: round1(target.kcal - consumed.kcal),
    protein: round1(target.protein - consumed.protein),
    carbs: round1(target.carbs - consumed.carbs),
    fat: round1(target.fat - consumed.fat),
  }
}

// ---------- Objectifs ----------

export type Sex = 'h' | 'f'
export type Goal = 'seche' | 'maintien' | 'prise'

export const ACTIVITY_LEVELS = [
  { factor: 1.2, label: 'Sédentaire' },
  { factor: 1.375, label: 'Légèrement actif (1–3 séances/sem.)' },
  { factor: 1.55, label: 'Actif (3–5 séances/sem.)' },
  { factor: 1.725, label: 'Très actif (6–7 séances/sem.)' },
  { factor: 1.9, label: 'Extrêmement actif (travail physique + sport)' },
] as const

/** Ajustement des calories selon le but, en part de la dépense. */
export const GOAL_ADJUSTMENT: Record<Goal, { ratio: number; label: string }> = {
  seche: { ratio: -0.2, label: 'Sèche (−20 %)' },
  maintien: { ratio: 0, label: 'Maintien' },
  prise: { ratio: 0.1, label: 'Prise de masse (+10 %)' },
}

/** Part des calories apportée par les lipides. */
export const FAT_SHARE = 0.25

export interface Profile {
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  /** facteur d'activité (1,2 à 1,9) */
  activity: number
  goal: Goal
  /** protéines en g par kg de poids du corps */
  proteinPerKg: number
  /** objectif calorique imposé à la main (remplace le calcul) */
  kcalOverride?: number
}

export interface TargetBreakdown {
  bmr: number
  tdee: number
  goalKcal: number
  overridden: boolean
  target: Nutrients
  /** étapes du calcul, pour l'affichage (« les chiffres sont toujours explicables ») */
  explanation: string[]
}

/** Métabolisme de base, formule de Mifflin-St Jeor (kcal/jour). */
export function mifflinStJeor(p: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg'>): number {
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'h' ? 5 : -161)
}

const round10 = (x: number) => Math.round(x / 10) * 10

/**
 * Objectif du jour : MB (Mifflin-St Jeor) × activité, ajusté selon le but, arrondi à 10 kcal.
 * Protéines = g/kg × poids ; lipides = 25 % des calories ; glucides = le reste.
 */
export function computeTargets(p: Profile): TargetBreakdown {
  const bmr = Math.round(mifflinStJeor(p))
  const tdee = Math.round(bmr * p.activity)
  const goal = GOAL_ADJUSTMENT[p.goal]
  const computed = round10(tdee * (1 + goal.ratio))
  const overridden = !!p.kcalOverride && p.kcalOverride > 0
  const kcal = overridden ? Math.round(p.kcalOverride!) : computed

  const protein = Math.round(p.proteinPerKg * p.weightKg)
  const fat = Math.round((kcal * FAT_SHARE) / 9)
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))

  const sexTerm = p.sex === 'h' ? '+ 5' : '− 161'
  const explanation = [
    `Métabolisme de base (Mifflin-St Jeor) : 10 × ${p.weightKg} + 6,25 × ${p.heightCm} − 5 × ${p.age} ${sexTerm} = ${bmr} kcal`,
    `Dépense estimée : ${bmr} × ${String(p.activity).replace('.', ',')} = ${tdee} kcal`,
    overridden
      ? `Objectif imposé à la main : ${kcal} kcal (calcul : ${computed} kcal)`
      : `${goal.label} : ${tdee} × ${String(1 + goal.ratio).replace('.', ',')} ≈ ${kcal} kcal`,
    `Protéines : ${String(p.proteinPerKg).replace('.', ',')} g/kg × ${p.weightKg} kg = ${protein} g`,
    `Lipides : ${FAT_SHARE * 100} % des calories = ${fat} g`,
    `Glucides : le reste = ${carbs} g`,
  ]

  return { bmr, tdee, goalKcal: computed, overridden, target: { kcal, protein, carbs, fat }, explanation }
}

// ---------- Recherche ----------

/** Minuscules, sans accents ni ligatures, espaces normalisés : « Œufs brouillés » → « oeufs brouilles ». */
export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9%.,]+/g, ' ')
    .trim()
}

// ---------- Journal ----------

/**
 * Nouvelles valeurs d'une entrée dont on change le poids, par proportion des valeurs figées
 * de l'entrée (indépendant d'une modification ultérieure de l'aliment).
 */
export function scaleNutrients(n: Nutrients, fromGrams: number, toGrams: number): Nutrients {
  if (fromGrams <= 0) return { ...ZERO }
  const f = Math.max(0, toGrams) / fromGrams
  return { kcal: round1(n.kcal * f), protein: round1(n.protein * f), carbs: round1(n.carbs * f), fat: round1(n.fat * f) }
}

export const MEALS = [
  { id: 'pdj', label: 'Petit-déjeuner' },
  { id: 'dej', label: 'Déjeuner' },
  { id: 'col', label: 'Collation' },
  { id: 'din', label: 'Dîner' },
] as const

export type MealKey = (typeof MEALS)[number]['id']

/** Totaux par repas et pour la journée. */
export function dayTotals<T extends Nutrients & { meal: MealKey }>(entries: T[]): { byMeal: Record<MealKey, Nutrients>; total: Nutrients } {
  const byMeal = Object.fromEntries(MEALS.map((m) => [m.id, sumNutrients(entries.filter((e) => e.meal === m.id))])) as Record<MealKey, Nutrients>
  return { byMeal, total: sumNutrients(entries) }
}

/** Part d'un objectif atteinte (0 à 1, plafonnée à 1 pour les barres ; `over` si dépassé). */
export function ratio(value: number, target: number): { ratio: number; over: boolean } {
  if (target <= 0) return { ratio: 0, over: false }
  return { ratio: Math.min(1, Math.max(0, value / target)), over: value > target }
}
