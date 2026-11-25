# CLAUDE.md — Ponos

**Ponos** (personnification grecque du labeur et de l'effort) : application web installable (PWA) de suivi musculation + nutrition, pour un seul utilisateur (Nox). Le nom « Ponos » est utilisé dans le manifest, le titre et l'écran d'accueil.
Le cahier des charges complet est dans `SPEC.md` : le lire avant toute nouvelle fonctionnalité.
Le programme d'entraînement et le détail des muscles par exercice sont dans `data/program.json`.

## Contraintes non négociables
- **100 % gratuit** : aucune API payante, aucune clé d'API, aucun service IA (ni Claude API, ni OpenAI, etc.).
- **Local-first** : toutes les données dans IndexedDB sur le téléphone. L'app doit fonctionner **entièrement hors ligne** à la salle (seuls le scan code-barres via Open Food Facts et le déploiement ont besoin du réseau).
- **Mobile d'abord** : conçu pour un iPhone/Android tenu d'une main à la salle. Cibles tactiles ≥ 44 px, champs numériques avec `inputmode`, police ≥ 16 px dans les champs (évite le zoom iOS).
- **Interface en français**. Les noms d'exercices restent en anglais (comme dans le programme).
- Hébergement statique gratuit (GitHub Pages ou Vercel). Pas de serveur à faire tourner.

## Stack
- Vite + React + TypeScript (strict)
- `vite-plugin-pwa` (manifest, service worker, cache hors ligne, icônes)
- Dexie.js pour IndexedDB (schéma versionné, migrations explicites)
- Tailwind CSS
- Recharts (ou SVG maison) pour les graphiques
- Scan code-barres : `@zxing/browser` (l'API BarcodeDetector n'existe pas sur iOS Safari)
- Tests : Vitest pour toute la logique de calcul (macros, volume, TDEE adaptatif, minuteur)

## Organisation du code
```
src/
  db/          schéma Dexie, migrations, import/export JSON
  domain/      logique pure et testée : nutrition.ts, volume.ts, tdee.ts, progression.ts, timer.ts
  features/    seance/, repas/, recettes/, planning/, progres/, profil/
  components/  composants UI partagés
data/          program.json, ciqual.json (généré), scripts de préparation
```
- Toute la logique de calcul vit dans `src/domain/` en fonctions pures, avec tests. Les composants ne font pas de calculs.
- Valeurs nutritionnelles stockées **pour 100 g** ; une entrée de journal stocke le poids consommé + les valeurs calculées au moment de l'ajout (l'historique ne change pas si l'aliment est modifié ensuite).

## Commandes
- `npm run dev -- --host` : serveur local accessible depuis le téléphone sur le même Wi-Fi
- `npm test` : tests Vitest
- `npm run build` puis `npm run preview` : vérifier la version de production (service worker compris)

## Façon de travailler
- Avancer **version par version** (V1, puis V2…) comme défini dans `SPEC.md`. Ne pas commencer une fonctionnalité d'une version suivante sans qu'on l'ait demandé.
- Pour chaque fonctionnalité : proposer un plan court, implémenter, ajouter les tests de la logique, vérifier `npm test` et `npm run build`, puis faire un commit git avec un message clair en français.
- Ne jamais perdre de données utilisateur : toute modification du schéma Dexie passe par une nouvelle version avec migration.
- Demander avant d'ajouter une dépendance lourde ou un service externe.
