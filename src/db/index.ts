import rawProgram from '../../data/program.json'
import type { Program } from '../domain/program'
import { syncProgram } from './program'
import { PonosDB } from './schema'

export const db = new PonosDB()

/** À appeler au démarrage, avant d'afficher l'app. */
export async function initDb(): Promise<void> {
  await db.open()
  await syncProgram(db, rawProgram as unknown as Program)
  // Demande au navigateur de ne pas effacer les données en cas de manque d'espace
  // (Safari peut sinon purger le stockage d'un site peu visité).
  try {
    await navigator.storage?.persist?.()
  } catch {
    /* non bloquant */
  }
}

export { PonosDB }
