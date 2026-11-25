import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Sheet } from '../../components/Sheet'
import { db } from '../../db'
import { createCustomFood, deleteCustomFood, updateCustomFood } from '../../db/foods'
import type { FoodRecord } from '../../db/types'
import { formatNumber } from '../../domain/numbers'
import { CustomFoodForm } from '../repas/CustomFoodForm'

type Mode = { kind: 'list' } | { kind: 'new' } | { kind: 'edit'; food: FoodRecord }

export function CustomFoodsSheet({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<Mode>({ kind: 'list' })
  const [confirm, setConfirm] = useState<FoodRecord | null>(null)
  const foods = useLiveQuery(async () => (await db.foods.where('source').equals('custom').toArray()).sort((a, b) => a.name.localeCompare(b.name, 'fr')))

  if (mode.kind === 'new')
    return (
      <Sheet title="Nouvel aliment" onClose={() => setMode({ kind: 'list' })}>
        <CustomFoodForm
          submitLabel="Créer"
          onSubmit={async (input) => {
            await createCustomFood(db, input)
            setMode({ kind: 'list' })
          }}
        />
      </Sheet>
    )

  if (mode.kind === 'edit')
    return (
      <Sheet title={mode.food.name} onClose={() => setMode({ kind: 'list' })}>
        <p className="muted mb-4 text-sm">Les entrées déjà dans le journal gardent leurs valeurs.</p>
        <CustomFoodForm
          initial={mode.food}
          submitLabel="Enregistrer"
          onSubmit={async (input) => {
            await updateCustomFood(db, mode.food.id, input)
            setMode({ kind: 'list' })
          }}
          onDelete={() => setConfirm(mode.food)}
        />
        {confirm && (
          <ConfirmDialog
            title={`Supprimer « ${confirm.name} » ?`}
            confirmLabel="Supprimer"
            danger
            onCancel={() => setConfirm(null)}
            onConfirm={async () => {
              await deleteCustomFood(db, confirm.id)
              setConfirm(null)
              setMode({ kind: 'list' })
            }}
          >
            Il disparaîtra de la recherche. Les entrées du journal qui l'utilisent sont conservées.
          </ConfirmDialog>
        )}
      </Sheet>
    )

  return (
    <Sheet title="Mes aliments" onClose={onClose}>
      <button type="button" className="btn-primary mb-4 w-full" onClick={() => setMode({ kind: 'new' })}>
        + Créer un aliment
      </button>
      {foods?.length === 0 && <p className="muted text-sm">Aucun aliment perso pour l'instant. Crée-les à partir de leur étiquette.</p>}
      <ul className="divide-y divide-stone-200 dark:divide-stone-800">
        {foods?.map((f) => (
          <li key={f.id}>
            <button type="button" className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => setMode({ kind: 'edit', food: f })}>
              <span className="min-w-0 flex-1">
                <span className="block">
                  {f.favorite ? '★ ' : ''}
                  {f.name}
                </span>
                <span className="muted block text-xs tabular-nums">
                  P {formatNumber(f.protein)} · G {formatNumber(f.carbs)} · L {formatNumber(f.fat)} g
                  {f.portionG ? ` · ${f.portionLabel ?? 'portion'} ${formatNumber(f.portionG)} g` : ''}
                </span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="font-semibold">{Math.round(f.kcal)}</span>
                <span className="muted block text-xs">kcal /100 g</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
