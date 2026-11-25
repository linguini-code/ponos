import { useState } from 'react'
import { db } from '../../db'
import { deleteBodyweight, setBodyweight } from '../../db/bodyweight'
import type { BodyweightRecord } from '../../db/types'
import { formatDateShort, localIsoDate } from '../../domain/dates'
import { formatNumber, parseDecimal } from '../../domain/numbers'

export function BodyweightCard({ recent }: { recent: BodyweightRecord[] }) {
  const today = localIsoDate(Date.now())
  const todays = recent.find((r) => r.date === today)
  const [text, setText] = useState(todays ? formatNumber(todays.kg) : '')
  const kg = parseDecimal(text)
  const valid = kg !== null && kg >= 30 && kg <= 300

  return (
    <section className="card">
      <h2 className="mb-1 text-lg font-semibold">Poids du corps</h2>
      <p className="muted mb-3 text-sm">Idéalement chaque matin, à jeun. Servira à la tendance lissée (V3).</p>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (valid) await setBodyweight(db, today, kg)
          ;(document.activeElement as HTMLElement | null)?.blur()
        }}
      >
        <input
          className="field flex-1 text-lg"
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          aria-label="Poids du jour en kg"
          placeholder="kg"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn-primary" disabled={!valid}>
          {todays ? 'Modifier' : 'Noter'}
        </button>
      </form>
      {recent.length > 0 && (
        <ul className="mt-3 divide-y divide-stone-200 text-sm dark:divide-stone-800">
          {recent.map((r) => (
            <li key={r.date} className="flex min-h-11 items-center justify-between gap-2">
              <span className="muted">{r.date === today ? "Aujourd'hui" : formatDateShort(r.date)}</span>
              <span className="flex items-center gap-1">
                <span className="font-semibold tabular-nums">{formatNumber(r.kg)} kg</span>
                <button type="button" className="btn-ghost min-w-11 px-2 text-xs" aria-label={`Supprimer la pesée du ${r.date}`} onClick={() => void deleteBodyweight(db, r.date)}>
                  ✕
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
