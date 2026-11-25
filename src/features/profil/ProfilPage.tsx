import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Page } from '../../components/Page'
import { db } from '../../db'
import { recentBodyweights } from '../../db/bodyweight'
import { getProfile } from '../../db/profile'
import { BodyweightCard } from './BodyweightCard'
import { CustomFoodsSheet } from './CustomFoodsSheet'
import { ProfileForm } from './ProfileForm'

export function ProfilPage() {
  const [foodsOpen, setFoodsOpen] = useState(false)
  const data = useLiveQuery(async () => {
    const [profile, weights, customCount] = await Promise.all([getProfile(db), recentBodyweights(db, 7), db.foods.where('source').equals('custom').count()])
    return { profile: profile ?? null, weights, customCount }
  })

  if (!data) return <Page title="Profil">{null}</Page>

  return (
    <Page title="Profil">
      <div className="space-y-4">
        <section className="card">
          <h2 className="mb-1 text-lg font-semibold">Objectifs nutritionnels</h2>
          <p className="muted mb-4 text-sm">Calcul initial par la formule de Mifflin-St Jeor. Le détail du calcul s'affiche ci-dessous.</p>
          <ProfileForm profile={data.profile ?? undefined} lastWeight={data.weights[0]} />
        </section>

        <BodyweightCard recent={data.weights} />

        <button type="button" className="card flex w-full items-center justify-between text-left" onClick={() => setFoodsOpen(true)}>
          <span>
            <span className="block text-lg font-semibold">Mes aliments</span>
            <span className="muted text-sm">
              {data.customCount} aliment{data.customCount > 1 ? 's' : ''} perso
            </span>
          </span>
          <svg viewBox="0 0 24 24" className="muted size-5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 6l6 6-6 6" />
          </svg>
        </button>

        <p className="muted text-sm">Sauvegarde et import des données : étape suivante.</p>
      </div>
      {foodsOpen && <CustomFoodsSheet onClose={() => setFoodsOpen(false)} />}
    </Page>
  )
}
