import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db'
import { toggleFavorite } from '../../db/foods'

export function FavoriteButton({ foodId }: { foodId: string }) {
  const fav = useLiveQuery(async () => (await db.foods.get(foodId))?.favorite === 1, [foodId])
  return (
    <button type="button" className="btn-secondary text-sm" aria-pressed={!!fav} onClick={() => void toggleFavorite(db, foodId)}>
      <span className={fav ? 'text-accent' : 'muted'} aria-hidden>
        {fav ? '★' : '☆'}
      </span>
      {fav ? 'Favori' : 'Ajouter aux favoris'}
    </button>
  )
}
