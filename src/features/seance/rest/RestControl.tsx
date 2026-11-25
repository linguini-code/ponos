import { useState } from 'react'
import { formatClock } from '../../../domain/dates'
import { clampRestSec, parseRestInput } from '../../../domain/timer'

type Props = {
  restSec: number
  /** valeur du programme, pour indiquer un réglage personnalisé */
  defaultSec: number
  onChange: (sec: number) => void
  onStart: () => void
}

/** Temps de repos de l'exercice : −15 s / +15 s, saisie libre (touche sur la valeur), lancement manuel. */
export function RestControl({ restSec, defaultSec, onChange, onStart }: Props) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')

  const commit = () => {
    const v = parseRestInput(text)
    if (v !== null) onChange(clampRestSec(v))
    setEditing(false)
  }

  return (
    <div className="mb-2 flex items-center gap-1 rounded-xl bg-stone-100 p-1 dark:bg-stone-800/60">
      <span className="muted pl-2 pr-1 text-sm">Repos</span>
      <button type="button" className="btn-ghost min-w-11 px-2 text-sm" onClick={() => onChange(clampRestSec(restSec - 15))} aria-label="Repos −15 secondes">
        −15
      </button>
      {editing ? (
        <input
          className="field h-11 w-20 text-base"
          autoFocus
          inputMode="numeric"
          enterKeyHint="done"
          aria-label="Temps de repos (secondes ou m:ss)"
          placeholder="m:ss"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
            if (e.key === 'Escape') setEditing(false)
          }}
        />
      ) : (
        <button
          type="button"
          className="min-h-11 min-w-16 rounded-lg px-2 text-lg font-semibold tabular-nums"
          onClick={() => {
            setText(formatClock(restSec * 1000))
            setEditing(true)
          }}
          aria-label={`Temps de repos ${formatClock(restSec * 1000)}, toucher pour modifier`}
        >
          {formatClock(restSec * 1000)}
          {restSec !== defaultSec && <span className="ml-0.5 align-top text-xs text-accent-strong dark:text-accent">•</span>}
        </button>
      )}
      <button type="button" className="btn-ghost min-w-11 px-2 text-sm" onClick={() => onChange(clampRestSec(restSec + 15))} aria-label="Repos +15 secondes">
        +15
      </button>
      <button type="button" className="btn-secondary ml-auto min-w-11 px-3" onClick={onStart} aria-label="Lancer le repos maintenant">
        <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
          <path d="M8 5.5v13l11-6.5z" />
        </svg>
      </button>
    </div>
  )
}
