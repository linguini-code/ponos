import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Page } from '../../components/Page'
import { db } from '../../db'
import { recentBodyweights } from '../../db/bodyweight'
import { hasUserData, lastBackupAt } from '../../db/backup'
import { isBackupDue } from '../../db/backupFormat'
import { getProfile } from '../../db/profile'
import { BodyweightCard } from './BodyweightCard'
import { CustomFoodsSheet } from './CustomFoodsSheet'
import { DataCard } from './DataCard'
import { ProfileForm } from './ProfileForm'

export function ProfilPage() {
  const [foodsOpen, setFoodsOpen] = useState(false)
  const data = useLiveQuery(async () => {
    const [profile, weights, customCount, last, hasData] = await Promise.all([
      getProfile(db),
      recentBodyweights(db, 7),
      db.foods.where('source').equals('custom').count(),
      lastBackupAt(db),
      hasUserData(db),
    ])
    return { profile: profile ?? null, weights, customCount, backupDue: isBackupDue(last, Date.now(), hasData) }
  })

  if (!data) return <Page title="Profil">{null}</Page>

  return (
    <Page title="Profil">
      <div className="flex flex-col gap-4">
        <section className="card">
          <h2 className="mb-1 text-lg font-semibold">Objectifs nutritionnels</h2>
          <p className="muted mb-4 text-sm">Calcul initial par la formule de Mifflin-St Jeor. Le détail du calcul s'affiche ci-dessous.</p>
          {/* recréé si le profil change ailleurs (import, restauration) */}
          <ProfileForm key={JSON.stringify(data.profile)} profile={data.profile ?? undefined} lastWeight={data.weights[0]} />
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

        {/* toujours au même endroit dans l'arbre (sinon l'écran d'import ouvert se fermerait) ;
            remonté visuellement en tête quand une sauvegarde est due */}
        <div className={data.backupDue ? 'order-first' : ''}>
          <DataCard />
        </div>
      </div>
      {foodsOpen && <CustomFoodsSheet onClose={() => setFoodsOpen(false)} />}
    </Page>
  )
}
