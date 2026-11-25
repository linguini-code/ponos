import { useEffect, useRef } from 'react'
import { useNow } from '../../../components/useNow'
import { db } from '../../../db'
import { setRestTimer } from '../../../db/workouts'
import { formatClock } from '../../../domain/dates'
import {
  ADJUST_STEP_MS,
  adjustTimer,
  finishedRecently,
  isFinished,
  pauseTimer,
  progress,
  remainingMs,
  resumeTimer,
  type RestTimer,
} from '../../../domain/timer'
import { notify, playEndSound, vibrate } from './alerts'

type Props = { timer: RestTimer | null; label: string; sound: boolean }

/** Barre de repos fixe en bas + alerte plein écran à la fin. */
export function RestLayer({ timer, label, sound }: Props) {
  const now = useNow(250)
  useRestAlert(timer, label, sound)

  if (!timer) return null
  const update = (fn: (t: RestTimer) => RestTimer | null) => void setRestTimer(db, (t) => (t ? fn(t) : t))

  if (isFinished(timer, now)) {
    return (
      <button
        type="button"
        className="fixed inset-0 z-50 flex animate-pulse flex-col items-center justify-center gap-3 bg-accent px-6 text-center text-stone-950"
        onClick={() => update(() => null)}
        aria-label="Repos terminé, toucher pour fermer"
      >
        <span className="text-5xl font-black">Repos terminé</span>
        <span className="text-xl font-semibold">{label}</span>
        <span className="mt-8 rounded-full bg-stone-950/15 px-5 py-3 text-lg font-semibold">Toucher pour continuer</span>
      </button>
    )
  }

  const left = remainingMs(timer, now)
  const paused = timer.status === 'paused'
  return (
    <div
      className="fixed inset-x-0 z-20 border-t border-stone-200 bg-white/95 backdrop-blur dark:border-stone-800 dark:bg-stone-900/95"
      style={{ bottom: 'calc(3.5rem + env(safe-area-inset-bottom))' }}
      role="timer"
      aria-label={`Repos : ${formatClock(left)} restant`}
    >
      <div className="h-1 bg-stone-200 dark:bg-stone-800">
        <div className="h-full bg-accent transition-[width] duration-200 ease-linear" style={{ width: `${progress(timer, now) * 100}%` }} />
      </div>
      <div className="mx-auto flex max-w-lg items-center gap-2 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className={`text-3xl font-bold leading-none tabular-nums ${paused ? 'muted' : ''}`}>{formatClock(left)}</p>
          <p className="muted truncate text-xs">{paused ? 'En pause · ' : 'Repos · '}{label}</p>
        </div>
        <button type="button" className="btn-secondary min-w-12 px-2" onClick={() => update((t) => adjustTimer(t, -ADJUST_STEP_MS, Date.now()))} aria-label="Moins 15 secondes">
          −15
        </button>
        <button type="button" className="btn-secondary min-w-12 px-2" onClick={() => update((t) => adjustTimer(t, ADJUST_STEP_MS, Date.now()))} aria-label="Plus 15 secondes">
          +15
        </button>
        <button
          type="button"
          className="btn-secondary min-w-12 px-2"
          onClick={() => update((t) => (t.status === 'paused' ? resumeTimer(t, Date.now()) : pauseTimer(t, Date.now())))}
          aria-label={paused ? 'Reprendre' : 'Pause'}
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
            <path d={paused ? 'M8 5.5v13l11-6.5z' : 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z'} />
          </svg>
        </button>
        <button type="button" className="btn-secondary min-w-12 px-2" onClick={() => update(() => null)} aria-label="Arrêter le repos">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </div>
  )
}

/**
 * Déclenche son + vibration (+ notification si l'app est en arrière-plan) à la fin du repos,
 * une seule fois par repos, et pas si on rouvre l'app longtemps après.
 */
function useRestAlert(timer: RestTimer | null, label: string, sound: boolean) {
  const alerted = useRef<number | null>(null)
  const endsAt = timer?.status === 'running' ? timer.endsAt : null
  const latest = useRef({ label, sound })
  latest.current = { label, sound }

  useEffect(() => {
    if (endsAt === null) return
    const t: RestTimer = { status: 'running', exerciseId: null, durationMs: 0, endsAt }
    const fire = () => {
      const now = Date.now()
      if (alerted.current === endsAt || now < endsAt) return
      alerted.current = endsAt
      if (!finishedRecently(t, now)) return
      if (latest.current.sound) playEndSound()
      vibrate()
      if (document.visibilityState !== 'visible') void notify('Repos terminé', `${latest.current.label} : série suivante`)
    }
    const id = window.setTimeout(fire, Math.max(0, endsAt - Date.now()) + 50)
    document.addEventListener('visibilitychange', fire)
    return () => {
      window.clearTimeout(id)
      document.removeEventListener('visibilitychange', fire)
    }
  }, [endsAt])
}
