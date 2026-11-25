import { Page } from '../../components/Page'
import { FoodSearch } from './FoodSearch'

// Provisoire (étape 6) : recherche dans la base. Le journal arrive à l'étape 7.
export function JournalPage() {
  return (
    <Page title="Journal">
      <FoodSearch />
      <p className="muted mt-6 text-xs">Source : Table de composition nutritionnelle des aliments Ciqual 2020, ANSES (Licence Ouverte).</p>
    </Page>
  )
}
