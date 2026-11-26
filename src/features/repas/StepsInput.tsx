import { useEffect, useState } from 'react'
import { db } from '../../db'
import { setSteps } from '../../db/steps'
import type { IsoDate } from '../../db/types'
import { isValidSteps } from '../../domain/expenditure'
import { parseInteger } from '../../domain/numbers'

type Props = { date: IsoDate; steps: number | undefined; kcal: number | undefined }

/** Saisie des pas du jour. */
export function StepsInput({ date, steps, kcal }: Props) {
  const [text, setText] = useState(steps === undefined ? '' : String(steps))
  useEffect(() => setText(steps === undefined ? '' : String(steps)), [date, steps])

  // enregistré à chaque frappe valide : rien n'est perdu si l'app est fermée pendant la saisie
  const change = (value: string) => {
    setText(value)
    const raw = value.replace(/\s/g, '')
    if (raw === '') return void setSteps(db, date, null)
    const n = parseInteger(raw)
    if (isValidSteps(n)) void setSteps(db, date, n)
  }

  return (
    <form
      className="mt-3 flex items-center gap-2 border-t border-stone-200 pt-3 dark:border-stone-800"
      onSubmit={(e) => {
        e.preventDefault()
        ;(document.activeElement as HTMLElement | null)?.blur()
      }}
    >
      <label htmlFor="steps" className="flex-1 text-sm">
        <span className="font-medium">Pas du jour</span>
        <span className="muted block text-xs">{steps === undefined ? 'non saisis : comptés 0' : kcal !== undefined ? `≈ ${kcal} kcal dépensées` : ''}</span>
      </label>
      <input
        id="steps"
        className="field w-32 text-lg"
        type="text"
        inputMode="numeric"
        pattern="[0-9 ]*"
        enterKeyHint="done"
        autoComplete="off"
        placeholder="ex. 8500"
        value={text}
        onChange={(e) => change(e.target.value)}
      />
    </form>
  )
}
