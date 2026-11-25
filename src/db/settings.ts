import type { PonosDB } from './schema'

export async function getSetting<T>(db: PonosDB, key: string): Promise<T | undefined> {
  const row = await db.settings.get(key)
  return row?.value as T | undefined
}

export async function setSetting(db: PonosDB, key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value })
}
