import { useId, type InputHTMLAttributes, type ReactNode } from 'react'

type Props = {
  label: string
  error?: string
  suffix?: ReactNode
  hint?: string
} & InputHTMLAttributes<HTMLInputElement>

/** Champ libellé + unité + message d'erreur (texte ≥ 16 px : pas de zoom iOS). */
export function Field({ label, error, suffix, hint, id, className, ...input }: Props) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <div className={className}>
      <label htmlFor={fid} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input id={fid} className={`field text-left ${error ? 'border-red-500' : ''}`} aria-invalid={!!error} autoComplete="off" {...input} />
        {suffix && <span className="muted shrink-0 text-sm">{suffix}</span>}
      </div>
      {error ? <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p> : hint && <p className="muted mt-1 text-xs">{hint}</p>}
    </div>
  )
}
