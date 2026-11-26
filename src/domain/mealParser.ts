// « Décrire le repas » sans IA : découpe un texte libre en lignes « quantité + aliment »,
// reconnaît l'aliment dans la base (même recherche que le journal) et convertit la quantité en grammes.
import { searchFoods, type SearchableFood } from './foodSearch'
import { normalizeText } from './nutrition'

// ---------- Quantités ----------

export type Unit = 'g' | 'kg' | 'ml' | 'cl' | 'l' | 'cas' | 'cac' | 'verre' | 'bol' | 'tasse' | 'poignee' | 'pincee' | 'tranche' | 'portion' | 'pot'

export interface Quantity {
  amount: number
  /** null = nombre sans unité (« 2 œufs ») */
  unit: Unit | null
}

/** Poids d'une unité de mesure, quand il ne dépend pas de l'aliment (liquides : 1 ml ≈ 1 g). */
export const UNIT_GRAMS: Partial<Record<Unit, number>> = {
  g: 1,
  kg: 1000,
  ml: 1,
  cl: 10,
  l: 1000,
  cas: 15,
  cac: 5,
  verre: 200,
  bol: 300,
  tasse: 250,
  poignee: 30,
  pincee: 1,
}

/** Poids moyen d'une pièce ou d'une tranche, par mot-clé (au singulier, sans accents). */
export const PIECE_GRAMS: [string, number][] = [
  ['pomme de terre', 150],
  ['pain au chocolat', 70],
  ['steak hache', 100],
  ['galette de riz', 8],
  ['blanc de poulet', 120],
  ['compote', 100],
  ['oeuf', 50],
  ['banane', 120],
  ['pomme', 150],
  ['poire', 150],
  ['orange', 150],
  ['peche', 130],
  ['kiwi', 75],
  ['clementine', 60],
  ['mandarine', 60],
  ['abricot', 40],
  ['avocat', 150],
  ['tomate', 100],
  ['carotte', 80],
  ['courgette', 200],
  ['oignon', 100],
  ['yaourt', 125],
  ['croissant', 60],
  ['baguette', 250],
  ['escalope', 120],
  ['saucisse', 60],
  ['merguez', 50],
  ['datte', 8],
  ['biscuit', 10],
  ['carre', 10],
  ['tortilla', 40],
  ['wrap', 60],
  ['sucre', 5],
]

/** Poids d'une tranche selon l'aliment. */
const SLICE_GRAMS: [string, number][] = [
  ['jambon', 40],
  ['fromage', 20],
  ['saumon', 30],
  ['dinde', 30],
  ['pain', 30],
  ['brioche', 30],
]
const DEFAULT_SLICE = 30

const NUMBER_WORDS: Record<string, number> = {
  un: 1,
  une: 1,
  deux: 2,
  trois: 3,
  quatre: 4,
  cinq: 5,
  six: 6,
  sept: 7,
  huit: 8,
  neuf: 9,
  dix: 10,
  douze: 12,
  demi: 0.5,
  'un demi': 0.5,
  'une demi': 0.5,
  'une demie': 0.5,
}

// formes écrites → unité (texte déjà normalisé : minuscules, sans accents)
const UNIT_PATTERNS: [RegExp, Unit][] = [
  [/^(?:c\.? ?a\.? ?s\.?|cas|cs|cuilleres? a soupe|c\.? a soupe|cuil\.? a soupe)\b/, 'cas'],
  [/^(?:c\.? ?a\.? ?c\.?|cac|cc|cuilleres? a cafe|c\.? a cafe|cuil\.? a cafe)\b/, 'cac'],
  [/^(?:kg|kilos?|kilogrammes?)\b/, 'kg'],
  [/^(?:g|gr|grs|grammes?)\b/, 'g'],
  [/^(?:ml|millilitres?)\b/, 'ml'],
  [/^(?:cl|centilitres?)\b/, 'cl'],
  [/^(?:l|litres?)\b/, 'l'],
  [/^verres?\b/, 'verre'],
  [/^bols?\b/, 'bol'],
  [/^tasses?\b/, 'tasse'],
  [/^poignees?\b/, 'poignee'],
  [/^pincees?\b/, 'pincee'],
  [/^tranches?\b/, 'tranche'],
  [/^(?:portions?|parts?)\b/, 'portion'],
  [/^pots?\b/, 'pot'],
]

const STOP_WORDS = new Set(['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'au', 'aux', 'a', 'en', 'un', 'une'])

export interface ParsedLine {
  /** texte d'origine de la ligne */
  raw: string
  /** mots désignant l'aliment, pour la recherche */
  foodQuery: string
  quantity: Quantity | null
}

function parseAmount(s: string): { amount: number; rest: string } | null {
  // fraction « 1/2 », nombre « 1,5 » / « 200 », caractère « ½ »
  let m = /^(\d+)\s*\/\s*(\d+)\s*/.exec(s)
  if (m && Number(m[2]) > 0) return { amount: Number(m[1]) / Number(m[2]), rest: s.slice(m[0].length) }
  m = /^½\s*/.exec(s)
  if (m) return { amount: 0.5, rest: s.slice(m[0].length) }
  m = /^(\d+(?:[.,]\d+)?)\s*/.exec(s)
  if (m) return { amount: Number(m[1]!.replace(',', '.')), rest: s.slice(m[0].length) }
  for (const w of Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length)) {
    if (s === w || s.startsWith(`${w} `)) return { amount: NUMBER_WORDS[w]!, rest: s.slice(w.length).trimStart() }
  }
  return null
}

function parseUnit(s: string): { unit: Unit; rest: string } | null {
  for (const [re, unit] of UNIT_PATTERNS) {
    const m = re.exec(s)
    if (m) return { unit, rest: s.slice(m[0].length).trimStart() }
  }
  return null
}

const cleanQuery = (s: string) =>
  s
    .replace(/[^a-z0-9%' -]/g, ' ')
    .split(/[\s']+/)
    .filter((w) => w && !STOP_WORDS.has(w))
    .join(' ')

/** Analyse une ligne : quantité au début (« 200 g riz ») ou à la fin (« riz 200g »). */
export function parseLine(raw: string): ParsedLine {
  // texte normalisé, en gardant « / » et « ½ » utiles aux quantités
  const s = raw
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  const atStart = parseAmount(s)
  if (atStart) {
    const u = parseUnit(atStart.rest)
    // « 2 demi » etc. : un mot-nombre suivi d'unité
    const rest = u ? u.rest : atStart.rest
    return { raw, foodQuery: cleanQuery(rest), quantity: { amount: atStart.amount, unit: u?.unit ?? null } }
  }
  // quantité en fin de ligne : « riz cuit 200g », « lait 25 cl », « oeufs x2 »
  const end = /\s(?:x\s*)?(\d+(?:[.,]\d+)?)\s*([a-z. ]*)$/.exec(s)
  if (end) {
    const amount = Number(end[1]!.replace(',', '.'))
    const unitText = end[2]!.trim()
    const u = unitText ? parseUnit(unitText) : null
    if (!unitText || (u && u.rest === '')) {
      return { raw, foodQuery: cleanQuery(s.slice(0, end.index)), quantity: { amount, unit: u?.unit ?? null } }
    }
  }
  return { raw, foodQuery: cleanQuery(s), quantity: null }
}

/** Découpe le texte en lignes d'aliments : virgules, points-virgules, retours à la ligne, « + »,
 *  et « et » / « avec » quand ils sont suivis d'une quantité. */
export function splitMeal(text: string): string[] {
  return text
    .split(/[,;\n+]|\s(?:et|avec)\s(?=(?:\d|½|un |une |deux |trois |quatre |cinq |six |demi))/i)
    .map((x) => x.trim())
    .filter((x) => x.length > 0 && /[a-zA-Zà-ÿœ]/.test(x))
}

// ---------- Résolution en grammes ----------

export interface FoodForMeal extends SearchableFood {
  name: string
  portionG?: number
}

const singular = (w: string) => (w.length > 3 && /[sx]$/.test(w) ? w.slice(0, -1) : w)

function keywordGrams(table: [string, number][], text: string): number | undefined {
  const words = new Set(text.split(/[\s,()]+/).map(singular))
  for (const [key, grams] of table) if (key.split(' ').every((k) => words.has(k))) return grams
  return undefined
}

/**
 * Grammes pour une quantité et un aliment : unité de mesure, sinon portion de l'aliment perso,
 * sinon poids moyen d'une pièce / tranche. null si on ne peut pas estimer (à saisir).
 */
export function quantityToGrams(q: Quantity | null, food: FoodForMeal | undefined, foodQuery: string): number | null {
  if (!q) return null
  const round = (x: number) => Math.round(x * 10) / 10
  if (q.unit && UNIT_GRAMS[q.unit] !== undefined) return round(q.amount * UNIT_GRAMS[q.unit]!)
  const text = `${foodQuery} ${food ? normalizeText(food.name) : ''}`
  if (q.unit === 'tranche') return round(q.amount * (keywordGrams(SLICE_GRAMS, text) ?? DEFAULT_SLICE))
  if (q.unit === 'portion' || q.unit === 'pot') {
    if (food?.portionG) return round(q.amount * food.portionG)
    return q.unit === 'pot' ? round(q.amount * 125) : null
  }
  // nombre sans unité
  if (food?.portionG) return round(q.amount * food.portionG)
  const piece = keywordGrams(PIECE_GRAMS, normalizeText(foodQuery)) ?? (food ? keywordGrams(PIECE_GRAMS, normalizeText(food.name)) : undefined)
  return piece !== undefined ? round(q.amount * piece) : null
}

/** Explication courte de la conversion, affichée sous la ligne. */
export function quantityLabel(q: Quantity | null, grams: number | null): string {
  if (!q) return 'quantité manquante'
  if (grams === null) return `${String(q.amount).replace('.', ',')} : poids inconnu, à saisir`
  const names: Record<Unit, string> = {
    g: 'g',
    kg: 'kg',
    ml: 'ml',
    cl: 'cl',
    l: 'l',
    cas: 'c. à soupe (15 g)',
    cac: 'c. à café (5 g)',
    verre: 'verre (200 g)',
    bol: 'bol (300 g)',
    tasse: 'tasse (250 g)',
    poignee: 'poignée (30 g)',
    pincee: 'pincée (1 g)',
    tranche: 'tranche',
    portion: 'portion',
    pot: 'pot',
  }
  const amount = String(q.amount).replace('.', ',')
  return q.unit ? `${amount} ${names[q.unit]}` : `${amount} pièce${q.amount > 1 ? 's' : ''}`
}

export interface AnalyzedLine<T extends FoodForMeal> extends ParsedLine {
  /** meilleures correspondances, la première est retenue par défaut */
  candidates: T[]
  food: T | undefined
  grams: number | null
}

/** Formes transformées : pénalisées si la description ne les mentionne pas (« pomme » → crue plutôt que sèche). */
const PROCESSED = ['seche', 'fume', 'puree', 'preemballe', 'conserve', 'appertise', 'surgele', 'sirop', 'compote', 'jus', 'deshydrate', 'poudre', 'confit', 'pane']

/**
 * Re-classe les résultats de recherche pour une description : bonus si les mots se suivent dans le nom
 * (« blanc de poulet »), malus pour une forme transformée non demandée. Tri stable sinon.
 */
export function rankForDescription<T extends FoodForMeal>(results: T[], foodQuery: string): T[] {
  const q = foodQuery.split(' ').map(singular).join(' ')
  const qWords = new Set(q.split(' '))
  const score = (f: T) => {
    const name = cleanQuery(f.nameNorm).split(' ').map(singular).join(' ')
    let s = 0
    if (q.includes(' ') && name.includes(q)) s += 3
    for (const p of PROCESSED) if (name.split(' ').some((w) => w.startsWith(p)) && ![...qWords].some((w) => w.startsWith(p))) s -= 2
    return s
  }
  return results
    .map((f, i) => ({ f, i, s: score(f) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.f)
}

/** Analyse complète d'une description de repas. */
export function analyzeMeal<T extends FoodForMeal>(text: string, foods: T[], now: number): AnalyzedLine<T>[] {
  return splitMeal(text).map((raw) => {
    const parsed = parseLine(raw)
    const candidates = parsed.foodQuery ? rankForDescription(searchFoods(foods, parsed.foodQuery, now, 15), parsed.foodQuery).slice(0, 5) : []
    // alternatives plus larges (premier mot seul) pour pouvoir corriger une mauvaise reconnaissance
    const first = parsed.foodQuery.split(' ')[0]
    if (first && candidates.length < 5) {
      for (const f of searchFoods(foods, first, now, 10)) {
        if (candidates.length >= 5) break
        if (!candidates.includes(f)) candidates.push(f)
      }
    }
    const food = candidates[0]
    return { ...parsed, candidates, food, grams: quantityToGrams(parsed.quantity, food, parsed.foodQuery) }
  })
}
