// Recherche d'aliments : sans accents, mots dans n'importe quel ordre, préfixes acceptés,
// favoris et aliments récents d'abord.
import { normalizeText } from './nutrition'

export interface SearchableFood {
  id: string
  nameNorm: string
  favorite: 0 | 1
  lastUsedAt: number
  source: 'ciqual' | 'custom'
}

/** Mots de la requête, au singulier approximatif (« oeufs » → « oeuf », « noix » reste « noix »). */
export function queryTokens(query: string): string[] {
  return normalizeText(query)
    .split(' ')
    .filter(Boolean)
    .map((t) => (t.length > 3 && t.endsWith('s') ? t.slice(0, -1) : t))
}

const words = (nameNorm: string) => nameNorm.split(/[\s,()]+/).filter(Boolean)

/**
 * Score d'un aliment pour la requête (null s'il ne correspond pas) :
 * chaque mot de la requête doit commencer un mot du nom.
 */
export function scoreFood(food: SearchableFood, tokens: string[], now: number, typed: string[] = tokens): number | null {
  const w = words(food.nameNorm)
  let score = 0
  for (const [i, t] of tokens.entries()) {
    const pos = w.findIndex((x) => x.startsWith(t))
    if (pos < 0) return null
    if (pos === i) score += 2 // mots dans l'ordre, au début du nom
    if (w[pos] === t) score += 1 // mot entier
    if (w[pos] === typed[i]) score += 1.5 // tel que tapé (« pates » → Pâtes plutôt que Pâté)
  }
  if (food.favorite) score += 6
  if (food.lastUsedAt > 0) {
    const days = (now - food.lastUsedAt) / 86_400_000
    score += days < 7 ? 5 : days < 30 ? 3 : 1
  }
  if (food.source === 'custom') score += 1
  return score - w.length * 0.15 // à score égal, les noms courts (« Riz blanc, cuit ») d'abord
}

export function searchFoods<T extends SearchableFood>(foods: T[], query: string, now: number, limit = 50): T[] {
  const tokens = queryTokens(query)
  if (tokens.length === 0) return recentAndFavorites(foods, limit)
  const typed = normalizeText(query).split(' ').filter(Boolean)
  const scored: { f: T; s: number }[] = []
  for (const f of foods) {
    const s = scoreFood(f, tokens, now, typed)
    if (s !== null) scored.push({ f, s })
  }
  return scored
    .sort((a, b) => b.s - a.s || a.f.nameNorm.length - b.f.nameNorm.length)
    .slice(0, limit)
    .map((x) => x.f)
}

/** Sans requête : favoris, puis aliments récents (du plus récent au plus ancien). */
export function recentAndFavorites<T extends SearchableFood>(foods: T[], limit = 50): T[] {
  return foods
    .filter((f) => f.favorite || f.lastUsedAt > 0)
    .sort((a, b) => b.favorite - a.favorite || b.lastUsedAt - a.lastUsedAt)
    .slice(0, limit)
}
