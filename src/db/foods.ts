import { normalizeText } from '../domain/nutrition'
import type { CustomFoodInput } from '../domain/validation'
import { newId } from './ids'
import type { PonosDB } from './schema'
import type { FoodRecord } from './types'

const round1 = (x: number) => Math.round(x * 10) / 10

function fields(input: CustomFoodInput) {
  const name = input.name.trim().replace(/\s+/g, ' ')
  return {
    name,
    nameNorm: normalizeText(name),
    kcal: round1(input.kcal),
    protein: round1(input.protein),
    carbs: round1(input.carbs),
    fat: round1(input.fat),
    portionG: input.portionG && input.portionG > 0 ? round1(input.portionG) : undefined,
    portionLabel: input.portionG && input.portionLabel?.trim() ? input.portionLabel.trim() : undefined,
  }
}

export async function createCustomFood(db: PonosDB, input: CustomFoodInput): Promise<FoodRecord> {
  const food: FoodRecord = { id: `custom:${newId()}`, source: 'custom', ...fields(input), favorite: 0, lastUsedAt: 0 }
  await db.foods.add(food)
  return food
}

/** Modifie un aliment perso (les entrées de journal déjà enregistrées gardent leurs valeurs). */
export async function updateCustomFood(db: PonosDB, id: string, input: CustomFoodInput): Promise<void> {
  const food = await db.foods.get(id)
  if (!food || food.source !== 'custom') throw new Error('Seuls les aliments perso sont modifiables.')
  await db.foods.put({ ...food, ...fields(input) })
}

export async function deleteCustomFood(db: PonosDB, id: string): Promise<void> {
  const food = await db.foods.get(id)
  if (food?.source === 'custom') await db.foods.delete(id)
}

export async function toggleFavorite(db: PonosDB, id: string): Promise<void> {
  await db.transaction('rw', db.foods, async () => {
    const food = await db.foods.get(id)
    if (food) await db.foods.update(id, { favorite: food.favorite ? 0 : 1 })
  })
}
