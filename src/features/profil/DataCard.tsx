import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import { Sheet } from '../../components/Sheet'
import { db } from '../../db'
import { exportBackup, hasUserData, lastBackupAt, markBackupDone } from '../../db/backup'
import { backupFileName, isBackupDue, parseImportFile, type ParsedFile } from '../../db/backupFormat'
import { formatDateShort, localIsoDate } from '../../domain/dates'
import { ImportSheet } from './ImportSheet'
import { shareOrDownload } from './shareFile'

function ago(at: number, now: number): string {
  const days = Math.floor((now - at) / 86_400_000)
  if (days <= 0) return "aujourd'hui"
  if (days === 1) return 'hier'
  if (days < 30) return `il y a ${days} jours`
  return `le ${formatDateShort(localIsoDate(at), new Date(now).getFullYear())}`
}

export function DataCard() {
  const now = Date.now()
  const info = useLiveQuery(async () => ({ last: await lastBackupAt(db), hasData: await hasUserData(db) }))
  const [parsed, setParsed] = useState<ParsedFile | null>(null)
  const [paste, setPaste] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const due = info ? isBackupDue(info.last, now, info.hasData) : false

  const doExport = async () => {
    const backup = await exportBackup(db, Date.now())
    const ok = await shareOrDownload(backupFileName(localIsoDate(Date.now())), JSON.stringify(backup))
    if (ok) await markBackupDone(db, backup.exportedAt)
  }

  return (
    <section className="card" aria-label="Données">
      <h2 className="mb-1 text-lg font-semibold">Données</h2>
      <p className="muted mb-3 text-sm">
        Tout est stocké sur ce téléphone uniquement. Exporte régulièrement un fichier de sauvegarde (Fichiers, iCloud, Drive…).
      </p>
      {info && (
        <p className={`mb-3 rounded-xl p-3 text-sm ${due ? 'bg-amber-50 dark:bg-amber-950/40' : 'bg-stone-100 dark:bg-stone-800/60'}`}>
          {info.last ? `Dernière sauvegarde : ${ago(info.last, now)}.` : 'Aucune sauvegarde pour l’instant.'}
          {due && ' Pense à en faire une.'}
        </p>
      )}
      <div className="grid gap-2">
        <button type="button" className="btn-primary" onClick={() => void doExport()}>
          Exporter mes données
        </button>
        <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>
          Importer un fichier…
        </button>
        <button type="button" className="btn-secondary" onClick={() => setPaste('')}>
          Coller le JSON de l'ancienne app
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json,text/plain"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) setParsed(parseImportFile(await file.text()))
        }}
      />

      {paste !== null && (
        <Sheet title="Coller les données" onClose={() => setPaste(null)}>
          <p className="muted mb-3 text-sm">Dans l'ancienne app, touche « Copier mes données (JSON) », puis colle ici.</p>
          <textarea
            className="field mb-3 h-64 w-full p-2 text-left font-mono text-sm"
            style={{ fontSize: 16 }}
            aria-label="Données JSON"
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            placeholder='{"settings": …, "days": …, "workouts": …}'
          />
          <button
            type="button"
            className="btn-primary w-full"
            disabled={!paste.trim()}
            onClick={() => {
              setParsed(parseImportFile(paste))
              setPaste(null)
            }}
          >
            Continuer
          </button>
        </Sheet>
      )}
      {parsed && <ImportSheet parsed={parsed} onClose={() => setParsed(null)} />}
    </section>
  )
}
