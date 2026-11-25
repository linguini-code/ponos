// Chrono de repos calculé à partir de l'heure de fin (jamais d'un compteur) :
// il reste juste même si l'app passe en arrière-plan ou si le téléphone ralentit les timers.
// État sérialisable, pour pouvoir être sauvegardé avec la séance.

export type RestTimer =
  | { status: 'running'; exerciseId: string | null; durationMs: number; endsAt: number }
  | { status: 'paused'; exerciseId: string | null; durationMs: number; remainingMs: number }

export const ADJUST_STEP_MS = 15_000

export function startTimer(durationSec: number, now: number, exerciseId: string | null = null): RestTimer {
  const durationMs = Math.max(0, durationSec) * 1000
  return { status: 'running', exerciseId, durationMs, endsAt: now + durationMs }
}

export function remainingMs(t: RestTimer, now: number): number {
  return t.status === 'running' ? Math.max(0, t.endsAt - now) : t.remainingMs
}

/** Fini = en cours et heure de fin atteinte (un chrono en pause n'est jamais fini). */
export function isFinished(t: RestTimer, now: number): boolean {
  return t.status === 'running' && now >= t.endsAt
}

/** Part écoulée, de 0 à 1, pour la barre de progression. */
export function progress(t: RestTimer, now: number): number {
  if (t.durationMs <= 0) return 1
  return Math.min(1, Math.max(0, 1 - remainingMs(t, now) / t.durationMs))
}

export function pauseTimer(t: RestTimer, now: number): RestTimer {
  if (t.status === 'paused') return t
  return { status: 'paused', exerciseId: t.exerciseId, durationMs: t.durationMs, remainingMs: remainingMs(t, now) }
}

export function resumeTimer(t: RestTimer, now: number): RestTimer {
  if (t.status === 'running') return t
  return { status: 'running', exerciseId: t.exerciseId, durationMs: t.durationMs, endsAt: now + t.remainingMs }
}

/**
 * Ajoute (ou retire) du temps au repos en cours, sans descendre sous 0.
 * La durée totale suit, pour que la barre de progression reste cohérente.
 */
export function adjustTimer(t: RestTimer, deltaMs: number, now: number): RestTimer {
  const left = remainingMs(t, now)
  const newLeft = Math.max(0, left + deltaMs)
  const durationMs = Math.max(newLeft, t.durationMs + (newLeft - left))
  return t.status === 'running'
    ? { ...t, durationMs, endsAt: now + newLeft }
    : { ...t, durationMs, remainingMs: newLeft }
}

/** Temps de repos réglé par l'utilisateur : par pas de 15 s, borné entre 15 s et 10 min. */
export function clampRestSec(sec: number): number {
  if (!Number.isFinite(sec)) return 15
  return Math.min(600, Math.max(15, Math.round(sec)))
}

/** Saisie libre du repos : « 150 » (secondes), « 2:30 » ou « 2'30 » → secondes ; invalide → null. */
export function parseRestInput(input: string): number | null {
  const s = input.trim().replace(/\s/g, '')
  const mmss = /^(\d{1,2})[:'’](\d{1,2})$/.exec(s)
  if (mmss) {
    const sec = Number(mmss[2])
    return sec < 60 ? Number(mmss[1]) * 60 + sec : null
  }
  return /^\d{1,3}$/.test(s) ? Number(s) : null
}

/**
 * Le repos vient-il de se terminer (dans la fenêtre donnée) ? Sert à ne pas faire sonner
 * l'alerte quand on rouvre l'app longtemps après la fin du repos.
 */
export function finishedRecently(t: RestTimer, now: number, windowMs = 60_000): boolean {
  return t.status === 'running' && now >= t.endsAt && now - t.endsAt <= windowMs
}
