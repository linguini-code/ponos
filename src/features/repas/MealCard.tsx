import type { DiaryEntryRecord } from '../../db/types'
import { formatNumber } from '../../domain/numbers'
import type { Nutrients } from '../../domain/nutrition'

type Props = {
  label: string
  entries: DiaryEntryRecord[]
  total: Nutrients
  canCopyYesterday: boolean
  onAdd: () => void
  onEdit: (e: DiaryEntryRecord) => void
  onCopyYesterday: () => void
}

export function MealCard({ label, entries, total, canCopyYesterday, onAdd, onEdit, onCopyYesterday }: Props) {
  return (
    <section className="card p-0" aria-label={label}>
      <header className="flex items-baseline justify-between px-4 pt-3">
        <h2 className="font-semibold">{label}</h2>
        <span className="muted text-sm tabular-nums">{Math.round(total.kcal)} kcal</span>
      </header>
      {entries.length > 0 && (
        <ul className="mt-1">
          {entries.map((e) => (
            <li key={e.id}>
              <button type="button" className="flex min-h-12 w-full items-center gap-3 px-4 py-1.5 text-left active:bg-stone-100 dark:active:bg-stone-800" onClick={() => onEdit(e)}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{e.name}</span>
                  <span className="muted block text-xs tabular-nums">
                    {formatNumber(e.grams)} g · P {formatNumber(e.protein)} · G {formatNumber(e.carbs)} · L {formatNumber(e.fat)}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{Math.round(e.kcal)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2 px-2 pb-2 pt-1">
        <button type="button" className="btn-ghost flex-1 text-sm text-accent-strong dark:text-accent" onClick={onAdd}>
          + Ajouter
        </button>
        {canCopyYesterday && entries.length === 0 && (
          <button type="button" className="btn-ghost flex-1 text-sm" onClick={onCopyYesterday}>
            Reprendre d'hier
          </button>
        )}
      </div>
    </section>
  )
}
