import { formatNumber } from '../../domain/numbers'
import type { SetPerf } from '../../domain/progression'

/** « 50 × 8 » ; au poids du corps : « PC × 8 » ou « +5 × 8 ». */
export function formatSet(s: SetPerf, bodyweight: boolean): string {
  const w = bodyweight ? (s.weightKg > 0 ? `+${formatNumber(s.weightKg)}` : 'PC') : formatNumber(s.weightKg)
  return `${w} × ${s.reps}`
}

export const RECORD_LABEL = { '1rm': '1RM estimé', reps: 'Reps max', lest: 'Lest max' } as const
