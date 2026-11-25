import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import ciqual from '../../data/ciqual.json'
import { CIQUAL_VERSION, ciqualId, syncCiqual, type CiqualFile } from './ciqual'
import { newId } from './ids'
import { PonosDB } from './schema'

const data = ciqual as unknown as CiqualFile
let db: PonosDB

beforeEach(async () => {
  db = new PonosDB(`test-${newId()}`)
  await db.open()
})
afterEach(async () => {
  await db.delete()
})

describe('data/ciqual.json', () => {
  it('correspond à la version attendue par l’app', () => {
    expect(data.meta.version).toBe(CIQUAL_VERSION)
  })
  it('contient des aliments plausibles', () => {
    expect(data.foods.length).toBeGreaterThan(2500)
    const ids = new Set(data.foods.map((f) => f[0]))
    expect(ids.size).toBe(data.foods.length)
    for (const [, name, kcal, p, c, f] of data.foods) {
      expect(name.length).toBeGreaterThan(0)
      for (const x of [kcal, p, c, f]) expect(x).toBeGreaterThanOrEqual(0)
      expect(kcal).toBeLessThanOrEqual(905) // huiles : 9 kcal × 100 g
      expect(p + c + f).toBeLessThanOrEqual(101)
    }
    const riz = data.foods.find((f) => f[1] === 'Riz blanc, cuit, non salé')
    expect(riz?.slice(2, 6)).toEqual([145, 2.9, 31.8, 0.4])
  })
})

const mini = (version: string, foods: CiqualFile['foods']): CiqualFile => ({
  meta: { version, source: 'test', licence: 'test' },
  groups: {},
  foods,
})

describe('syncCiqual', () => {
  it('charge une fois, puis ne recharge pas la même version', async () => {
    let loads = 0
    const load = async () => (loads++, data)
    expect(await syncCiqual(db, CIQUAL_VERSION, load)).toBe(true)
    expect(await db.foods.count()).toBe(data.foods.length)
    expect(await syncCiqual(db, CIQUAL_VERSION, load)).toBe(false)
    expect(loads).toBe(1)
    const oeuf = (await db.foods.where('nameNorm').startsWith('oeuf, dur').first())!
    expect(oeuf).toMatchObject({ source: 'ciqual', name: 'Oeuf, dur', kcalEstimated: false, favorite: 0 })
  })

  it('nouvelle version : garde favoris et aliments utilisés, retire les autres disparus', async () => {
    await syncCiqual(db, 'v1', async () =>
      mini('v1', [
        ['1', 'Pomme', 52, 0.3, 11, 0.2, '02', 0],
        ['2', 'Poire', 50, 0.4, 10, 0.1, '02', 0],
        ['3', 'Coing', 40, 0.4, 8, 0.1, '02', 0],
      ]),
    )
    await db.foods.update(ciqualId('1'), { favorite: 1 })
    await db.foods.update(ciqualId('2'), { lastUsedAt: 123 })
    await syncCiqual(db, 'v2', async () => mini('v2', [['1', 'Pomme, crue', 53, 0.3, 11, 0.2, '02', 0]]))
    expect(await db.foods.get(ciqualId('1'))).toMatchObject({ name: 'Pomme, crue', favorite: 1 })
    expect(await db.foods.get(ciqualId('2'))).toMatchObject({ lastUsedAt: 123 })
    expect(await db.foods.get(ciqualId('3'))).toBeUndefined()
  })
})
