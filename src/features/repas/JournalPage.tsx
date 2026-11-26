import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Page } from '../../components/Page'
import { Sheet } from '../../components/Sheet'
import { db } from '../../db'
import { createCustomFood } from '../../db/foods'
import { addEntry, copyMealFromPreviousDay, deleteEntry, getDayEntries, moveEntry, updateEntryGrams } from '../../db/diary'
import { getDayTargets } from '../../db/profile'
import { getSteps } from '../../db/steps'
import type { DiaryEntryRecord, FoodRecord } from '../../db/types'
import { addDays, formatDateShort, localIsoDate } from '../../domain/dates'
import { formatNumber } from '../../domain/numbers'
import { dayTotals, MEALS, scaleNutrients, type MealKey } from '../../domain/nutrition'
import { CustomFoodForm } from './CustomFoodForm'
import { DaySummary } from './DaySummary'
import { DescribeMeal } from './DescribeMeal'
import { FavoriteButton } from './FavoriteButton'
import { FoodSearch } from './FoodSearch'
import { MealCard } from './MealCard'
import { QuantityForm } from './QuantityForm'
import { StepsInput } from './StepsInput'

type Overlay =
  | { kind: 'search'; meal: MealKey }
  | { kind: 'quantity'; meal: MealKey; food: FoodRecord }
  | { kind: 'edit'; entry: DiaryEntryRecord }
  | { kind: 'create'; meal: MealKey; name: string }
  | { kind: 'describe'; meal: MealKey }
  | null

function dateLabel(date: string, today: string): string {
  if (date === today) return "Aujourd'hui"
  if (date === addDays(today, -1)) return 'Hier'
  if (date === addDays(today, 1)) return 'Demain'
  return formatDateShort(date, Number(today.slice(0, 4)))
}

export function JournalPage({ onOpenProfile }: { onOpenProfile: () => void }) {
  const today = localIsoDate(Date.now())
  const [date, setDate] = useState(today)
  const [overlay, setOverlay] = useState<Overlay>(null)

  const data = useLiveQuery(async () => {
    const [entries, yesterday, targets, steps] = await Promise.all([
      getDayEntries(db, date),
      db.diaryEntries.where('date').equals(addDays(date, -1)).toArray(),
      getDayTargets(db, date),
      getSteps(db, date),
    ])
    return { entries, yesterdayMeals: new Set(yesterday.map((e) => e.meal)), targets, steps }
  }, [date])

  const totals = data ? dayTotals(data.entries) : null
  const close = () => setOverlay(null)

  return (
    <Page title="Journal">
      <nav className="mb-3 flex items-center justify-between" aria-label="Changer de jour">
        <button type="button" className="btn-ghost min-w-11 px-2" onClick={() => setDate(addDays(date, -1))} aria-label="Jour précédent">
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>
        <button type="button" className="btn-ghost text-lg" onClick={() => setDate(today)}>
          {dateLabel(date, today)}
        </button>
        <button type="button" className="btn-ghost min-w-11 px-2" onClick={() => setDate(addDays(date, 1))} aria-label="Jour suivant">
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 6l6 6-6 6" />
          </svg>
        </button>
      </nav>

      {data && totals && (
        <div className="space-y-3">
          <DaySummary total={totals.total} targets={data.targets} onSetupProfile={onOpenProfile}>
            <StepsInput date={date} steps={data.steps} kcal={data.targets?.stepsKcal} />
          </DaySummary>
          {MEALS.map((m) => (
            <MealCard
              key={m.id}
              label={m.label}
              entries={data.entries.filter((e) => e.meal === m.id)}
              total={totals.byMeal[m.id]}
              canCopyYesterday={data.yesterdayMeals.has(m.id)}
              onAdd={() => setOverlay({ kind: 'search', meal: m.id })}
              onEdit={(entry) => setOverlay({ kind: 'edit', entry })}
              onCopyYesterday={() => void copyMealFromPreviousDay(db, date, m.id, Date.now())}
            />
          ))}
        </div>
      )}

      {overlay?.kind === 'search' && (
        <Sheet title={`Ajouter · ${MEALS.find((m) => m.id === overlay.meal)!.label}`} onClose={close}>
          <button type="button" className="btn-secondary mb-3 w-full" onClick={() => setOverlay({ kind: 'describe', meal: overlay.meal })}>
            ✎ Décrire le repas (calcul automatique)
          </button>
          <FoodSearch
            onPick={(food) => setOverlay({ kind: 'quantity', meal: overlay.meal, food })}
            onCreate={(name) => setOverlay({ kind: 'create', meal: overlay.meal, name })}
          />
        </Sheet>
      )}

      {overlay?.kind === 'describe' && (
        <Sheet title="Décrire le repas" onClose={() => setOverlay({ kind: 'search', meal: overlay.meal })}>
          <DescribeMeal date={date} meal={overlay.meal} onDone={close} />
        </Sheet>
      )}

      {overlay?.kind === 'create' && (
        <Sheet title="Nouvel aliment" onClose={() => setOverlay({ kind: 'search', meal: overlay.meal })}>
          <CustomFoodForm
            initial={{ name: overlay.name }}
            submitLabel="Créer et choisir la quantité"
            onSubmit={async (input) => {
              const food = await createCustomFood(db, input)
              setOverlay({ kind: 'quantity', meal: overlay.meal, food })
            }}
          />
        </Sheet>
      )}

      {overlay?.kind === 'quantity' && (
        <Sheet title={overlay.food.name} onClose={() => setOverlay({ kind: 'search', meal: overlay.meal })}>
          <div className="mb-3">
            <FavoriteButton foodId={overlay.food.id} />
          </div>
          <p className="muted mb-3 text-sm tabular-nums">
            Pour 100 g : {Math.round(overlay.food.kcal)} kcal{overlay.food.kcalEstimated ? '*' : ''} · P {formatNumber(overlay.food.protein)} · G {formatNumber(overlay.food.carbs)} · L{' '}
            {formatNumber(overlay.food.fat)}
          </p>
          <QuantityForm
            per100={overlay.food}
            initialGrams={overlay.food.portionG ?? 100}
            portionG={overlay.food.portionG}
            portionLabel={overlay.food.portionLabel}
            meal={overlay.meal}
            submitLabel="Ajouter au journal"
            note={overlay.food.kcalEstimated ? '* kcal calculées à partir des macros (absentes de la table CIQUAL).' : undefined}
            onSubmit={async (grams, meal) => {
              await addEntry(db, { date, meal, food: overlay.food, grams, now: Date.now() })
              close()
            }}
          />
        </Sheet>
      )}

      {overlay?.kind === 'edit' && (
        <Sheet title={overlay.entry.name} onClose={close}>
          <QuantityForm
            per100={scaleNutrients(overlay.entry, overlay.entry.grams, 100)}
            initialGrams={overlay.entry.grams}
            meal={overlay.entry.meal}
            submitLabel="Enregistrer"
            note="Valeurs figées au moment de l'ajout : modifier l'aliment ensuite ne change pas cette entrée."
            onSubmit={async (grams, meal) => {
              await updateEntryGrams(db, overlay.entry.id, grams)
              if (meal !== overlay.entry.meal) await moveEntry(db, overlay.entry.id, meal)
              close()
            }}
            onDelete={async () => {
              await deleteEntry(db, overlay.entry.id)
              close()
            }}
          />
        </Sheet>
      )}
    </Page>
  )
}
