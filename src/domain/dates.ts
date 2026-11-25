// Dates locales (pas UTC) : une séance à 23 h 30 appartient bien à ce jour-là.

/** AAAA-MM-JJ dans le fuseau local. */
export function localIsoDate(at: Date | number): string {
  const d = typeof at === 'number' ? new Date(at) : at
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** Décale une date AAAA-MM-JJ de n jours. */
export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  return localIsoDate(new Date(y, m - 1, d + n))
}

/** « 1 h 05 », « 42 min », « 35 s ». */
export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(totalSec / 3600)
  const min = Math.floor((totalSec % 3600) / 60)
  if (h > 0) return `${h} h ${String(min).padStart(2, '0')}`
  if (min > 0) return `${min} min`
  return `${totalSec} s`
}

/** Compte à rebours « m:ss » (arrondi à la seconde supérieure : 0:00 seulement à la fin). */
export function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, '0')}`
}

/** « jeu. 13 nov. » (ajoute l'année si elle diffère de `currentYear`). */
export function formatDateShort(iso: string, currentYear?: number): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number]
  const date = new Date(y, m - 1, d)
  const opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }
  if (currentYear !== undefined && y !== currentYear) opts.year = 'numeric'
  return date.toLocaleDateString('fr-FR', opts)
}
