import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { addEntry } from './diary'
import { deleteBodyweight, recentBodyweights, setBodyweight } from './bodyweight'
import { createCustomFood, deleteCustomFood, toggleFavorite, updateCustomFood } from './foods'
import { newId } from './ids'
import { PonosDB } from './schema'

let db: PonosDB
beforeEach(async () => {
  db = new PonosDB(`test-${newId()}`)
  await db.open()
})
afterEach(async () => {
  await db.delete()
})

const skyr = { name: '  Skyr   nature ', kcal: 63, protein: 11, carbs: 4, fat: 0.2, portionG: 150, portionLabel: 'pot' }

describe('aliments perso', () => {
  it('crée, normalise et retrouve par la recherche', async () => {
    const f = await createCustomFood(db, skyr)
    expect(f).toMatchObject({ source: 'custom', name: 'Skyr nature', nameNorm: 'skyr nature', portionG: 150, portionLabel: 'pot', favorite: 0 })
    expect(f.id.startsWith('custom:')).toBe(true)
  })

  it('libellé de portion ignoré sans poids de portion', async () => {
    const f = await createCustomFood(db, { ...skyr, portionG: undefined })
    expect(f.portionG).toBeUndefined()
    expect(f.portionLabel).toBeUndefined()
  })

  it('modifier l’aliment ne change pas le journal', async () => {
    const f = await createCustomFood(db, skyr)
    await addEntry(db, { date: '2026-11-20', meal: 'col', food: f, grams: 150, now: 5 })
    await updateCustomFood(db, f.id, { ...skyr, kcal: 70 })
    expect((await db.foods.get(f.id))!).toMatchObject({ kcal: 70, lastUsedAt: 5 })
    expect((await db.diaryEntries.toArray())[0]!.kcal).toBe(94.5)
  })

  it('favori et suppression ; CIQUAL non modifiable', async () => {
    const f = await createCustomFood(db, skyr)
    await toggleFavorite(db, f.id)
    expect((await db.foods.get(f.id))!.favorite).toBe(1)
    await toggleFavorite(db, f.id)
    expect((await db.foods.get(f.id))!.favorite).toBe(0)
    await deleteCustomFood(db, f.id)
    expect(await db.foods.get(f.id)).toBeUndefined()

    await db.foods.add({ ...f, id: 'ciqual:1', source: 'ciqual' })
    await expect(updateCustomFood(db, 'ciqual:1', skyr)).rejects.toThrow()
    await deleteCustomFood(db, 'ciqual:1')
    expect(await db.foods.get('ciqual:1')).toBeDefined()
  })
})

describe('poids du corps', () => {
  it('une pesée par jour, plus récentes d’abord', async () => {
    await setBodyweight(db, '2026-11-18', 69.04)
    await setBodyweight(db, '2026-11-20', 68.6)
    await setBodyweight(db, '2026-11-20', 68.8)
    expect(await recentBodyweights(db)).toEqual([
      { date: '2026-11-20', kg: 68.8 },
      { date: '2026-11-18', kg: 69 },
    ])
    await deleteBodyweight(db, '2026-11-18')
    expect(await db.bodyweight.count()).toBe(1)
  })
})
