import { useState } from 'react'
import { Field } from '../../components/Field'
import { db } from '../../db'
import { saveProfile } from '../../db/profile'
import type { BodyweightRecord } from '../../db/types'
import { formatDateShort } from '../../domain/dates'
import { formatNumber, parseDecimal, parseInteger } from '../../domain/numbers'
import { ACTIVITY_LEVELS, computeTargets, GOAL_ADJUSTMENT, type Goal, type Profile, type Sex } from '../../domain/nutrition'
import { hasErrors, validateProfile } from '../../domain/validation'

type Props = { profile: Profile | undefined; lastWeight: BodyweightRecord | undefined }

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T | undefined; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <div className="flex gap-1.5">
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            aria-pressed={value === o.v}
            onClick={() => onChange(o.v)}
            className={`min-h-11 flex-1 rounded-xl px-2 text-sm font-semibold ${value === o.v ? 'bg-accent text-stone-950' : 'bg-stone-200 dark:bg-stone-800'}`}
          >
            {o.l}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

const str = (n: number | undefined, d = 1) => (n === undefined ? '' : formatNumber(n, d))

export function ProfileForm({ profile, lastWeight }: Props) {
  const [sex, setSex] = useState<Sex | undefined>(profile?.sex)
  const [goal, setGoal] = useState<Goal | undefined>(profile?.goal)
  const [activity, setActivity] = useState<number | undefined>(profile?.activity)
  const [t, setT] = useState({
    age: profile ? String(profile.age) : '',
    heightCm: str(profile?.heightCm),
    weightKg: str(profile?.weightKg ?? lastWeight?.kg),
    proteinPerKg: str(profile?.proteinPerKg ?? 2, 2),
    kcalOverride: profile?.kcalOverride ? String(profile.kcalOverride) : '',
  })
  const [submitted, setSubmitted] = useState(false)
  const [saved, setSaved] = useState(false)

  const draft: Partial<Profile> = {
    sex,
    goal,
    activity,
    age: parseInteger(t.age) ?? undefined,
    heightCm: parseDecimal(t.heightCm) ?? undefined,
    weightKg: parseDecimal(t.weightKg) ?? undefined,
    proteinPerKg: parseDecimal(t.proteinPerKg) ?? undefined,
    kcalOverride: t.kcalOverride.trim() ? (parseInteger(t.kcalOverride) ?? Number.NaN) : undefined,
  }
  const errors = validateProfile(draft)
  const shown = submitted ? errors : {}
  const preview = hasErrors(errors) ? undefined : computeTargets(draft as Profile)
  const set = (k: keyof typeof t) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setT({ ...t, [k]: e.target.value })
    setSaved(false)
  }
  const touch = <V,>(fn: (v: V) => void) => (v: V) => {
    fn(v)
    setSaved(false)
  }
  const num = { type: 'text', inputMode: 'decimal' as const }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        setSubmitted(true)
        if (hasErrors(errors)) return
        await saveProfile(db, draft as Profile)
        setSaved(true)
      }}
    >
      <Segmented label="Sexe" value={sex} onChange={touch(setSex)} options={[{ v: 'h', l: 'Homme' }, { v: 'f', l: 'Femme' }]} />
      {shown.sex && <p className="-mt-3 text-xs text-red-600">{shown.sex}</p>}
      <div className="grid grid-cols-3 gap-3">
        <Field label="Âge" suffix="ans" inputMode="numeric" value={t.age} onChange={set('age')} error={shown.age} />
        <Field label="Taille" suffix="cm" {...num} value={t.heightCm} onChange={set('heightCm')} error={shown.heightCm} />
        <Field label="Poids" suffix="kg" {...num} value={t.weightKg} onChange={set('weightKg')} error={shown.weightKg} />
      </div>
      {lastWeight && parseDecimal(t.weightKg) !== lastWeight.kg && (
        <button type="button" className="btn-ghost -mt-2 px-0 text-sm text-accent-strong dark:text-accent" onClick={() => setT({ ...t, weightKg: formatNumber(lastWeight.kg) })}>
          Utiliser la dernière pesée : {formatNumber(lastWeight.kg)} kg ({formatDateShort(lastWeight.date)})
        </button>
      )}
      <div>
        <label htmlFor="activity" className="mb-1 block text-sm font-medium">
          Niveau d'activité
        </label>
        <select
          id="activity"
          className={`field text-left ${shown.activity ? 'border-red-500' : ''}`}
          value={activity ?? ''}
          onChange={(e) => touch(setActivity)(e.target.value ? Number(e.target.value) : undefined)}
        >
          <option value="">Choisir…</option>
          {ACTIVITY_LEVELS.map((a) => (
            <option key={a.factor} value={a.factor}>
              {a.label} — × {formatNumber(a.factor, 3)}
            </option>
          ))}
        </select>
        {shown.activity && <p className="mt-1 text-xs text-red-600">{shown.activity}</p>}
      </div>
      <Segmented
        label="Objectif"
        value={goal}
        onChange={touch(setGoal)}
        options={(Object.keys(GOAL_ADJUSTMENT) as Goal[]).map((g) => ({ v: g, l: GOAL_ADJUSTMENT[g].label.replace(/ \(.*\)/, '') }))}
      />
      {shown.goal && <p className="-mt-3 text-xs text-red-600">{shown.goal}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Protéines" suffix="g/kg" {...num} value={t.proteinPerKg} onChange={set('proteinPerKg')} error={shown.proteinPerKg} />
        <Field label="Kcal imposées" suffix="kcal" inputMode="numeric" value={t.kcalOverride} onChange={set('kcalOverride')} error={shown.kcalOverride} placeholder="auto" hint="Vide = calcul" />
      </div>

      {preview && (
        <section className="rounded-xl bg-stone-100 p-3 text-sm dark:bg-stone-800/60" aria-label="Calcul de l'objectif">
          <p className="mb-2 text-base font-semibold tabular-nums">
            {preview.target.kcal} kcal · P {preview.target.protein} g · G {preview.target.carbs} g · L {preview.target.fat} g
          </p>
          <ol className="muted list-decimal space-y-0.5 pl-5 text-xs">
            {preview.explanation.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </section>
      )}

      <button type="submit" className="btn-primary w-full text-lg">
        {saved ? 'Enregistré ✓' : 'Enregistrer'}
      </button>
    </form>
  )
}
