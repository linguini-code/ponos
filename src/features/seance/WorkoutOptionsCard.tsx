import { useState } from 'react'
import { db } from '../../db'
import { setWorkoutOption } from '../../db/options'
import type { WorkoutOptions } from '../../db/types'
import { notificationState, requestNotifications, type NotificationState } from './rest/alerts'

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3 py-1">
      <span>
        {label}
        {hint && <span className="muted block text-xs">{hint}</span>}
      </span>
      <input type="checkbox" className="size-6 shrink-0 accent-amber-500" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

const NOTIF_TEXT: Record<NotificationState, string> = {
  unsupported: "Indisponibles ici. Sur iPhone, il faut d'abord installer l'app sur l'écran d'accueil.",
  default: '',
  granted: 'Activées : une notification arrive si l’app est en arrière-plan à la fin du repos.',
  denied: 'Refusées. À réactiver dans les réglages du navigateur ou du téléphone.',
}

export function WorkoutOptionsCard({ options }: { options: WorkoutOptions }) {
  const [notif, setNotif] = useState<NotificationState>(notificationState)
  const set = <K extends keyof WorkoutOptions>(k: K) => (v: WorkoutOptions[K]) => void setWorkoutOption(db, k, v)

  return (
    <details className="card">
      <summary className="min-h-11 cursor-pointer content-center font-semibold">Options de séance</summary>
      <div className="mt-2 divide-y divide-stone-200 dark:divide-stone-800">
        <Toggle label="Lancer le repos à la validation" checked={options.autoStartRest} onChange={set('autoStartRest')} />
        <Toggle label="Garder l'écran allumé" hint="Nécessaire pour que l'alerte sonne à l'heure, surtout sur iPhone." checked={options.keepAwake} onChange={set('keepAwake')} />
        <Toggle label="Son en fin de repos" checked={options.sound} onChange={set('sound')} />
        <div className="py-2">
          <div className="flex min-h-11 items-center justify-between gap-3">
            <span>Notifications</span>
            {notif === 'default' && (
              <button type="button" className="btn-secondary text-sm" onClick={async () => setNotif(await requestNotifications())}>
                Activer
              </button>
            )}
          </div>
          {NOTIF_TEXT[notif] && <p className="muted text-xs">{NOTIF_TEXT[notif]}</p>}
        </div>
      </div>
    </details>
  )
}
