import { useEffect, type ReactNode } from 'react'

type Props = { title: string; onClose: () => void; children: ReactNode }

/** Écran plein par-dessus l'app (ajout d'aliment, quantité…), avec bouton fermer en haut. */
export function Sheet({ title, onClose, children }: Props) {
  // bloque le défilement de la page derrière
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-stone-50 dark:bg-stone-950" role="dialog" aria-modal="true" aria-label={title}>
      <header className="border-b border-stone-200 dark:border-stone-800" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex max-w-lg items-center gap-2 px-2 py-1">
          <button type="button" className="btn-ghost min-w-11 px-2" onClick={onClose} aria-label="Fermer">
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <h2 className="truncate text-lg font-semibold">{title}</h2>
        </div>
      </header>
      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-lg px-4 py-3" style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
          {children}
        </div>
      </div>
    </div>
  )
}
