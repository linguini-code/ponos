import { useEffect, useState } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Sheet } from '../../components/Sheet'
import { db } from '../../db'
import { applyPrototypeImport, planPrototypeImport, restoreBackup, summarizeBackup, type PrototypePlan } from '../../db/backup'
import type { ParsedFile } from '../../db/backupFormat'
import { formatDateShort, localIsoDate } from '../../domain/dates'

type Props = { parsed: ParsedFile; onClose: () => void }

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

/** Aperçu avant import : rien n'est écrit tant qu'on n'a pas confirmé. */
export function ImportSheet({ parsed, onClose }: Props) {
  const [plan, setPlan] = useState<PrototypePlan | null>(null)
  const [replaceProfile, setReplaceProfile] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (parsed.kind === 'prototype') void planPrototypeImport(db, parsed.data).then(setPlan)
  }, [parsed])

  if (done)
    return (
      <Sheet title="Import terminé" onClose={onClose}>
        <p className="mb-6">{done}</p>
        <button type="button" className="btn-primary w-full" onClick={onClose}>
          OK
        </button>
      </Sheet>
    )

  if (parsed.kind === 'error')
    return (
      <Sheet title="Import impossible" onClose={onClose}>
        <p className="mb-6">{parsed.message}</p>
        <button type="button" className="btn-secondary w-full" onClick={onClose}>
          Fermer
        </button>
      </Sheet>
    )

  if (parsed.kind === 'ponos') {
    const s = summarizeBackup(parsed.backup)
    return (
      <Sheet title="Restaurer une sauvegarde" onClose={onClose}>
        <p className="muted mb-3 text-sm">Sauvegarde du {formatDateShort(localIsoDate(parsed.backup.exportedAt), new Date().getFullYear())}</p>
        <ul className="card mb-4 space-y-1">
          <li>{plural(s.workouts, 'séance')}</li>
          <li>{plural(s.diaryEntries, 'entrée')} de journal</li>
          <li>{plural(s.customFoods, 'aliment')} perso</li>
          <li>{plural(s.bodyweight, 'pesée')}</li>
          <li>{s.hasProfile ? 'Profil inclus' : 'Pas de profil'}</li>
        </ul>
        <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm dark:bg-amber-950/40">
          Restaurer <strong>remplace toutes les données actuelles</strong> de Ponos sur ce téléphone par celles de la sauvegarde. Exporte d'abord tes données
          actuelles si tu veux les garder.
        </p>
        <button type="button" className="btn-primary w-full" onClick={() => setConfirm(true)}>
          Restaurer
        </button>
        {confirm && (
          <ConfirmDialog
            title="Remplacer toutes les données ?"
            confirmLabel="Remplacer"
            danger
            onCancel={() => setConfirm(false)}
            onConfirm={async () => {
              setConfirm(false)
              await restoreBackup(db, parsed.backup)
              setDone('Sauvegarde restaurée.')
            }}
          >
            Les données actuelles seront effacées. Cette action est définitive.
          </ConfirmDialog>
        )}
      </Sheet>
    )
  }

  // Prototype
  return (
    <Sheet title="Importer depuis l'ancienne app" onClose={onClose}>
      {!plan ? (
        <p className="muted">Analyse…</p>
      ) : (
        <>
          <p className="muted mb-3 text-sm">Ajout aux données actuelles. Ce qui a déjà été importé n'est pas dupliqué.</p>
          <ul className="card mb-4 space-y-1.5">
            <li>
              {plural(plan.newWorkouts.length, 'séance')}
              {plan.duplicates.workouts > 0 && <span className="muted"> ({plan.duplicates.workouts} déjà là)</span>}
            </li>
            <li>
              {plural(plan.newEntries.length, 'entrée')} de journal
              {plan.duplicates.entries > 0 && <span className="muted"> ({plan.duplicates.entries} déjà là)</span>}
            </li>
            <li>
              {plural(plan.newCustomFoods.length, 'aliment')} perso
              {plan.duplicates.customFoods > 0 && <span className="muted"> ({plan.duplicates.customFoods} du même nom déjà là)</span>}
            </li>
            <li>{plural(plan.converted.weights.length, 'pesée')} (celles déjà notées dans Ponos sont gardées)</li>
            {plan.converted.pantry.length > 0 && <li>{plural(plan.converted.pantry.length, 'ingrédient')} du placard (pour la V3)</li>}
          </ul>
          {plan.converted.unknownExercises.length > 0 && (
            <p className="muted mb-3 text-sm">
              Exercices hors programme, gardés sans lien : {plan.converted.unknownExercises.join(', ')}.
            </p>
          )}
          {plan.converted.skipped > 0 && <p className="muted mb-3 text-sm">{plural(plan.converted.skipped, 'élément illisible')} ignoré(s).</p>}
          {plan.converted.profile &&
            (plan.hasProfile ? (
              <label className="mb-4 flex min-h-11 items-center gap-3">
                <input type="checkbox" className="size-6 accent-amber-500" checked={replaceProfile} onChange={(e) => setReplaceProfile(e.target.checked)} />
                <span>Remplacer mon profil actuel par celui de l'ancienne app</span>
              </label>
            ) : (
              <p className="mb-4">Le profil de l'ancienne app sera repris.</p>
            ))}
          <button
            type="button"
            className="btn-primary w-full"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              await applyPrototypeImport(db, plan, { replaceProfile })
              setDone(
                `Importé : ${plural(plan.newWorkouts.length, 'séance')}, ${plural(plan.newEntries.length, 'entrée')} de journal, ${plural(plan.newCustomFoods.length, 'aliment')} perso.`,
              )
            }}
          >
            Importer
          </button>
        </>
      )}
    </Sheet>
  )
}
