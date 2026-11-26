import type { ReactNode } from 'react'
import { formatThousands as fmt } from '../../domain/numbers'
import type { TargetBreakdown } from '../../domain/nutrition'
import { ratio, type Nutrients } from '../../domain/nutrition'
import { formatNumber, formatThousands } from '../../domain/numbers'

type Props = { total: Nutrients; targets: TargetBreakdown | undefined; onSetupProfile: () => void; children?: ReactNode }

function Bar({ value, target }: { value: number; target: number }) {
  const r = ratio(value, target)
  return (
    <div className="h-2 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
      <div className={`h-full rounded-full ${r.over ? 'bg-red-500' : 'bg-accent'}`} style={{ width: `${r.ratio * 100}%` }} />
    </div>
  )
}

export function DaySummary({ total, targets, onSetupProfile, children }: Props) {
  if (!targets) {
    return (
      <section className="card">
        <p className="text-3xl font-bold tabular-nums">
          {formatThousands(total.kcal)} <span className="muted text-base font-medium">kcal</span>
        </p>
        <p className="muted mb-3 text-sm tabular-nums">
          P {formatNumber(total.protein, 0)} g · G {formatNumber(total.carbs, 0)} g · L {formatNumber(total.fat, 0)} g
        </p>
        <button type="button" className="btn-secondary w-full text-sm" onClick={onSetupProfile}>
          Remplir le profil pour avoir des objectifs
        </button>
        {children}
      </section>
    )
  }

  const t = targets.target
  const left = Math.round(t.kcal - total.kcal)
  const macros = [
    { label: 'Protéines', v: total.protein, t: t.protein },
    { label: 'Glucides', v: total.carbs, t: t.carbs },
    { label: 'Lipides', v: total.fat, t: t.fat },
  ]
  return (
    <section className="card">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <p className="text-3xl font-bold tabular-nums">
          {formatThousands(Math.abs(left))}
          <span className="muted text-base font-medium"> kcal {left >= 0 ? 'restantes' : 'de trop'}</span>
        </p>
        <p className="muted text-sm tabular-nums">
          {formatThousands(total.kcal)} / {formatThousands(t.kcal)}
        </p>
      </div>
      <Bar value={total.kcal} target={t.kcal} />
      <div className="mt-3 grid grid-cols-3 gap-3">
        {macros.map((m) => (
          <div key={m.label}>
            <p className="muted text-xs">{m.label}</p>
            <p className="mb-1 text-sm font-semibold tabular-nums">
              {formatNumber(m.v, 0)} <span className="muted font-normal">/ {m.t} g</span>
            </p>
            <Bar value={m.v} target={m.t} />
          </div>
        ))}
      </div>
      {children}
      <details className="mt-3 text-sm">
        <summary className="muted min-h-11 cursor-pointer content-center">
          Dépense du jour : {fmt(targets.tdee)} kcal
          <span className="tabular-nums">
            {' '}
            (base {fmt(targets.base)} + pas {fmt(targets.stepsKcal)} + séance {fmt(targets.workoutKcal)})
          </span>
        </summary>
        <ol className="muted list-decimal space-y-0.5 pl-5 text-xs">
          {targets.explanation.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </details>
    </section>
  )
}
