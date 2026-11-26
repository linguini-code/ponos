import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db'
import { getProfile } from '../../db/profile'
import { MAX_WORKOUT_MS, WORKOUT_MET, workoutKcal } from '../../domain/expenditure'
import { formatNumber } from '../../domain/numbers'

/** Estimation des kcal dépensées pendant une séance, avec sa formule (poids du profil). */
export function WorkoutKcal({ durationMs }: { durationMs: number }) {
  const profile = useLiveQuery(async () => (await getProfile(db)) ?? null)
  if (profile === undefined) return null
  if (profile === null) return <p className="muted text-sm">Remplis le profil (poids) pour estimer les calories dépensées.</p>
  const kcal = workoutKcal(durationMs, profile.weightKg)
  const min = Math.round(Math.min(durationMs, MAX_WORKOUT_MS) / 60_000)
  return (
    <p className="text-sm">
      <span className="font-semibold">≈ {kcal} kcal dépensées</span>
      <span className="muted block text-xs">
        ({WORKOUT_MET} − 1) MET × {formatNumber(profile.weightKg)} kg × {min} min, en plus de la dépense de repos
        {durationMs > MAX_WORKOUT_MS ? ' · durée plafonnée à 3 h' : ''}. Comptées dans la dépense du jour au journal.
      </span>
    </p>
  )
}
