// Contrôles de saisie (profil, aliments perso). Messages en français, prêts à afficher.
import type { Nutrients, Profile } from './nutrition'

export type Errors<K extends string> = Partial<Record<K, string>>

const between = (v: number | null | undefined, min: number, max: number) => v !== null && v !== undefined && Number.isFinite(v) && v >= min && v <= max

export function validateProfile(p: Partial<Profile>): Errors<keyof Profile> {
  const e: Errors<keyof Profile> = {}
  if (p.sex !== 'h' && p.sex !== 'f') e.sex = 'Choisis le sexe.'
  if (!between(p.age, 14, 100)) e.age = 'Âge entre 14 et 100 ans.'
  if (!between(p.heightCm, 120, 230)) e.heightCm = 'Taille entre 120 et 230 cm.'
  if (!between(p.weightKg, 35, 250)) e.weightKg = 'Poids entre 35 et 250 kg.'
  if (!between(p.activity, 1.2, 1.9)) e.activity = "Choisis un niveau d'activité."
  if (p.goal !== 'seche' && p.goal !== 'maintien' && p.goal !== 'prise') e.goal = 'Choisis un objectif.'
  if (!between(p.proteinPerKg, 0.8, 3.5)) e.proteinPerKg = 'Entre 0,8 et 3,5 g/kg.'
  if (p.kcalOverride !== undefined && p.kcalOverride !== 0 && !between(p.kcalOverride, 1000, 6000)) e.kcalOverride = 'Entre 1 000 et 6 000 kcal, ou vide.'
  return e
}

export interface CustomFoodInput extends Nutrients {
  name: string
  portionG?: number
  portionLabel?: string
}

export function validateCustomFood(f: Partial<CustomFoodInput>): Errors<keyof CustomFoodInput> {
  const e: Errors<keyof CustomFoodInput> = {}
  if (!f.name || f.name.trim().length < 2) e.name = 'Donne un nom (2 caractères minimum).'
  if (!between(f.kcal, 0, 900)) e.kcal = 'Entre 0 et 900 kcal pour 100 g.'
  if (!between(f.protein, 0, 100)) e.protein = 'Entre 0 et 100 g.'
  if (!between(f.carbs, 0, 100)) e.carbs = 'Entre 0 et 100 g.'
  if (!between(f.fat, 0, 100)) e.fat = 'Entre 0 et 100 g.'
  if (!e.protein && !e.carbs && !e.fat && f.protein! + f.carbs! + f.fat! > 100) e.fat = 'Protéines + glucides + lipides dépassent 100 g.'
  if (f.portionG !== undefined && !between(f.portionG, 1, 2000)) e.portionG = 'Portion entre 1 et 2 000 g, ou vide.'
  return e
}

/**
 * Les kcal saisies sont-elles cohérentes avec les macros (4/4/9) ? Renvoie un avertissement sinon.
 * Tolérance large : fibres, alcool et arrondis des étiquettes créent des écarts normaux.
 */
export function kcalConsistencyWarning(n: Nutrients): string | undefined {
  const computed = 4 * n.protein + 4 * n.carbs + 9 * n.fat
  const gap = Math.abs(computed - n.kcal)
  if (gap <= Math.max(25, n.kcal * 0.15)) return undefined
  return `Les macros donnent environ ${Math.round(computed)} kcal pour 100 g (4 × P + 4 × G + 9 × L), contre ${Math.round(n.kcal)} saisies. Vérifie l'étiquette.`
}

export const hasErrors = (e: object) => Object.keys(e).length > 0
