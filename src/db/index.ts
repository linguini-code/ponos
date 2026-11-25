import rawProgram from '../../data/program.json'
import type { Program } from '../domain/program'
import { CIQUAL_VERSION, syncCiqual, type CiqualFile } from './ciqual'
import { syncProgram } from './program'
import { PonosDB } from './schema'

export const db = new PonosDB()

/** À appeler au démarrage, avant d'afficher l'app. */
export async function initDb(): Promise<void> {
  await db.open()
  await syncProgram(db, rawProgram as unknown as Program)
  // CIQUAL (~230 Ko) est dans un fichier séparé, chargé seulement s'il faut (re)remplir la base
  await syncCiqual(db, CIQUAL_VERSION, async () => (await import('../../data/ciqual.json')).default as unknown as CiqualFile)
  // Demande au navigateur de ne pas effacer les données en cas de manque d'espace
  // (Safari peut sinon purger le stockage d'un site peu visité).
  try {
    await navigator.storage?.persist?.()
  } catch {
    /* non bloquant */
  }
}

export { PonosDB }
