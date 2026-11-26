import { describe, expect, it } from 'vitest'
import { analyzeMeal, parseLine, quantityLabel, quantityToGrams, rankForDescription, splitMeal, type FoodForMeal } from './mealParser'
import { normalizeText } from './nutrition'

const food = (name: string, extra: Partial<FoodForMeal> = {}): FoodForMeal => ({
  id: name,
  name,
  nameNorm: normalizeText(name),
  favorite: 0,
  lastUsedAt: 0,
  source: 'ciqual',
  ...extra,
})

describe('splitMeal', () => {
  it('découpe sur virgules, lignes, « + », points-virgules', () => {
    expect(splitMeal('200 g riz, 150g poulet\n1 oeuf + 1 c. à soupe huile; salade')).toEqual(['200 g riz', '150g poulet', '1 oeuf', '1 c. à soupe huile', 'salade'])
  })
  it('« et » / « avec » seulement devant une quantité', () => {
    expect(splitMeal('200 g pâtes et 100 g sauce tomate')).toEqual(['200 g pâtes', '100 g sauce tomate'])
    expect(splitMeal('2 oeufs avec une tranche de pain')).toEqual(['2 oeufs', 'une tranche de pain'])
    expect(splitMeal('sel et poivre')).toEqual(['sel et poivre'])
  })
  it('ignore les morceaux vides ou sans lettre', () => {
    expect(splitMeal(' , ,\n 200 , riz')).toEqual(['riz'])
  })
})

describe('parseLine', () => {
  const q = (raw: string) => {
    const r = parseLine(raw)
    return [r.quantity?.amount ?? null, r.quantity?.unit ?? null, r.foodQuery]
  }
  it('grammes et autres unités en tête', () => {
    expect(q('200 g de riz cuit')).toEqual([200, 'g', 'riz cuit'])
    expect(q('150g poulet')).toEqual([150, 'g', 'poulet'])
    expect(q('0,5 kg de pommes de terre')).toEqual([0.5, 'kg', 'pommes terre'])
    expect(q('25 cl de lait demi-écrémé')).toEqual([25, 'cl', 'lait demi-ecreme'])
    expect(q('1 verre de jus d’orange')).toEqual([1, 'verre', 'jus orange'])
  })
  it('cuillères sous toutes les formes', () => {
    expect(q("1 c. à soupe d'huile d'olive")).toEqual([1, 'cas', 'huile olive'])
    expect(q('2 cuillères à café de sucre')).toEqual([2, 'cac', 'sucre'])
    expect(q('1 cas miel')).toEqual([1, 'cas', 'miel'])
    expect(q('1 càc sel')).toEqual([1, 'cac', 'sel'])
  })
  it('nombres en lettres, fractions, pièces', () => {
    expect(q('deux oeufs')).toEqual([2, null, 'oeufs'])
    expect(q('une banane')).toEqual([1, null, 'banane'])
    expect(q('1/2 avocat')).toEqual([0.5, null, 'avocat'])
    expect(q('½ baguette')).toEqual([0.5, null, 'baguette'])
    expect(q('une tranche de jambon')).toEqual([1, 'tranche', 'jambon'])
    expect(q('1,5 portion de skyr')).toEqual([1.5, 'portion', 'skyr'])
  })
  it('quantité en fin de ligne', () => {
    expect(q('riz cuit 200g')).toEqual([200, 'g', 'riz cuit'])
    expect(q('lait 25 cl')).toEqual([25, 'cl', 'lait'])
    expect(q('oeufs x2')).toEqual([2, null, 'oeufs'])
  })
  it('sans quantité', () => {
    expect(q('salade verte')).toEqual([null, null, 'salade verte'])
  })
  it('« Œuf » avec ligature', () => {
    expect(q('2 Œufs durs')).toEqual([2, null, 'oeufs durs'])
  })
})

describe('quantityToGrams', () => {
  const skyr = food('Skyr nature', { source: 'custom', portionG: 150 })
  it('unités de mesure', () => {
    expect(quantityToGrams({ amount: 200, unit: 'g' }, undefined, 'riz')).toBe(200)
    expect(quantityToGrams({ amount: 1, unit: 'cas' }, undefined, 'huile')).toBe(15)
    expect(quantityToGrams({ amount: 25, unit: 'cl' }, undefined, 'lait')).toBe(250)
    expect(quantityToGrams({ amount: 0.5, unit: 'kg' }, undefined, 'x')).toBe(500)
  })
  it('portion de l’aliment perso', () => {
    expect(quantityToGrams({ amount: 1.5, unit: 'portion' }, skyr, 'skyr')).toBe(225)
    expect(quantityToGrams({ amount: 2, unit: null }, skyr, 'skyr')).toBe(300)
    expect(quantityToGrams({ amount: 1, unit: 'portion' }, food('Riz'), 'riz')).toBeNull()
  })
  it('pièces et tranches courantes', () => {
    expect(quantityToGrams({ amount: 2, unit: null }, food('Oeuf, dur'), 'oeufs')).toBe(100)
    expect(quantityToGrams({ amount: 1, unit: null }, undefined, 'pommes de terre')).toBe(150)
    expect(quantityToGrams({ amount: 1, unit: 'tranche' }, food('Jambon cuit'), 'jambon')).toBe(40)
    expect(quantityToGrams({ amount: 2, unit: 'tranche' }, food('Pain de mie'), 'pain mie')).toBe(60)
  })
  it('inconnu : à saisir', () => {
    expect(quantityToGrams({ amount: 1, unit: null }, food('Riz'), 'riz')).toBeNull()
    expect(quantityToGrams(null, food('Riz'), 'riz')).toBeNull()
  })
  it('libellés explicatifs', () => {
    expect(quantityLabel({ amount: 1, unit: 'cas' }, 15)).toBe('1 c. à soupe (15 g)')
    expect(quantityLabel({ amount: 2, unit: null }, 100)).toBe('2 pièces')
    expect(quantityLabel({ amount: 1, unit: null }, null)).toBe('1 : poids inconnu, à saisir')
    expect(quantityLabel(null, null)).toBe('quantité manquante')
  })
})

describe('analyzeMeal', () => {
  const foods = [
    food('Riz blanc, cuit, non salé'),
    food('Riz complet, cuit, non salé'),
    food('Poulet, filet, sans peau, cuit'),
    food('Oeuf, dur'),
    food('Huile d’olive vierge extra'),
    food('Skyr nature', { source: 'custom', portionG: 150 }),
  ]
  it('reconnaît chaque aliment et calcule les grammes', () => {
    const r = analyzeMeal("200 g riz blanc cuit, 150g poulet, 2 oeufs durs, 1 c. à soupe d'huile d'olive, 1 skyr, licorne", foods, 0)
    expect(r.map((l) => [l.food?.name ?? null, l.grams])).toEqual([
      ['Riz blanc, cuit, non salé', 200],
      ['Poulet, filet, sans peau, cuit', 150],
      ['Oeuf, dur', 100],
      ['Huile d’olive vierge extra', 15],
      ['Skyr nature', 150],
      [null, null],
    ])
    expect(r[0]!.candidates.map((c) => c.name)).toContain('Riz complet, cuit, non salé')
  })
})

describe('rankForDescription', () => {
  const names = (r: FoodForMeal[]) => r.map((f) => f.name)
  it('préfère la forme simple quand rien n’est précisé', () => {
    expect(names(rankForDescription([food('Pomme, sèche'), food('Pomme, pulpe, crue')], 'pomme'))).toEqual(['Pomme, pulpe, crue', 'Pomme, sèche'])
    expect(names(rankForDescription([food('Saumon fumé'), food('Saumon, cru')], 'saumon fume'))[0]).toBe('Saumon fumé')
  })
  it('bonus quand les mots se suivent dans le nom', () => {
    expect(names(rankForDescription([food('Riz blanc, avec poulet'), food('Blanc de poulet en tranche')], 'blanc poulet'))[0]).toBe('Blanc de poulet en tranche')
  })
  it('compote : un pot de 100 g', () => {
    expect(quantityToGrams({ amount: 1, unit: null }, food('Compote de pomme'), 'compote')).toBe(100)
  })
})
