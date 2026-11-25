import { normalizeText } from '../domain/nutrition'
import type { PonosDB } from './schema'
import { getSetting, setSetting } from './settings'
import type { FoodRecord } from './types'

/** Format de data/ciqual.json (généré par data/build-ciqual.mjs). */
export interface CiqualFile {
  meta: { version: string; source: string; licence: string }
  groups: Record<string, string>
  /** [code, nom, kcal, protéines, glucides, lipides, groupe, estimé (0/1)] pour 100 g */
  foods: [string, string, number, number, number, number, string, number][]
}

const VERSION_KEY = 'ciqualVersion'

/** Version de data/ciqual.json embarquée (vérifiée par un test) : évite de charger le fichier à chaque démarrage. */
export const CIQUAL_VERSION = '2020_07_07'

export const ciqualId = (code: string) => `ciqual:${code}`

/**
 * Charge la table CIQUAL dans `foods` si elle est absente ou d'une autre version.
 * Les favoris et dates d'utilisation déjà enregistrés sont conservés.
 * Retourne true si la table a été (re)chargée.
 */
export async function syncCiqual(db: PonosDB, version: string, load: () => Promise<CiqualFile>): Promise<boolean> {
  if ((await getSetting<string>(db, VERSION_KEY)) === version) return false
  const data = await load()

  await db.transaction('rw', db.foods, db.settings, async () => {
    const existing = new Map((await db.foods.where('source').equals('ciqual').toArray()).map((f) => [f.id, f]))
    const rows: FoodRecord[] = data.foods.map(([code, name, kcal, protein, carbs, fat, group, estimated]) => {
      const id = ciqualId(code)
      const prev = existing.get(id)
      existing.delete(id)
      return {
        id,
        source: 'ciqual',
        name,
        nameNorm: normalizeText(name),
        kcal,
        protein,
        carbs,
        fat,
        ciqualCode: code,
        ciqualGroup: group,
        kcalEstimated: estimated === 1,
        favorite: prev?.favorite ?? 0,
        lastUsedAt: prev?.lastUsedAt ?? 0,
      }
    })
    await db.foods.bulkPut(rows)
    // aliments retirés de la nouvelle version : on garde ceux qui ont servi (le journal fige déjà ses valeurs)
    const unused = [...existing.values()].filter((f) => !f.favorite && !f.lastUsedAt).map((f) => f.id)
    await db.foods.bulkDelete(unused)
    await setSetting(db, VERSION_KEY, data.meta.version)
  })
  return true
}
