import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { TABS, TabBar, type TabId } from './components/TabBar'
import { UpdatePrompt } from './components/UpdatePrompt'
import { db } from './db'
import { hasUserData, lastBackupAt } from './db/backup'
import { isBackupDue } from './db/backupFormat'
import { SeancePage } from './features/seance/SeancePage'
import { JournalPage } from './features/repas/JournalPage'
import { ProfilPage } from './features/profil/ProfilPage'

function tabFromHash(): TabId {
  const h = window.location.hash.slice(1)
  return TABS.some((t) => t.id === h) ? (h as TabId) : 'seance'
}

export default function App() {
  const [tab, setTab] = useState<TabId>(tabFromHash)
  // rappel hebdomadaire de sauvegarde : pastille sur l'onglet Profil
  const backupDue = useLiveQuery(async () => isBackupDue(await lastBackupAt(db), Date.now(), await hasUserData(db)))

  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const change = (id: TabId) => {
    window.location.hash = id
    setTab(id)
    window.scrollTo(0, 0)
  }

  return (
    <>
      <UpdatePrompt />
      {tab === 'seance' && <SeancePage />}
      {tab === 'journal' && <JournalPage onOpenProfile={() => change('profil')} />}
      {tab === 'profil' && <ProfilPage />}
      <TabBar active={tab} onChange={change} badges={backupDue ? { profil: 'sauvegarde à faire' } : undefined} />
    </>
  )
}
