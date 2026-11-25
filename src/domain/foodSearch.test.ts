import { describe, expect, it } from 'vitest'
import { queryTokens, recentAndFavorites, searchFoods, type SearchableFood } from './foodSearch'
import { normalizeText } from './nutrition'

const NOW = 1_800_000_000_000
const DAY = 86_400_000
const food = (name: string, extra: Partial<SearchableFood> = {}): SearchableFood & { name: string } => ({
  id: name,
  name,
  nameNorm: normalizeText(name),
  favorite: 0,
  lastUsedAt: 0,
  source: 'ciqual',
  ...extra,
})

const foods = [
  food('Riz blanc, cuit, non salé'),
  food('Riz complet, cuit, non salé'),
  food('Galette de riz soufflé'),
  food('Oeuf, dur'),
  food('Oeuf, brouillé, avec matière grasse'),
  food('Pâtes alimentaires, cuites, non salées'),
  food('Pâté de campagne'),
  food('Poulet, filet, sans peau, cuit'),
  food('Blanc de poulet, en tranches, préemballé'),
  food('Parisienne (sandwich)'),
  food('Noix, séchée, cerneaux'),
]
const names = (r: { name?: string; id: string }[]) => r.map((f) => f.id)

describe('queryTokens', () => {
  it('normalise et met au singulier', () => {
    expect(queryTokens('Œufs Brouillés')).toEqual(['oeuf', 'brouille'])
    expect(queryTokens('noix')).toEqual(['noix'])
    expect(queryTokens('  ')).toEqual([])
  })
})

describe('searchFoods', () => {
  it('trouve sans accents ni majuscules, au pluriel', () => {
    expect(names(searchFoods(foods, 'oeufs', NOW))).toEqual(['Oeuf, dur', 'Oeuf, brouillé, avec matière grasse'])
    expect(names(searchFoods(foods, 'PATES', NOW))).toEqual(['Pâtes alimentaires, cuites, non salées', 'Pâté de campagne'])
    expect(names(searchFoods(foods, 'pate', NOW))[0]).toBe('Pâté de campagne')
  })
  it('accepte les débuts de mots et l’ordre libre', () => {
    expect(names(searchFoods(foods, 'poul fil', NOW))).toEqual(['Poulet, filet, sans peau, cuit'])
    expect(names(searchFoods(foods, 'cuit riz', NOW)).slice(0, 2)).toEqual(['Riz blanc, cuit, non salé', 'Riz complet, cuit, non salé'])
  })
  it('ne confond pas un mot avec le milieu d’un autre', () => {
    expect(names(searchFoods(foods, 'ris', NOW))).toEqual([])
    expect(names(searchFoods(foods, 'riz', NOW))).not.toContain('Parisienne (sandwich)')
  })
  it('met en tête ce qui commence par la requête', () => {
    expect(names(searchFoods(foods, 'riz', NOW))[2]).toBe('Galette de riz soufflé')
    expect(names(searchFoods(foods, 'poulet', NOW))[0]).toBe('Poulet, filet, sans peau, cuit')
  })
  it('favoris et récents passent devant', () => {
    const list = [...foods.filter((f) => f.id !== 'Galette de riz soufflé'), food('Galette de riz soufflé', { lastUsedAt: NOW - DAY })]
    expect(names(searchFoods(list, 'riz', NOW))[0]).toBe('Galette de riz soufflé')
    const fav = [...foods.filter((f) => f.id !== 'Riz complet, cuit, non salé'), food('Riz complet, cuit, non salé', { favorite: 1 })]
    expect(names(searchFoods(fav, 'riz', NOW))[0]).toBe('Riz complet, cuit, non salé')
  })
  it('limite le nombre de résultats', () => {
    expect(searchFoods(foods, 'c', NOW, 2)).toHaveLength(2)
  })
})

describe('recentAndFavorites', () => {
  it('favoris puis récents, sans les autres', () => {
    const list = [food('A', { lastUsedAt: 10 }), food('B', { favorite: 1 }), food('C'), food('D', { lastUsedAt: 20 })]
    expect(names(recentAndFavorites(list))).toEqual(['B', 'D', 'A'])
    expect(names(searchFoods(list, '', NOW))).toEqual(['B', 'D', 'A'])
  })
})
