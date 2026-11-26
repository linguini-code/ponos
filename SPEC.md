# Cahier des charges — Ponos

## 1. Objectif
Une application personnelle, gratuite et installable sur téléphone, pour :
1. suivre mes séances de musculation (programme Push/Pull/Legs sur 6 jours) ;
2. suivre mon alimentation et mes calories, avec un objectif qui s'ajuste à ma vraie dépense ;
3. savoir chaque semaine quels muscles j'ai travaillés, combien, et sous quel angle.

Utilisateur unique. Pas de compte, pas de serveur, pas d'IA payante. Données sur le téléphone, sauvegarde par export de fichier.

## 2. Principes
- Hors ligne d'abord : la salle n'a pas forcément de réseau.
- Rapide à utiliser entre deux séries : une série se valide en 1 à 2 touches.
- Les chiffres affichés sont toujours explicables (formule ou source visible).

---

## 3. Module Séance

### 3.1 Programme
- Chargé depuis `data/program.json` au premier lancement (6 jours, exercices, séries, fourchettes de répétitions, temps de repos par défaut).
- L'app propose automatiquement le jour suivant du cycle (après J6 → J1). Je peux choisir un autre jour.

### 3.2 Séance en cours
- Pour chaque exercice : nom, cible, prescription (ex. 4 × 5–8), performance de la dernière fois.
- Par série : charge (kg) + répétitions + bouton valider. Les champs sont pré-remplis avec la dernière performance (ou la série précédente de la séance si pas d'historique).
- Ajouter / retirer une série.
- Exercices au poids du corps (tractions, dips, relevés de jambes, ab wheel) : charge additionnelle facultative.
- Indication de progression : si toutes les séries de la dernière fois ont atteint le haut de la fourchette, proposer la charge + l'incrément de l'exercice.
- Séance sauvegardée en continu (fermer l'app ne perd rien), durée affichée, bouton « Terminer » qui enregistre et affiche un résumé (séries, volume, durée, records battus).

### 3.3 Chrono de repos — piloté par moi
- **Chaque exercice a son propre temps de repos**, réglable directement depuis la carte de l'exercice (boutons −15 s / +15 s et saisie libre).
- **L'app retient ce réglage** : la prochaine fois que je fais cet exercice, c'est ce temps qui est utilisé. Valeur initiale = celle de `program.json`.
- Le chrono démarre automatiquement quand je valide une série (option désactivable), ou manuellement.
- Pendant le repos : barre fixe en bas avec le temps restant, −15 s / +15 s / pause / arrêter. Le chrono reste juste même si l'app passe en arrière-plan (calcul à partir de l'heure de fin, jamais d'un compteur).
- **Alerte de fin de repos** :
  - son (Web Audio) + alerte visuelle plein écran, + vibration sur Android ;
  - notification système (Notification API via le service worker) quand l'app est installée et que la permission est donnée ;
  - écran maintenu allumé pendant la séance (Screen Wake Lock API, option activable) pour que l'alerte se déclenche bien.
  - Limite connue : une notification **écran verrouillé** à heure précise n'est pas fiable pour une app web sans serveur (surtout sur iPhone, où la vibration n'existe pas non plus). L'écran allumé est la solution retenue. Voir V3 pour une option push.

### 3.4 Volume hebdomadaire par muscle
- Chaque exercice de `program.json` liste les muscles sollicités avec :
  - le **groupe** (Pectoraux, Dos, Épaules, Bras, Jambes, Tronc) et le **muscle** (ex. Triceps) ;
  - la **portion / le chef** (ex. chef long, faisceau claviculaire, soléaire) ;
  - le **rôle** : principal (compte 1 série) ou secondaire (compte 0,5 série) ;
  - la **profondeur** : superficiel ou profond ;
  - la **position de travail** : étiré, raccourci ou mi-course.
- Écran « Volume de la semaine » (lundi → dimanche, navigation par semaine) :
  - séries effectives par groupe puis par muscle, avec repères de 10 à 20 séries/semaine pour les groupes principaux ;
  - détail par portion : quelles portions ont été travaillées, combien, en position étirée ou raccourcie ;
  - mention des muscles profonds travaillés (ex. brachial, soléaire, vaste intermédiaire, transverse) ;
  - visuel simple : barres horizontales par muscle, couleur selon la zone (sous 10 / 10–20 / au-dessus de 20).
- Seules les séries validées comptent.

### 3.5 Progrès
- Historique des séances (liste, détail, suppression avec confirmation).
- Par exercice : courbe du 1RM estimé (Epley) ou des répétitions max au poids du corps, record personnel.

---

## 4. Module Nutrition

### 4.1 Base d'aliments
- **CIQUAL (ANSES)** : table française de référence, données ouvertes. Un script (`data/build-ciqual`) télécharge le fichier officiel et génère `data/ciqual.json` (nom, kcal, protéines, glucides, lipides pour 100 g), embarqué dans l'app pour fonctionner hors ligne.
- **Open Food Facts** (gratuit) : scan du code-barres d'un produit emballé avec l'appareil photo → récupération des valeurs pour 100 g → produit mis en cache localement.
- **Aliments perso** : création à partir d'une étiquette, avec poids d'une portion.
- Recherche sans accents, résultats récents et favoris en premier.

### 4.2 Journal
- Repas : petit-déjeuner, déjeuner, collation, dîner.
- Ajout par recherche, scan, aliment récent, recette favorite. Quantité en grammes ou en portions.
- Modifier la quantité d'une entrée, la supprimer, reprendre le repas de la veille.
- Résumé du jour : calories restantes, protéines / glucides / lipides vs objectif.

### 4.3 Objectifs différents jour d'entraînement / jour de repos
- Deux jeux d'objectifs (kcal + macros). Exemple de réglage par défaut : même total hebdomadaire, +glucides les jours d'entraînement, −glucides les jours de repos, protéines constantes.
- Le type de jour est détecté automatiquement (séance enregistrée ou en cours ce jour-là), modifiable à la main.

### 4.4 Recettes et repas favoris
- Créer une recette à partir d'aliments de la base, avec nombre de portions → macros par portion calculées.
- Enregistrer un repas du journal comme favori en un geste.
- Ajouter une recette au journal en choisissant la portion (ex. 1,5 portion).

### 4.5 Idées de repas (sans IA)
- Ma liste d'ingrédients disponibles (« frigo / placards »).
- L'app classe **mes recettes** selon : part des ingrédients que j'ai déjà, et adéquation avec ce qu'il me reste de calories et de protéines dans la journée.
- Affiche ce qui manque pour chaque recette.

### 4.6 Planning de la semaine + liste de courses
- Placer des recettes sur les repas de la semaine.
- Liste de courses générée : ingrédients du planning cumulés, moins ce que j'ai déjà, regroupés par rayon, à cocher.
- Le planning peut pré-remplir le journal du jour (à confirmer).

### 4.7 Dépense réelle et objectif adaptatif
- Poids du corps noté (idéalement chaque matin) → **tendance lissée** (moyenne mobile exponentielle) pour ignorer les variations d'eau.
- Chaque semaine : dépense estimée = apport moyen − (variation de la tendance × 7 700 kcal/kg) / nombre de jours, calculée sur 14 à 28 jours.
- Nécessite au moins 10 jours de journal complet sur la période ; sinon garder la formule de Mifflin-St Jeor.
- Mélange progressif entre la formule et la mesure (plus de poids à la mesure quand les données s'accumulent), limite de variation de ±150 kcal par semaine.
- Nouvel objectif proposé selon mon but (sèche / maintien / prise de masse), à accepter ou non. Graphique : poids brut, tendance, dépense estimée.

### 4.8 Profil
- Sexe, âge, taille, poids, objectif, protéines en g/kg → métabolisme de base (Mifflin-St Jeor).

### 4.9 Dépense du jour : pas et séances (ajout V1.1)
- Plus de facteur d'activité fixe : **dépense du jour = métabolisme de base × 1,2 (base sédentaire) + kcal des pas + kcal des séances du jour**, puis ajustement selon l'objectif (sèche / maintien / prise) et répartition des macros. L'objectif change donc chaque jour.
- **Pas** saisis à la main dans le journal (une app web ne peut pas lire Apple Santé / Google Fit). kcal nettes = pas × (0,415 × taille) en km × 0,5 kcal/kg/km × poids. Non saisis = 0.
- **Séance** : kcal nettes = (5 − 1) MET × poids × durée (h), durée plafonnée à 3 h ; affichées en fin de séance et dans l'historique, comptées le jour de la séance.
- Le détail du calcul est affiché dans le résumé du journal.

### 4.10 Décrire le repas, sans IA (ajout V1.1)
- Dans l'ajout d'aliments : « Décrire le repas ». Texte libre avec quantités, ex. « 200 g riz cuit, 150 g blanc de poulet, 1 c. à soupe d'huile, 2 oeufs ».
- Découpage par virgules, retours à la ligne, « + », et « et » / « avec » suivis d'une quantité. Quantités en tête ou en fin de ligne, en chiffres, fractions ou lettres.
- Unités : g, kg, ml, cl, l (1 ml ≈ 1 g), c. à soupe 15 g, c. à café 5 g, verre 200 g, bol 300 g, tasse 250 g, poignée 30 g, tranche (selon l'aliment), portion / pot (portion de l'aliment perso). Pièces sans unité : portion de l'aliment perso, sinon table de poids moyens (œuf 50 g, banane 120 g…).
- Chaque aliment est cherché dans CIQUAL + aliments perso (même recherche que le journal, formes transformées non demandées pénalisées). Chaque ligne affiche l'aliment retenu (5 alternatives ou recherche), le poids modifiable, kcal et P/G/L ; total du repas ; lignes incomplètes signalées et ignorées.
- Ajout au journal : une entrée par aliment, modifiable ensuite comme les autres.
- Pas d'IA ni de réseau : il faut nommer les aliments ; un plat composé se crée plutôt en aliment perso.

---

## 5. Données
- IndexedDB via Dexie. Tables indicatives : `exercises`, `exerciseSettings` (temps de repos retenu…), `workouts`, `draftWorkout`, `foods`, `offProducts`, `diaryEntries`, `recipes`, `pantry`, `mealPlan`, `bodyweight`, `settings`.
- **Export / import JSON** complet (sauvegarde manuelle, avec rappel hebdomadaire de sauvegarde).
- **Import depuis le prototype** : le bouton « Copier mes données (JSON) » de l'ancienne app produit `{settings, days, workouts}` :
  - `workouts[]` : `{id, date, day (1–6), start, end, ex:[{n, sets:[{w, r}]}]}`
  - `days{date}` : `{date, meals:{pdj|dej|col|din: [{n, g, k, p, c, f}]}}` (valeurs totales pour g grammes)
  - `settings` : `{profile, pantry[], custom[] (aliments pour 100 g), weights[{d, kg}]}`

## 6. Exigences techniques
- PWA installable (manifest, icônes, mode standalone), hors ligne après la première visite.
- Fonctionne sur iPhone (Safari, installée sur l'écran d'accueil) et Android (Chrome).
- Thème clair et sombre.
- Logique de calcul testée (Vitest).
- Hébergement statique gratuit.

## 7. Feuille de route
- **V1 — Remplacer le prototype** : PWA hors ligne, programme, séance complète, chrono par exercice mémorisé + alertes, journal avec CIQUAL + aliments perso, profil, export/import, import des données du prototype.
- **V1.1 — Ajouts demandés** : dépense du jour avec pas et kcal des séances (4.9), description de repas sans IA (4.10).
- **V2 — Nutrition avancée** : scan code-barres (Open Food Facts), recettes et favoris, objectifs entraînement/repos, volume hebdomadaire par muscle, progrès par exercice.
- **V3 — Planification et adaptation** : liste d'ingrédients et idées de repas, planning de la semaine et liste de courses, poids lissé et dépense adaptative. Option : notifications push écran verrouillé via un service gratuit, si besoin réel.

## 8. Hors périmètre
- Comptes utilisateurs, partage, réseau social.
- Toute fonction qui nécessite une IA payante (estimation par photo, description en texte libre, génération de recettes).
- Éditeur de programme, RIR/RPE, calculateur d'échauffement et de disques, notes par exercice, supersets.
