// Saisie et affichage des nombres « à la française » (virgule décimale).

/** « 52,5 » ou « 52.5 » → 52.5 ; vide ou invalide → null. Négatifs refusés. */
export function parseDecimal(input: string): number | null {
  const s = input.trim().replace(/\s/g, '').replace(',', '.')
  if (s === '' || !/^\d*\.?\d*$/.test(s) || s === '.') return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** Entier positif ou null. */
export function parseInteger(input: string): number | null {
  const s = input.trim()
  if (!/^\d+$/.test(s)) return null
  return Number(s)
}

/** 52.5 → « 52,5 » ; 50 → « 50 » ; au plus `digits` décimales. */
export function formatNumber(n: number, digits = 1): string {
  const f = 10 ** digits
  const r = Math.round(n * f) / f
  return String(r).replace('.', ',')
}

/** 12345 → « 12 345 » (espace fine insécable). */
export function formatThousands(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}
