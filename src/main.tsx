import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initDb } from './db'

const root = createRoot(document.getElementById('root')!)

initDb().then(
  () =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  (err: unknown) => {
    console.error(err)
    root.render(
      <main className="mx-auto max-w-lg p-6">
        <h1 className="mb-2 text-xl font-bold">Stockage indisponible</h1>
        <p className="text-stone-600 dark:text-stone-300">
          Ponos n'arrive pas à ouvrir sa base de données locale. La navigation privée bloque souvent ce stockage : ouvre l'app dans
          une fenêtre normale.
        </p>
        <p className="mt-4 text-sm text-stone-500">{String(err)}</p>
      </main>,
    )
  },
)
