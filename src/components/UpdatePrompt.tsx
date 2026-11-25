import { useRegisterSW } from 'virtual:pwa-register/react'

// Mise à jour à la demande : jamais de rechargement automatique en pleine séance.
export function UpdatePrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!offlineReady && !needRefresh) return null

  const close = () => {
    setOfflineReady(false)
    setNeedRefresh(false)
  }

  return (
    <div className="fixed inset-x-3 top-3 z-30 mx-auto flex max-w-lg items-center gap-3 rounded-xl bg-stone-900 p-3 text-sm text-stone-50 shadow-lg dark:bg-stone-100 dark:text-stone-900" style={{ marginTop: 'env(safe-area-inset-top)' }}>
      <p className="flex-1">{needRefresh ? 'Nouvelle version disponible.' : 'Ponos fonctionne maintenant hors ligne.'}</p>
      {needRefresh && (
        <button type="button" onClick={() => updateServiceWorker(true)} className="min-h-11 rounded-lg bg-accent px-3 font-semibold text-stone-950">
          Mettre à jour
        </button>
      )}
      <button type="button" onClick={close} className="min-h-11 px-2 font-medium" aria-label="Fermer">
        ✕
      </button>
    </div>
  )
}
